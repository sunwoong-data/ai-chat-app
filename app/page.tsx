'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { Sidebar } from '@/components/sidebar';
import { MCPSettingsDialog } from '@/components/mcp/mcp-settings-dialog';
import { ToolCallsList } from '@/components/mcp/tool-call-card';
import { Send, User, Bot, Menu, Wrench } from 'lucide-react';
import type { ToolCallInfo } from '@/lib/mcp/types';
import { useMCP } from '@/lib/mcp/mcp-context';

interface Message {
  role: 'user' | 'model';
  content: string;
  toolCalls?: ToolCallInfo[];
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  timestamp: number;
}

// SSE 이벤트 파싱
function parseSSEEvents(text: string): Array<{ event: string; data: unknown }> {
  const events: Array<{ event: string; data: unknown }> = [];
  const lines = text.split('\n');
  let currentEvent = '';
  let currentData = '';

  for (const line of lines) {
    if (line.startsWith('event: ')) {
      currentEvent = line.slice(7);
    } else if (line.startsWith('data: ')) {
      currentData = line.slice(6);
    } else if (line === '' && currentEvent && currentData) {
      try {
        events.push({
          event: currentEvent,
          data: JSON.parse(currentData),
        });
      } catch (e) {
        // JSON 파싱 실패 시 무시
      }
      currentEvent = '';
      currentData = '';
    }
  }

  return events;
}

