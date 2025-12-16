/**
 * 전역 MCP 연결 관리자
 * Node.js global 객체를 사용하여 Next.js 서버 인스턴스 간 연결 유지
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type {
  MCPServer,
  MCPServerStatus,
  MCPTool,
  MCPPrompt,
  MCPResource,
  ServerConfig,
} from './types';

// 연결된 클라이언트 정보
interface ConnectedClient {
  client: Client;
  server: MCPServer;
  transport: StdioClientTransport | StreamableHTTPClientTransport;
}

class MCPManager {
  private clients: Map<string, ConnectedClient> = new Map();

  /**
   * MCP 서버에 연결
   */
  async connect(server: MCPServer): Promise<void> {
    // 이미 연결되어 있으면 먼저 해제
    if (this.clients.has(server.id)) {
      await this.disconnect(server.id);
    }

    console.log(`[MCP] Connecting to server: ${server.name}...`);

    const client = new Client({
      name: 'mcp-chat-client',
      version: '1.0.0',
    });

    let transport: StdioClientTransport | StreamableHTTPClientTransport;

    if (server.config.type === 'stdio') {
      // Windows에서는 npx.cmd 사용 필요
      const isWindows = process.platform === 'win32';
      let command = server.config.command;
      
      // Windows에서 npx -> npx.cmd 변환
      if (isWindows) {
        if (command === 'npx') command = 'npx.cmd';
        else if (command === 'npm') command = 'npm.cmd';
        else if (command === 'node') command = 'node.exe';
      }

      console.log(`[MCP] Starting stdio transport: ${command} ${server.config.args.join(' ')}`);

      // process.env의 undefined 값 필터링
      const env: Record<string, string> = {};
      for (const [key, value] of Object.entries(process.env)) {
        if (value !== undefined) {
          env[key] = value;
        }
      }

      transport = new StdioClientTransport({
        command,
        args: server.config.args,
        env: {
          ...env,
          ...server.config.env,
        },
      });
    } else {
      console.log(`[MCP] Starting HTTP transport: ${server.config.url}`);
      transport = new StreamableHTTPClientTransport(new URL(server.config.url));
    }

    try {
      await client.connect(transport);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[MCP] Connection failed: ${errorMessage}`);
      
      // 더 친절한 에러 메시지 제공
      if (errorMessage.includes('Connection closed')) {
        throw new Error(
          `MCP 서버 연결 실패: 서버가 시작 후 즉시 종료되었습니다. ` +
          `패키지 이름이 올바른지 확인하세요. (예: npx -y @philschmid/weather-mcp)`
        );
      }
      if (errorMessage.includes('timed out')) {
        throw new Error(
          `MCP 서버 연결 시간 초과: 서버가 응답하지 않습니다. ` +
          `네트워크 연결과 패키지 설치 상태를 확인하세요.`
        );
      }
      throw new Error(`MCP 서버 연결 실패: ${errorMessage}`);
    }

    this.clients.set(server.id, {
      client,
      server,
      transport,
    });

    console.log(`[MCP] Connected to server: ${server.name} (${server.id})`);
  }

  /**
   * MCP 서버 연결 해제
   */
  async disconnect(serverId: string): Promise<void> {
    const connectedClient = this.clients.get(serverId);
    if (!connectedClient) return;

    try {
      await connectedClient.client.close();
    } catch (error) {
      console.error(`[MCP] Error closing client ${serverId}:`, error);
    }

    this.clients.delete(serverId);
    console.log(`[MCP] Disconnected from server: ${serverId}`);
  }

  /**
   * 모든 연결 해제
   */
  async disconnectAll(): Promise<void> {
    const disconnectPromises = Array.from(this.clients.keys()).map((id) =>
      this.disconnect(id)
    );
    await Promise.all(disconnectPromises);
  }

  /**
   * 연결된 모든 클라이언트 반환 (mcpToTool 용)
   */
  getConnectedClients(): Client[] {
    return Array.from(this.clients.values()).map((c) => c.client);
  }

  /**
   * 연결된 서버 상태 목록 반환
   */
  async getServerStatuses(): Promise<MCPServerStatus[]> {
    const statuses: MCPServerStatus[] = [];

    for (const [id, connectedClient] of this.clients) {
      let toolCount = 0;
      let error: string | undefined;

      try {
        const toolsResult = await connectedClient.client.listTools();
        toolCount = toolsResult.tools.length;
      } catch (e) {
        error = e instanceof Error ? e.message : 'Unknown error';
      }

      statuses.push({
        id,
        name: connectedClient.server.name,
        connected: true,
        toolCount,
        error,
      });
    }

    return statuses;
  }

  /**
   * 연결된 서버가 있는지 확인
   */
  hasConnectedClients(): boolean {
    return this.clients.size > 0;
  }

  /**
   * 특정 서버가 연결되어 있는지 확인
   */
  isConnected(serverId: string): boolean {
    return this.clients.has(serverId);
  }

  /**
   * 모든 연결된 서버의 도구 목록 반환
   */
  async getAllTools(): Promise<MCPTool[]> {
    const tools: MCPTool[] = [];

    for (const [, connectedClient] of this.clients) {
      try {
        const toolsResult = await connectedClient.client.listTools();
        for (const tool of toolsResult.tools) {
          tools.push({
            name: tool.name,
            description: tool.description,
            serverId: connectedClient.server.id,
            serverName: connectedClient.server.name,
            inputSchema: tool.inputSchema as Record<string, unknown>,
          });
        }
      } catch (error) {
        console.error(
          `[MCP] Error listing tools for ${connectedClient.server.name}:`,
          error
        );
      }
    }

    return tools;
  }

  /**
   * 특정 도구 호출
   */
  async callTool(
    serverId: string,
    toolName: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const connectedClient = this.clients.get(serverId);
    if (!connectedClient) {
      throw new Error(`Server ${serverId} is not connected`);
    }

    const result = await connectedClient.client.callTool({
      name: toolName,
      arguments: args,
    });

    return result;
  }

  /**
   * 모든 연결된 서버의 Prompts 목록 반환
   */
  async getAllPrompts(): Promise<MCPPrompt[]> {
    const prompts: MCPPrompt[] = [];

    for (const [, connectedClient] of this.clients) {
      try {
        const promptsResult = await connectedClient.client.listPrompts();
        for (const prompt of promptsResult.prompts) {
          prompts.push({
            name: prompt.name,
            description: prompt.description,
            arguments: prompt.arguments?.map((arg) => ({
              name: arg.name,
              description: arg.description,
              required: arg.required,
            })),
            serverId: connectedClient.server.id,
            serverName: connectedClient.server.name,
          });
        }
      } catch (error) {
        console.error(
          `[MCP] Error listing prompts for ${connectedClient.server.name}:`,
          error
        );
      }
    }

    return prompts;
  }

  /**
   * 특정 Prompt 실행
   */
  async getPrompt(
    serverId: string,
    promptName: string,
    args?: Record<string, unknown>
  ): Promise<unknown> {
    const connectedClient = this.clients.get(serverId);
    if (!connectedClient) {
      throw new Error(`Server ${serverId} is not connected`);
    }

    // arguments를 string으로 변환 (MCP SDK 요구사항)
    const stringArgs: Record<string, string> = {};
    if (args) {
      for (const [key, value] of Object.entries(args)) {
        stringArgs[key] = String(value);
      }
    }

    const result = await connectedClient.client.getPrompt({
      name: promptName,
      arguments: stringArgs,
    });

    return result;
  }

  /**
   * 모든 연결된 서버의 Resources 목록 반환
   */
  async getAllResources(): Promise<MCPResource[]> {
    const resources: MCPResource[] = [];

    for (const [, connectedClient] of this.clients) {
      try {
        const resourcesResult = await connectedClient.client.listResources();
        for (const resource of resourcesResult.resources) {
          resources.push({
            uri: resource.uri,
            name: resource.name,
            description: resource.description,
            mimeType: resource.mimeType,
            serverId: connectedClient.server.id,
            serverName: connectedClient.server.name,
          });
        }
      } catch (error) {
        console.error(
          `[MCP] Error listing resources for ${connectedClient.server.name}:`,
          error
        );
      }
    }

    return resources;
  }

  /**
   * 특정 Resource 읽기
   */
  async readResource(serverId: string, uri: string): Promise<unknown> {
    const connectedClient = this.clients.get(serverId);
    if (!connectedClient) {
      throw new Error(`Server ${serverId} is not connected`);
    }

    const result = await connectedClient.client.readResource({
      uri,
    });

    return result;
  }
}

// global 객체에 MCPManager 저장 (HMR에서도 연결 유지)
declare global {
  // eslint-disable-next-line no-var
  var mcpManager: MCPManager | undefined;
}

export const mcpManager = global.mcpManager ?? new MCPManager();

if (process.env.NODE_ENV !== 'production') {
  global.mcpManager = mcpManager;
}
