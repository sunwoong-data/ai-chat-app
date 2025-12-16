/**
 * MCP Prompt 실행 API
 */

import { NextResponse } from 'next/server';
import { mcpManager } from '@/lib/mcp/manager';
import type { MCPExecutePromptRequest } from '@/lib/mcp/types';

/**
 * POST: 특정 Prompt 실행
 */
export async function POST(req: Request) {
  try {
    const body: MCPExecutePromptRequest = await req.json();
    const { serverId, promptName, arguments: args } = body;

    // 필수 파라미터 검증
    if (!serverId || !promptName) {
      return NextResponse.json(
        { error: 'serverId and promptName are required' },
        { status: 400 }
      );
    }

    // 서버 연결 상태 확인
    if (!mcpManager.isConnected(serverId)) {
      return NextResponse.json(
        { error: `Server ${serverId} is not connected` },
        { status: 400 }
      );
    }

    // Prompt 실행
    const result = await mcpManager.getPrompt(serverId, promptName, args || {});

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error) {
    console.error('[MCP API] Error executing prompt:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}