export default function ChatPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentToolCalls, setCurrentToolCalls] = useState<ToolCallInfo[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { hasConnectedServers } = useMCP();

  // Load sessions from LocalStorage on mount
  useEffect(() => {
    const savedSessions = localStorage.getItem('chat_sessions');
    if (savedSessions) {
      try {
        const parsedSessions = JSON.parse(savedSessions);
        setSessions(parsedSessions);
        if (parsedSessions.length > 0) {
          setCurrentSessionId(parsedSessions[0].id);
        } else {
          createNewSession();
        }
      } catch (e) {
        console.error('Failed to parse chat sessions', e);
        createNewSession();
      }
    } else {
      createNewSession();
    }
  }, []);

  // Save to LocalStorage whenever sessions change
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem('chat_sessions', JSON.stringify(sessions));
    }
  }, [sessions]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [sessions, currentSessionId, isLoading, currentToolCalls]);


  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: '새로운 대화',
      messages: [],
      timestamp: Date.now(),
    };
    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
    setIsSidebarOpen(false);
  };

  const deleteSession = (id: string) => {
    const newSessions = sessions.filter((s) => s.id !== id);
    setSessions(newSessions);
    localStorage.setItem('chat_sessions', JSON.stringify(newSessions));

    if (currentSessionId === id) {
      if (newSessions.length > 0) {
        setCurrentSessionId(newSessions[0].id);
      } else {
        createNewSession();
      }
    }
  };

  const updateCurrentSessionMessages = (newMessages: Message[]) => {
    if (!currentSessionId) return;

    setSessions((prev) =>
      prev.map((session) => {
        if (session.id === currentSessionId) {
          let title = session.title;
          if (session.messages.length === 0 && newMessages.length > 0) {
            const firstUserMsg = newMessages.find((m) => m.role === 'user');
            if (firstUserMsg) {
              title =
                firstUserMsg.content.slice(0, 30) +
                (firstUserMsg.content.length > 30 ? '...' : '');
            }
          }

          return {
            ...session,
            messages: newMessages,
            title,
            timestamp: Date.now(),
          };
        }
        return session;
      })
    );
  };

  const getCurrentMessages = () => {
    return sessions.find((s) => s.id === currentSessionId)?.messages || [];
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const currentMessages = getCurrentMessages();
    const userMessage: Message = { role: 'user', content: input };
    const newMessages = [...currentMessages, userMessage];

    updateCurrentSessionMessages(newMessages);
    setInput('');
    setIsLoading(true);
    setCurrentToolCalls([]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages, useMcpTools: true }),
      });

      if (!response.ok) throw new Error('Network response was not ok');
      if (!response.body) throw new Error('No response body');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';
      let toolCalls: ToolCallInfo[] = [];
      let buffer = '';

      // Add placeholder for assistant message
      setSessions((prev) =>
        prev.map((session) => {
          if (session.id === currentSessionId) {
            return {
              ...session,
              messages: [...newMessages, { role: 'model', content: '', toolCalls: [] }],
            };
          }
          return session;
        })
      );

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = parseSSEEvents(buffer);

        // 처리된 이벤트 제거를 위해 마지막 완료된 이벤트 위치 찾기
        const lastEventEnd = buffer.lastIndexOf('\n\n');
        if (lastEventEnd !== -1) {
          buffer = buffer.slice(lastEventEnd + 2);
        }

        for (const event of events) {
          if (event.event === 'text') {
            const data = event.data as { content: string };
            assistantMessage += data.content;

            setSessions((prev) =>
              prev.map((session) => {
                if (session.id === currentSessionId) {
                  const updatedMessages = [...session.messages];
                  if (
                    updatedMessages.length > 0 &&
                    updatedMessages[updatedMessages.length - 1].role === 'model'
                  ) {
                    updatedMessages[updatedMessages.length - 1] = {
                      role: 'model',
                      content: assistantMessage,
                      toolCalls,
                    };
                  }
                  return { ...session, messages: updatedMessages };
                }
                return session;
              })
            );
          } else if (event.event === 'tool_call_start') {
            const data = event.data as {
              id: string;
              name: string;
              arguments: Record<string, unknown>;
            };
            const newToolCall: ToolCallInfo = {
              id: data.id || `tc-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              toolName: data.name,
              serverName: 'MCP Server',
              arguments: data.arguments,
              status: 'running',
              timestamp: Date.now(),
            };
            toolCalls = [...toolCalls, newToolCall];
            setCurrentToolCalls(toolCalls);

            // 세션에도 도구 호출 정보 업데이트
            setSessions((prev) =>
              prev.map((session) => {
                if (session.id === currentSessionId) {
                  const updatedMessages = [...session.messages];
                  if (
                    updatedMessages.length > 0 &&
                    updatedMessages[updatedMessages.length - 1].role === 'model'
                  ) {
                    updatedMessages[updatedMessages.length - 1] = {
                      ...updatedMessages[updatedMessages.length - 1],
                      toolCalls,
                    };
                  }
                  return { ...session, messages: updatedMessages };
                }
                return session;
              })
            );
          } else if (event.event === 'tool_call_result') {
            const data = event.data as {
              name: string;
              success: boolean;
              result?: unknown;
              error?: string;
            };
            // 해당 함수 호출 찾아서 결과 업데이트
            toolCalls = toolCalls.map((call) => {
              if (call.toolName === data.name) {
                return {
                  ...call,
                  status: data.success ? 'success' : 'error',
                  result: data.result,
                  error: data.error,
                };
              }
              return call;
            });
            setCurrentToolCalls(toolCalls);

            // 세션에도 도구 호출 정보 업데이트
            setSessions((prev) =>
              prev.map((session) => {
                if (session.id === currentSessionId) {
                  const updatedMessages = [...session.messages];
                  if (
                    updatedMessages.length > 0 &&
                    updatedMessages[updatedMessages.length - 1].role === 'model'
                  ) {
                    updatedMessages[updatedMessages.length - 1] = {
                      ...updatedMessages[updatedMessages.length - 1],
                      toolCalls,
                    };
                  }
                  return { ...session, messages: updatedMessages };
                }
                return session;
              })
            );
          } else if (event.event === 'tool_call') {
            // 하위 호환성을 위해 기존 이벤트도 처리
            const data = event.data as { name: string; arguments: Record<string, unknown> };
            const newToolCall: ToolCallInfo = {
              id: `tc-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              toolName: data.name,
              serverName: 'MCP Server',
              arguments: data.arguments,
              status: 'running',
              timestamp: Date.now(),
            };
            toolCalls = [...toolCalls, newToolCall];
            setCurrentToolCalls(toolCalls);

            // 세션에도 도구 호출 정보 업데이트
            setSessions((prev) =>
              prev.map((session) => {
                if (session.id === currentSessionId) {
                  const updatedMessages = [...session.messages];
                  if (
                    updatedMessages.length > 0 &&
                    updatedMessages[updatedMessages.length - 1].role === 'model'
                  ) {
                    updatedMessages[updatedMessages.length - 1] = {
                      ...updatedMessages[updatedMessages.length - 1],
                      toolCalls,
                    };
                  }
                  return { ...session, messages: updatedMessages };
                }
                return session;
              })
            );
          } else if (event.event === 'error') {
            const data = event.data as { message: string };
            throw new Error(data.message);
          }
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setSessions((prev) =>
        prev.map((session) => {
          if (session.id === currentSessionId) {
            return {
              ...session,
              messages: [
                ...session.messages,
                {
                  role: 'model',
                  content: '죄송합니다. 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
                },
              ],
            };
          }
          return session;
        })
      );
    } finally {
      setIsLoading(false);
      setCurrentToolCalls([]);
    }
  };

  const messages = getCurrentMessages();

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        currentSessionId={currentSessionId}
        onSelectSession={setCurrentSessionId}
        onNewChat={createNewSession}
        onDeleteSession={deleteSession}
        sessions={sessions}
      />

      <div className="flex flex-1 flex-col h-full w-full max-w-3xl mx-auto border-x">
        <header className="flex items-center justify-between border-b p-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Bot className="w-6 h-6 text-primary" />
              AI Chat (Gemini 2.5)
              {hasConnectedServers && (
                <span className="flex items-center gap-1 text-xs font-normal text-green-600 bg-green-100 dark:bg-green-900/30 px-2 py-0.5 rounded-full">
                  <Wrench className="w-3 h-3" />
                  MCP 활성화
                </span>
              )}
            </h1>
          </div>
          <MCPSettingsDialog />
        </header>

        <ScrollArea ref={scrollAreaRef} className="flex-1 p-4">
          <div className="space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-[50vh] text-muted-foreground opacity-50">
                <Bot className="w-16 h-16 mb-4" />
                <p>무엇이든 물어보세요!</p>
                {!hasConnectedServers && (
                  <p className="text-sm mt-2">
                    MCP 도구를 사용하려면 오른쪽 상단 설정에서 서버를 연결하세요.
                  </p>
                )}
              </div>
            )}

            {messages.map((message, index) => (
              <div key={index}>
                <div
                  className={`flex items-start gap-3 ${
                    message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <Avatar className="w-8 h-8 mt-1">
                    {message.role === 'user' ? (
                      <>
                        <AvatarImage src="" />
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          <User className="w-4 h-4" />
                        </AvatarFallback>
                      </>
                    ) : (
                      <>
                        <AvatarImage src="" />
                        <AvatarFallback className="bg-muted">
                          <Bot className="w-4 h-4" />
                        </AvatarFallback>
                      </>
                    )}
                  </Avatar>

                  <div className="max-w-[80%]">
                    {/* 도구 호출 표시 */}
                    {message.role === 'model' &&
                      message.toolCalls &&
                      message.toolCalls.length > 0 && (
                        <ToolCallsList toolCalls={message.toolCalls} />
                      )}

                    <Card
                      className={`p-3 leading-relaxed ${
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground whitespace-pre-wrap'
                          : 'bg-muted'
                      }`}
                    >
                      {message.role === 'model' ? (
                        <MarkdownRenderer content={message.content} />
                      ) : (
                        message.content
                      )}
                    </Card>
                  </div>
                </div>
              </div>
            ))}

            {/* 현재 진행 중인 도구 호출 표시 */}
            {isLoading && currentToolCalls.length > 0 && (
              <div className="flex items-start gap-3">
                <Avatar className="w-8 h-8 mt-1">
                  <AvatarFallback className="bg-muted">
                    <Bot className="w-4 h-4" />
                  </AvatarFallback>
                </Avatar>
                <div className="max-w-[80%]">
                  <ToolCallsList toolCalls={currentToolCalls} />
                </div>
              </div>
            )}

            {isLoading && messages[messages.length - 1]?.role !== 'model' && (
              <div className="flex items-start gap-3">
                <Avatar className="w-8 h-8 mt-1">
                  <AvatarFallback className="bg-muted">
                    <Bot className="w-4 h-4" />
                  </AvatarFallback>
                </Avatar>
                <div className="flex items-center space-x-2 p-3">
                  <div className="w-2 h-2 bg-foreground/30 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="w-2 h-2 bg-foreground/30 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="w-2 h-2 bg-foreground/30 rounded-full animate-bounce"></div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="p-4 border-t bg-background">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                hasConnectedServers
                  ? 'MCP 도구를 활용하여 메시지를 입력하세요...'
                  : '메시지를 입력하세요...'
              }
              disabled={isLoading}
              className="flex-1"
            />
            <Button type="submit" disabled={isLoading || !input.trim()}>
              <Send className="w-4 h-4" />
              <span className="sr-only">전송</span>
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
