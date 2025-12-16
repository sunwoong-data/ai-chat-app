import { GoogleGenAI, mcpToTool } from "@google/genai";
import { mcpManager } from "@/lib/mcp/manager";

export async function POST(req: Request) {
  try {
    const { messages, useMcpTools = true } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return new Response("GEMINI_API_KEY is not set", { status: 500 });
    }

    const genAI = new GoogleGenAI({ apiKey });

    // Extract history and last message
    const lastMessage = messages[messages.length - 1];
    const history = messages.slice(0, -1).map((msg: { role: string; content: string }) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }],
    }));

    // MCP 도구 설정
    const connectedClients = mcpManager.getConnectedClients();
    const hasMcpTools = useMcpTools && connectedClients.length > 0;

    // SSE 스트림 생성
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        // SSE 형식으로 데이터 전송하는 헬퍼 함수
        const sendEvent = (event: string, data: unknown) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        try {
          // MCP 도구 목록 전송 (연결된 도구가 있는 경우)
          if (hasMcpTools) {
            const tools = await mcpManager.getAllTools();
            sendEvent('tools', { tools });
          }

          if (hasMcpTools && connectedClients.length > 0) {
            // MCP 도구를 사용하는 경우 (non-streaming, automatic function calling)
            // 여러 클라이언트의 도구를 병합하여 사용
            const mcpTools = connectedClients.map(client => mcpToTool(client));

            const response = await genAI.models.generateContent({
              model: "gemini-2.5-flash",
              contents: [
                ...history.map((h: { role: string; parts: { text: string }[] }) => ({
                  role: h.role as 'user' | 'model',
                  parts: h.parts,
                })),
                {
                  role: 'user' as const,
                  parts: [{ text: lastMessage.content }],
                },
              ],
              config: {
                tools: mcpTools,
              },
            });

            // 응답에서 함수 호출 정보 추출 및 전송
            if (response.functionCalls && response.functionCalls.length > 0) {
              for (const call of response.functionCalls) {
                const callId = `tc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                
                // 함수 호출 시작 이벤트 (running 상태)
                sendEvent('tool_call_start', {
                  id: callId,
                  name: call.name,
                  arguments: call.args,
                });
              }
              
              // 함수 호출이 완료되었음을 표시
              // mcpToTool이 자동으로 함수를 실행하고 결과를 처리하므로
              // 최종 응답이 오면 함수 호출이 성공한 것으로 간주
              // 실제 결과는 함수 호출 후 생성된 최종 응답에 포함됨
              for (const call of response.functionCalls) {
                sendEvent('tool_call_result', {
                  name: call.name,
                  success: true,
                  result: '함수 실행 완료 (결과는 응답에 포함됨)',
                });
              }
            }

            // 최종 텍스트 응답 전송
            const text = response.text;
            if (text) {
              sendEvent('text', { content: text });
            }

            sendEvent('done', {});
          } else {
            // MCP 도구 없이 일반 스트리밍
            const chat = genAI.chats.create({
              model: "gemini-2.5-flash",
              history: history,
            });

            const result = await chat.sendMessageStream({ message: lastMessage.content });

            for await (const chunk of result) {
              const text = chunk.text;
              if (text) {
                sendEvent('text', { content: text });
              }
            }

            sendEvent('done', {});
          }
        } catch (error) {
          console.error("Stream error:", error);
          sendEvent('error', {
            message: error instanceof Error ? error.message : 'Unknown error',
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("Error in chat route:", error);
    return new Response(JSON.stringify({ error: "Internal Server Error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
