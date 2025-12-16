/**
 * MCP 서버 연결/해제 API
 */

import { NextResponse } from 'next/server';
import { mcpManager } from '@/lib/mcp/manager';
import type { MCPServer, MCPConnectRequest, MCPDisconnectRequest } from '@/lib/mcp/types';

/**
 * GET: 연결된 서버 상태 목록 조회
 */
export async function GET() {
  try {
    const servers = await mcpManager.getServerStatuses();
    return NextResponse.json({ servers });
  } catch (error) {
    console.error('[MCP API] Error getting server statuses:', error);
    return NextResponse.json(
      { error: 'Failed to get server statuses' },
      { status: 500 }
    );
  }
}

/**
 * POST: 서버 연결
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as MCPConnectRequest;
    const { server } = body;

    if (!server || !server.id || !server.config) {
      return NextResponse.json(
        { error: 'Invalid server configuration' },
        { status: 400 }
      );
    }

    await mcpManager.connect(server);

    const statuses = await mcpManager.getServerStatuses();
    const connectedServer = statuses.find((s) => s.id === server.id);

    return NextResponse.json({
      success: true,
      server: connectedServer,
    });
  } catch (error) {
    console.error('[MCP API] Error connecting to server:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to connect to server',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE: 서버 연결 해제
 */
export async function DELETE(req: Request) {
  try {
    const body = (await req.json()) as MCPDisconnectRequest;
    const { serverId } = body;

    if (!serverId) {
      return NextResponse.json(
        { error: 'Server ID is required' },
        { status: 400 }
      );
    }

    await mcpManager.disconnect(serverId);

    return NextResponse.json({
      success: true,
      serverId,
    });
  } catch (error) {
    console.error('[MCP API] Error disconnecting from server:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to disconnect from server',
      },
      { status: 500 }
    );
  }
}
