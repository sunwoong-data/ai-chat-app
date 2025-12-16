/**
 * MCP 관련 타입 정의
 */

// MCP 서버 연결 설정 타입
export interface StdioServerConfig {
  type: 'stdio';
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export interface HttpServerConfig {
  type: 'http';
  url: string;
}

export type ServerConfig = StdioServerConfig | HttpServerConfig;

// MCP 서버 정보
export interface MCPServer {
  id: string;
  name: string;
  config: ServerConfig;
  enabled: boolean;
}

// MCP 서버 상태
export interface MCPServerStatus {
  id: string;
  name: string;
  connected: boolean;
  toolCount: number;
  error?: string;
}

// MCP 도구 정보
export interface MCPTool {
  name: string;
  description?: string;
  serverId: string;
  serverName: string;
  inputSchema?: Record<string, unknown>;
}

// MCP Prompt 정보
export interface MCPPrompt {
  name: string;
  description?: string;
  arguments?: Array<{ name: string; description?: string; required?: boolean }>;
  serverId: string;
  serverName: string;
}

// MCP Resource 정보
export interface MCPResource {
  uri: string;
  name?: string;
  description?: string;
  mimeType?: string;
  serverId: string;
  serverName: string;
}

// 도구 호출 정보 (UI 표시용)
export interface ToolCallInfo {
  id: string;
  toolName: string;
  serverName: string;
  arguments: Record<string, unknown>;
  result?: unknown;
  status: 'pending' | 'running' | 'success' | 'error';
  error?: string;
  timestamp: number;
}

// API 응답 타입
export interface MCPServersResponse {
  servers: MCPServerStatus[];
}

export interface MCPToolsResponse {
  tools: MCPTool[];
}

export interface MCPPromptsResponse {
  prompts: MCPPrompt[];
}

export interface MCPResourcesResponse {
  resources: MCPResource[];
}

export interface MCPConnectRequest {
  server: MCPServer;
}

export interface MCPDisconnectRequest {
  serverId: string;
}

export interface MCPExecutePromptRequest {
  serverId: string;
  promptName: string;
  arguments?: Record<string, unknown>;
}

export interface MCPReadResourceRequest {
  serverId: string;
  uri: string;
}
