/**
 * MCP Resources 목록 조회 API
 */

import { NextResponse } from 'next/server';
import { mcpManager } from '@/lib/mcp/manager';

/**
 * GET: 연결된 모든 서버의 Resources 목록 조회
 */
export async function GET() {
  try {
    const resources = await mcpManager.getAllResources();
    return NextResponse.json({ resources });
  } catch (error) {
    console.error('[MCP API] Error getting resources:', error);
    return NextResponse.json(
      { error: 'Failed to get resources' },
      { status: 500 }
    );
  }
}
