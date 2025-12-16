/**
 * MCP Prompts 목록 조회 API
 */

import { NextResponse } from 'next/server';
import { mcpManager } from '@/lib/mcp/manager';

/**
 * GET: 연결된 모든 서버의 Prompts 목록 조회
 */
export async function GET() {
  try {
    const prompts = await mcpManager.getAllPrompts();
    return NextResponse.json({ prompts });
  } catch (error) {
    console.error('[MCP API] Error getting prompts:', error);
    return NextResponse.json(
      { error: 'Failed to get prompts' },
      { status: 500 }
    );
  }
}
