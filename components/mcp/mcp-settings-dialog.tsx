'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Settings,
  Plus,
  Trash2,
  Plug,
  PlugZap,
  Loader2,
  AlertCircle,
  Wrench,
  Play,
  FileJson,
  FormInput,
  CheckCircle2,
  XCircle,
  MessageSquare,
  FolderOpen,
  Download,
  Upload,
} from 'lucide-react';
import type {
  MCPServer,
  MCPServerStatus,
  MCPTool,
  MCPPrompt,
  MCPResource,
  ServerConfig,
} from '@/lib/mcp/types';

interface MCPSettingsDialogProps {}

const STORAGE_KEY = 'mcp_servers';

export function MCPSettingsDialog({}: MCPSettingsDialogProps) {
  const [open, setOpen] = useState(false);
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [serverStatuses, setServerStatuses] = useState<MCPServerStatus[]>([]);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // 새 서버 추가 폼
  const [newServerName, setNewServerName] = useState('');
  const [newServerType, setNewServerType] = useState<'stdio' | 'http'>('stdio');
  const [newServerCommand, setNewServerCommand] = useState('npx');
  const [newServerArgs, setNewServerArgs] = useState('-y @philschmid/weather-mcp');
  const [newServerUrl, setNewServerUrl] = useState('');

  // 도구 테스트 상태
  const [tools, setTools] = useState<MCPTool[]>([]);
  const [selectedTool, setSelectedTool] = useState<MCPTool | null>(null);
  const [inputMode, setInputMode] = useState<'json' | 'form'>('json');
  const [jsonInput, setJsonInput] = useState('{}');
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [isExecuting, setIsExecuting] = useState(false);
  const [executeResult, setExecuteResult] = useState<{
    success: boolean;
    data?: unknown;
    error?: string;
  } | null>(null);

  // Prompts 상태
  const [prompts, setPrompts] = useState<MCPPrompt[]>([]);
  const [selectedPrompt, setSelectedPrompt] = useState<MCPPrompt | null>(null);
  const [promptArgs, setPromptArgs] = useState<Record<string, string>>({});
  const [isExecutingPrompt, setIsExecutingPrompt] = useState(false);
  const [promptResult, setPromptResult] = useState<{
    success: boolean;
    data?: unknown;
    error?: string;
  } | null>(null);

  // Resources 상태
  const [resources, setResources] = useState<MCPResource[]>([]);
  const [selectedResource, setSelectedResource] = useState<MCPResource | null>(null);
  const [isReadingResource, setIsReadingResource] = useState(false);
  const [resourceContent, setResourceContent] = useState<{
    success: boolean;
    data?: unknown;
    error?: string;
  } | null>(null);

  // localStorage에서 서버 목록 로드
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setServers(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse MCP servers:', e);
      }
    }
  }, []);

  // 서버 목록을 localStorage에 저장
  useEffect(() => {
    if (servers.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(servers));
    }
  }, [servers]);

  // 서버 상태 조회
  const fetchServerStatuses = async () => {
    try {
      const response = await fetch('/api/mcp/servers');
      if (response.ok) {
        const data = await response.json();
        setServerStatuses(data.servers);
      }
    } catch (error) {
      console.error('Failed to fetch server statuses:', error);
    }
  };

  // 도구 목록 조회
  const fetchTools = async () => {
    try {
      const response = await fetch('/api/mcp/tools');
      if (response.ok) {
        const data = await response.json();
        setTools(data.tools);
      }
    } catch (error) {
      console.error('Failed to fetch tools:', error);
    }
  };

  // Prompts 목록 조회
  const fetchPrompts = async () => {
    try {
      const response = await fetch('/api/mcp/prompts');
      if (response.ok) {
        const data = await response.json();
        setPrompts(data.prompts || []);
      }
    } catch (error) {
      console.error('Failed to fetch prompts:', error);
    }
  };

  // Resources 목록 조회
  const fetchResources = async () => {
    try {
      const response = await fetch('/api/mcp/resources');
      if (response.ok) {
        const data = await response.json();
        setResources(data.resources || []);
      }
    } catch (error) {
      console.error('Failed to fetch resources:', error);
    }
  };

  // 다이얼로그 열릴 때 상태 조회
  useEffect(() => {
    if (open) {
      fetchServerStatuses();
      fetchTools();
      fetchPrompts();
      fetchResources();
    }
  }, [open]);

  // 서버 추가
  const addServer = () => {
    if (!newServerName.trim()) return;

    let config: ServerConfig;
    if (newServerType === 'stdio') {
      if (!newServerCommand.trim()) return;
      config = {
        type: 'stdio',
        command: newServerCommand.trim(),
        args: newServerArgs.split(' ').filter(Boolean),
      };
    } else {
      if (!newServerUrl.trim()) return;
      config = {
        type: 'http',
        url: newServerUrl.trim(),
      };
    }

    const newServer: MCPServer = {
      id: `server-${Date.now()}`,
      name: newServerName.trim(),
      config,
      enabled: true,
    };

    setServers((prev) => [...prev, newServer]);

    // 폼 초기화
    setNewServerName('');
    setNewServerCommand('npx');
    setNewServerArgs('-y @philschmid/weather-mcp');
    setNewServerUrl('');
  };

  // 서버 삭제
  const deleteServer = async (id: string) => {
    await disconnectServer(id);
    setServers((prev) => prev.filter((s) => s.id !== id));

    const remaining = servers.filter((s) => s.id !== id);
    if (remaining.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  // 서버 연결
  const connectServer = async (server: MCPServer) => {
    setConnectingId(server.id);
    setConnectionError(null);
    try {
      const response = await fetch('/api/mcp/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ server }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to connect');
      }

      await fetchServerStatuses();
      await fetchTools();
      await fetchPrompts();
      await fetchResources();
    } catch (error) {
      console.error('Failed to connect to server:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setConnectionError(errorMessage);
    } finally {
      setConnectingId(null);
    }
  };

  // 서버 연결 해제
  const disconnectServer = async (serverId: string) => {
    setConnectingId(serverId);
    try {
      const response = await fetch('/api/mcp/servers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serverId }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to disconnect');
      }

      await fetchServerStatuses();
      await fetchTools();
      await fetchPrompts();
      await fetchResources();
    } catch (error) {
      console.error('Failed to disconnect from server:', error);
    } finally {
      setConnectingId(null);
    }
  };

  // Prompt 선택 핸들러
  const handlePromptSelect = (promptKey: string) => {
    const prompt = prompts.find((p) => `${p.serverId}:${p.name}` === promptKey);
    setSelectedPrompt(prompt || null);
    setPromptResult(null);

    if (prompt?.arguments) {
      const defaults: Record<string, string> = {};
      for (const arg of prompt.arguments) {
        defaults[arg.name] = '';
      }
      setPromptArgs(defaults);
    } else {
      setPromptArgs({});
    }
  };

  // Prompt 실행
  const executePrompt = async () => {
    if (!selectedPrompt) return;

    setIsExecutingPrompt(true);
    setPromptResult(null);

    try {
      const response = await fetch('/api/mcp/prompts/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serverId: selectedPrompt.serverId,
          promptName: selectedPrompt.name,
          arguments: promptArgs,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setPromptResult({ success: true, data: data.result });
      } else {
        setPromptResult({ success: false, error: data.error });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setPromptResult({ success: false, error: errorMessage });
    } finally {
      setIsExecutingPrompt(false);
    }
  };

  // Resource 읽기
  const readResource = async (resource: MCPResource) => {
    setIsReadingResource(true);
    setSelectedResource(resource);
    setResourceContent(null);

    try {
      const response = await fetch('/api/mcp/resources/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serverId: resource.serverId,
          uri: resource.uri,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setResourceContent({ success: true, data: data.result });
      } else {
        setResourceContent({ success: false, error: data.error });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setResourceContent({ success: false, error: errorMessage });
    } finally {
      setIsReadingResource(false);
    }
  };

  // 설정 내보내기
  const exportSettings = () => {
    const settings = {
      mcp_servers: servers,
      chat_sessions: JSON.parse(localStorage.getItem('chat_sessions') || '[]'),
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(settings, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mcp-settings-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 설정 가져오기
  const importSettings = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const settings = JSON.parse(text);

      if (settings.mcp_servers) {
        setServers(settings.mcp_servers);
      }
      if (settings.chat_sessions) {
        localStorage.setItem('chat_sessions', JSON.stringify(settings.chat_sessions));
      }

      alert('설정을 성공적으로 가져왔습니다.');
    } catch (error) {
      alert('설정 파일을 읽는데 실패했습니다. 파일 형식을 확인해주세요.');
      console.error('Failed to import settings:', error);
    }

    // 파일 입력 초기화
    event.target.value = '';
  };

  // 서버가 연결되어 있는지 확인
  const isServerConnected = (serverId: string) => {
    return serverStatuses.some((s) => s.id === serverId);
  };

  // 서버 상태 가져오기
  const getServerStatus = (serverId: string) => {
    return serverStatuses.find((s) => s.id === serverId);
  };

  // 도구 선택 핸들러
  const handleToolSelect = (toolKey: string) => {
    const tool = tools.find((t) => `${t.serverId}:${t.name}` === toolKey);
    setSelectedTool(tool || null);
    setExecuteResult(null);

    if (tool?.inputSchema) {
      // JSON 모드 초기화
      const schema = tool.inputSchema as { properties?: Record<string, unknown> };
      const properties = schema.properties || {};
      const defaultValues: Record<string, unknown> = {};
      for (const key of Object.keys(properties)) {
        defaultValues[key] = '';
      }
      setJsonInput(JSON.stringify(defaultValues, null, 2));

      // Form 모드 초기화
      const formDefaults: Record<string, string> = {};
      for (const key of Object.keys(properties)) {
        formDefaults[key] = '';
      }
      setFormValues(formDefaults);
    } else {
      setJsonInput('{}');
      setFormValues({});
    }
  };

  // 도구 실행
  const executeTool = async () => {
    if (!selectedTool) return;

    setIsExecuting(true);
    setExecuteResult(null);

    try {
      let args: Record<string, unknown>;

      if (inputMode === 'json') {
        args = JSON.parse(jsonInput);
      } else {
        // Form 값을 적절한 타입으로 변환
        args = { ...formValues };
        const schema = selectedTool.inputSchema as {
          properties?: Record<string, { type?: string }>;
        };
        if (schema?.properties) {
          for (const [key, prop] of Object.entries(schema.properties)) {
            const value = formValues[key];
            if (prop.type === 'number' || prop.type === 'integer') {
              args[key] = value ? Number(value) : undefined;
            } else if (prop.type === 'boolean') {
              args[key] = value === 'true';
            }
          }
        }
      }

      const response = await fetch('/api/mcp/tools/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serverId: selectedTool.serverId,
          toolName: selectedTool.name,
          arguments: args,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setExecuteResult({ success: true, data: data.result });
      } else {
        setExecuteResult({ success: false, error: data.error });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setExecuteResult({ success: false, error: errorMessage });
    } finally {
      setIsExecuting(false);
    }
  };

  // inputSchema에서 필드 목록 추출
  const getSchemaFields = () => {
    if (!selectedTool?.inputSchema) return [];

    const schema = selectedTool.inputSchema as {
      properties?: Record<string, { type?: string; description?: string }>;
      required?: string[];
    };

    const properties = schema.properties || {};
    const required = schema.required || [];

    return Object.entries(properties).map(([name, prop]) => ({
      name,
      type: prop.type || 'string',
      description: prop.description,
      required: required.includes(name),
    }));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="relative">
          <Settings className="h-4 w-4" />
          {serverStatuses.length > 0 && (
            <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-green-500" />
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            MCP 설정
          </DialogTitle>
          <DialogDescription>
            MCP 서버를 관리하고 도구를 테스트합니다.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="servers" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="servers">서버 관리</TabsTrigger>
            <TabsTrigger value="test" disabled={tools.length === 0}>
              도구 {tools.length > 0 && `(${tools.length})`}
            </TabsTrigger>
            <TabsTrigger value="prompts" disabled={prompts.length === 0}>
              Prompts {prompts.length > 0 && `(${prompts.length})`}
            </TabsTrigger>
            <TabsTrigger value="resources" disabled={resources.length === 0}>
              Resources {resources.length > 0 && `(${resources.length})`}
            </TabsTrigger>
            <TabsTrigger value="settings">설정</TabsTrigger>
          </TabsList>

          {/* 서버 관리 탭 */}
          <TabsContent value="servers">
            <ScrollArea className="max-h-[50vh] pr-4">
              {/* 연결 에러 메시지 */}
              {connectionError && (
                <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <div className="flex items-start gap-2 text-destructive">
                    <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                    <div className="text-sm">
                      <p className="font-medium">연결 실패</p>
                      <p className="mt-1 text-destructive/80">{connectionError}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 text-xs"
                    onClick={() => setConnectionError(null)}
                  >
                    닫기
                  </Button>
                </div>
              )}

              {/* 서버 목록 */}
              <div className="space-y-3 mb-6">
                {servers.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    등록된 서버가 없습니다. 아래에서 새 서버를 추가하세요.
                  </div>
                ) : (
                  servers.map((server) => {
                    const status = getServerStatus(server.id);
                    const connected = isServerConnected(server.id);
                    const isConnecting = connectingId === server.id;

                    return (
                      <Card key={server.id} className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              {connected ? (
                                <PlugZap className="h-4 w-4 text-green-500" />
                              ) : (
                                <Plug className="h-4 w-4 text-muted-foreground" />
                              )}
                              <span className="font-medium truncate">{server.name}</span>
                              {connected && status && (
                                <span className="text-xs text-muted-foreground">
                                  ({status.toolCount}개 도구)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 truncate">
                              {server.config.type === 'stdio'
                                ? `${server.config.command} ${server.config.args.join(' ')}`
                                : server.config.url}
                            </div>
                            {status?.error && (
                              <div className="flex items-center gap-1 text-xs text-destructive mt-1">
                                <AlertCircle className="h-3 w-3" />
                                {status.error}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 ml-4">
                            <Button
                              variant={connected ? 'destructive' : 'default'}
                              size="sm"
                              disabled={isConnecting}
                              onClick={() =>
                                connected ? disconnectServer(server.id) : connectServer(server)
                              }
                            >
                              {isConnecting ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : connected ? (
                                '연결 해제'
                              ) : (
                                '연결'
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => deleteServer(server.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>

              {/* 새 서버 추가 폼 */}
              <Card className="p-4">
                <h4 className="font-medium mb-3 flex items-center gap-2">
                  <Plus className="h-4 w-4" />새 서버 추가
                </h4>

                <div className="space-y-3">
                  <div>
                    <label className="text-sm text-muted-foreground">서버 이름</label>
                    <Input
                      placeholder="예: Weather MCP"
                      value={newServerName}
                      onChange={(e) => setNewServerName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="text-sm text-muted-foreground">연결 타입</label>
                    <div className="flex gap-2 mt-1">
                      <Button
                        variant={newServerType === 'stdio' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setNewServerType('stdio')}
                      >
                        Stdio (로컬)
                      </Button>
                      <Button
                        variant={newServerType === 'http' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setNewServerType('http')}
                      >
                        HTTP (원격)
                      </Button>
                    </div>
                  </div>

                  {newServerType === 'stdio' ? (
                    <>
                      <div>
                        <label className="text-sm text-muted-foreground">명령어</label>
                        <Input
                          placeholder="예: npx"
                          value={newServerCommand}
                          onChange={(e) => setNewServerCommand(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="text-sm text-muted-foreground">
                          인자 (공백으로 구분)
                        </label>
                        <Input
                          placeholder="예: -y @philschmid/weather-mcp"
                          value={newServerArgs}
                          onChange={(e) => setNewServerArgs(e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="text-sm text-muted-foreground">서버 URL</label>
                      <Input
                        placeholder="예: http://localhost:3001/mcp"
                        value={newServerUrl}
                        onChange={(e) => setNewServerUrl(e.target.value)}
                      />
                    </div>
                  )}

                  <Button onClick={addServer} className="w-full">
                    <Plus className="h-4 w-4 mr-2" />
                    서버 추가
                  </Button>
                </div>
              </Card>
            </ScrollArea>

            {/* 도움말 */}
            <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg mt-4 space-y-2">
              <p>
                <strong>사용 가능한 MCP 서버 예시:</strong>
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>
                  날씨: <code className="bg-background px-1 rounded">npx -y @philschmid/weather-mcp</code>
                </li>
                <li>
                  파일시스템:{' '}
                  <code className="bg-background px-1 rounded">
                    npx -y @anthropic/mcp-server-filesystem
                  </code>
                </li>
                <li>
                  GitHub:{' '}
                  <code className="bg-background px-1 rounded">npx -y @anthropic/mcp-server-github</code>
                </li>
              </ul>
              <p className="mt-2 pt-2 border-t">
                <AlertCircle className="h-3 w-3 inline mr-1" />
                공용/공유PC에서는 민감 정보 저장에 주의하세요.
              </p>
            </div>
          </TabsContent>

          {/* 도구 테스트 탭 */}
          <TabsContent value="test">
            <ScrollArea className="max-h-[55vh] pr-4">
              <div className="space-y-4">
                {/* 도구 선택 */}
                <div>
                  <label className="text-sm font-medium mb-2 block">도구 선택</label>
                  <Select onValueChange={handleToolSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="테스트할 도구를 선택하세요" />
                    </SelectTrigger>
                    <SelectContent>
                      {tools.map((tool) => (
                        <SelectItem
                          key={`${tool.serverId}:${tool.name}`}
                          value={`${tool.serverId}:${tool.name}`}
                        >
                          <div className="flex flex-col">
                            <span className="font-medium">{tool.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {tool.serverName}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedTool && (
                  <>
                    {/* 도구 설명 */}
                    {selectedTool.description && (
                      <div className="p-3 bg-muted rounded-lg text-sm">
                        {selectedTool.description}
                      </div>
                    )}

                    {/* Input Schema 표시 */}
                    <div>
                      <label className="text-sm font-medium mb-2 block">Input Schema</label>
                      <pre className="p-3 bg-muted rounded-lg text-xs overflow-auto max-h-32">
                        {JSON.stringify(selectedTool.inputSchema, null, 2)}
                      </pre>
                    </div>

                    {/* 입력 모드 전환 */}
                    <div>
                      <label className="text-sm font-medium mb-2 block">Arguments 입력</label>
                      <div className="flex gap-2 mb-3">
                        <Button
                          variant={inputMode === 'json' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setInputMode('json')}
                        >
                          <FileJson className="h-4 w-4 mr-1" />
                          JSON
                        </Button>
                        <Button
                          variant={inputMode === 'form' ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setInputMode('form')}
                        >
                          <FormInput className="h-4 w-4 mr-1" />
                          Form
                        </Button>
                      </div>

                      {inputMode === 'json' ? (
                        <Textarea
                          className="font-mono text-sm min-h-[120px]"
                          value={jsonInput}
                          onChange={(e) => setJsonInput(e.target.value)}
                          placeholder='{"key": "value"}'
                        />
                      ) : (
                        <div className="space-y-3">
                          {getSchemaFields().length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                              이 도구는 입력 파라미터가 없습니다.
                            </p>
                          ) : (
                            getSchemaFields().map((field) => (
                              <div key={field.name}>
                                <label className="text-sm text-muted-foreground flex items-center gap-1">
                                  {field.name}
                                  {field.required && (
                                    <span className="text-destructive">*</span>
                                  )}
                                  <span className="text-xs">({field.type})</span>
                                </label>
                                {field.description && (
                                  <p className="text-xs text-muted-foreground mb-1">
                                    {field.description}
                                  </p>
                                )}
                                <Input
                                  value={formValues[field.name] || ''}
                                  onChange={(e) =>
                                    setFormValues((prev) => ({
                                      ...prev,
                                      [field.name]: e.target.value,
                                    }))
                                  }
                                  placeholder={`${field.type} 값 입력`}
                                />
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    {/* 실행 버튼 */}
                    <Button
                      onClick={executeTool}
                      disabled={isExecuting}
                      className="w-full"
                    >
                      {isExecuting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          실행 중...
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 mr-2" />
                          도구 실행
                        </>
                      )}
                    </Button>

                    {/* 실행 결과 */}
                    {executeResult && (
                      <div
                        className={`p-4 rounded-lg border ${
                          executeResult.success
                            ? 'bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800'
                            : 'bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          {executeResult.success ? (
                            <>
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                              <span className="font-medium text-green-600">성공</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="h-4 w-4 text-red-600" />
                              <span className="font-medium text-red-600">실패</span>
                            </>
                          )}
                        </div>
                        <pre className="text-xs overflow-auto max-h-48 p-2 bg-background/50 rounded">
                          {executeResult.success
                            ? JSON.stringify(executeResult.data, null, 2)
                            : executeResult.error}
                        </pre>
                      </div>
                    )}
                  </>
                )}

                {!selectedTool && tools.length > 0 && (
                  <div className="text-center text-muted-foreground py-8">
                    위에서 테스트할 도구를 선택하세요.
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Prompts 탭 */}
          <TabsContent value="prompts">
            <ScrollArea className="max-h-[55vh] pr-4">
              <div className="space-y-4">
                {/* Prompt 선택 */}
                <div>
                  <label className="text-sm font-medium mb-2 block">Prompt 선택</label>
                  <Select onValueChange={handlePromptSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="테스트할 Prompt를 선택하세요" />
                    </SelectTrigger>
                    <SelectContent>
                      {prompts.map((prompt) => (
                        <SelectItem
                          key={`${prompt.serverId}:${prompt.name}`}
                          value={`${prompt.serverId}:${prompt.name}`}
                        >
                          <div className="flex flex-col">
                            <span className="font-medium">{prompt.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {prompt.serverName}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedPrompt && (
                  <>
                    {/* Prompt 설명 */}
                    {selectedPrompt.description && (
                      <div className="p-3 bg-muted rounded-lg text-sm">
                        {selectedPrompt.description}
                      </div>
                    )}

                    {/* Arguments 입력 */}
                    {selectedPrompt.arguments && selectedPrompt.arguments.length > 0 && (
                      <div>
                        <label className="text-sm font-medium mb-2 block">Arguments</label>
                        <div className="space-y-3">
                          {selectedPrompt.arguments.map((arg) => (
                            <div key={arg.name}>
                              <label className="text-sm text-muted-foreground flex items-center gap-1">
                                {arg.name}
                                {arg.required && <span className="text-destructive">*</span>}
                              </label>
                              {arg.description && (
                                <p className="text-xs text-muted-foreground mb-1">
                                  {arg.description}
                                </p>
                              )}
                              <Input
                                value={promptArgs[arg.name] || ''}
                                onChange={(e) =>
                                  setPromptArgs((prev) => ({
                                    ...prev,
                                    [arg.name]: e.target.value,
                                  }))
                                }
                                placeholder={`${arg.name} 값 입력`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 실행 버튼 */}
                    <Button
                      onClick={executePrompt}
                      disabled={isExecutingPrompt}
                      className="w-full"
                    >
                      {isExecutingPrompt ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          실행 중...
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 mr-2" />
                          Prompt 실행
                        </>
                      )}
                    </Button>

                    {/* 실행 결과 */}
                    {promptResult && (
                      <div
                        className={`p-4 rounded-lg border ${
                          promptResult.success
                            ? 'bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800'
                            : 'bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          {promptResult.success ? (
                            <>
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                              <span className="font-medium text-green-600">성공</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="h-4 w-4 text-red-600" />
                              <span className="font-medium text-red-600">실패</span>
                            </>
                          )}
                        </div>
                        <pre className="text-xs overflow-auto max-h-48 p-2 bg-background/50 rounded">
                          {promptResult.success
                            ? JSON.stringify(promptResult.data, null, 2)
                            : promptResult.error}
                        </pre>
                      </div>
                    )}
                  </>
                )}

                {!selectedPrompt && prompts.length > 0 && (
                  <div className="text-center text-muted-foreground py-8">
                    위에서 테스트할 Prompt를 선택하세요.
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Resources 탭 */}
          <TabsContent value="resources">
            <ScrollArea className="max-h-[55vh] pr-4">
              <div className="space-y-3">
                {resources.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    사용 가능한 Resource가 없습니다.
                  </div>
                ) : (
                  resources.map((resource) => (
                    <Card key={`${resource.serverId}:${resource.uri}`} className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <FolderOpen className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium truncate">{resource.name || resource.uri}</span>
                          </div>
                          {resource.description && (
                            <p className="text-sm text-muted-foreground mt-1">
                              {resource.description}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1 font-mono truncate">
                            {resource.uri}
                          </p>
                          {resource.mimeType && (
                            <span className="text-xs text-muted-foreground">
                              {resource.mimeType}
                            </span>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => readResource(resource)}
                          disabled={isReadingResource && selectedResource?.uri === resource.uri}
                        >
                          {isReadingResource && selectedResource?.uri === resource.uri ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              읽는 중...
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4 mr-2" />
                              읽기
                            </>
                          )}
                        </Button>
                      </div>
                    </Card>
                  ))
                )}

                {/* Resource 내용 표시 */}
                {selectedResource && resourceContent && (
                  <Card className="p-4 mt-4">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="font-medium">Resource 내용</span>
                      <span className="text-xs text-muted-foreground">
                        ({selectedResource.uri})
                      </span>
                    </div>
                    <div
                      className={`p-4 rounded-lg border ${
                        resourceContent.success
                          ? 'bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800'
                          : 'bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800'
                      }`}
                    >
                      {resourceContent.success ? (
                        <pre className="text-xs overflow-auto max-h-64 p-2 bg-background/50 rounded">
                          {JSON.stringify(resourceContent.data, null, 2)}
                        </pre>
                      ) : (
                        <div className="flex items-center gap-2 text-red-600">
                          <XCircle className="h-4 w-4" />
                          <span>{resourceContent.error}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* 설정 탭 */}
          <TabsContent value="settings">
            <ScrollArea className="max-h-[55vh] pr-4">
              <div className="space-y-4">
                <Card className="p-4">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <Download className="h-4 w-4" />
                    설정 내보내기
                  </h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    현재 MCP 서버 설정과 채팅 세션을 JSON 파일로 내보냅니다.
                  </p>
                  <Button onClick={exportSettings} className="w-full">
                    <Download className="h-4 w-4 mr-2" />
                    설정 내보내기
                  </Button>
                </Card>

                <Card className="p-4">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <Upload className="h-4 w-4" />
                    설정 가져오기
                  </h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    JSON 파일에서 설정을 가져옵니다. 기존 설정은 덮어씌워집니다.
                  </p>
                  <div className="relative">
                    <input
                      type="file"
                      accept=".json"
                      onChange={importSettings}
                      className="hidden"
                      id="import-settings"
                    />
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => document.getElementById('import-settings')?.click()}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      파일 선택
                    </Button>
                  </div>
                </Card>

                <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg space-y-2">
                  <p>
                    <AlertCircle className="h-3 w-3 inline mr-1" />
                    <strong>주의사항:</strong>
                  </p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li>내보낸 파일에는 민감한 정보가 포함될 수 있습니다.</li>
                    <li>가져오기는 기존 설정을 완전히 덮어씁니다.</li>
                    <li>파일 형식이 올바른지 확인하세요.</li>
                  </ul>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
