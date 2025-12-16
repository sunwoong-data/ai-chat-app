/**
 * MCP Resource 읽기 API
 */

import { NextResponse } from 'next/server';
import { mcpManager } from '@/lib/mcp/manager';
import type { MCPReadResourceRequest } from '@/lib/mcp/types';

/**
 * POST: 특정 Resource 읽기
 */
export async function POST(req: Request) {
  try {
    const body: MCPReadResourceRequest = await req.json();
    const { serverId, uri } = body;

    // 필수 파라미터 검증
    if (!serverId || !uri) {
      return NextResponse.json(
        { error: 'serverId and uri are required' },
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

    // Resource 읽기
    const result = await mcpManager.readResource(serverId, uri);

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error) {
    console.error('[MCP API] Error reading resource:', error);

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
