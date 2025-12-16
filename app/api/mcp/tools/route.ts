/**
 * MCP 도구 목록 조회 API
 */

import { NextResponse } from 'next/server';
import { mcpManager } from '@/lib/mcp/manager';

/**
 * GET: 연결된 모든 서버의 도구 목록 조회
 */
export async function GET() {
  try {
    const tools = await mcpManager.getAllTools();
    return NextResponse.json({ tools });
  } catch (error) {
    console.error('[MCP API] Error getting tools:', error);
    return NextResponse.json(
      { error: 'Failed to get tools' },
      { status: 500 }
    );
  }
}
