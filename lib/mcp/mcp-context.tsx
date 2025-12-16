'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { MCPServerStatus } from './types';

interface MCPContextValue {
  serverStatuses: MCPServerStatus[];
  hasConnectedServers: boolean;
  isLoading: boolean;
  error: string | null;
  refreshStatuses: () => Promise<void>;
}

const MCPContext = createContext<MCPContextValue | undefined>(undefined);

export function MCPProvider({ children }: { children: React.ReactNode }) {
  const [serverStatuses, setServerStatuses] = useState<MCPServerStatus[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshStatuses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/mcp/servers');
      if (response.ok) {
        const data = await response.json();
        setServerStatuses(data.servers || []);
      } else {
        setError('서버 상태를 가져오는데 실패했습니다.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 초기 로드 및 주기적 갱신
  useEffect(() => {
    refreshStatuses();

    // 5초마다 상태 갱신
    const interval = setInterval(() => {
      refreshStatuses();
    }, 5000);

    return () => clearInterval(interval);
  }, [refreshStatuses]);

  const value: MCPContextValue = {
    serverStatuses,
    hasConnectedServers: serverStatuses.length > 0,
    isLoading,
    error,
    refreshStatuses,
  };

  return <MCPContext.Provider value={value}>{children}</MCPContext.Provider>;
}

export function useMCP() {
  const context = useContext(MCPContext);
  if (context === undefined) {
    throw new Error('useMCP must be used within an MCPProvider');
  }
  return context;
}
