/**
 * MCP 도구 실행 API
 */

import { NextResponse } from 'next/server';
import { mcpManager } from '@/lib/mcp/manager';

interface ExecuteRequest {
  serverId: string;
  toolName: string;
  arguments: Record<string, unknown>;
}

/**
 * POST: 특정 도구 실행
 */
export async function POST(req: Request) {
  try {
    const body: ExecuteRequest = await req.json();
    const { serverId, toolName, arguments: args } = body;

    // 필수 파라미터 검증
    if (!serverId || !toolName) {
      return NextResponse.json(
        { error: 'serverId and toolName are required' },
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

    // 도구 실행
    const result = await mcpManager.callTool(serverId, toolName, args || {});

    return NextResponse.json({ 
      success: true,
      result 
    });
  } catch (error) {
    console.error('[MCP API] Error executing tool:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    return NextResponse.json(
      { 
        success: false,
        error: errorMessage 
      },
      { status: 500 }
    );
  }
}
