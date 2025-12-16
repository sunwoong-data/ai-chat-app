'use client';

import { Card } from '@/components/ui/card';
import {
  Wrench,
  CheckCircle,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Play,
  Clock,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import type { ToolCallInfo } from '@/lib/mcp/types';

interface ToolCallCardProps {
  toolCall: ToolCallInfo;
}

export function ToolCallCard({ toolCall }: ToolCallCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showResultPreview, setShowResultPreview] = useState(false);

  // 결과가 있으면 자동으로 확장
  useEffect(() => {
    if (toolCall.result !== undefined || toolCall.error) {
      setIsExpanded(true);
      setShowResultPreview(true);
    }
  }, [toolCall.result, toolCall.error]);

  const statusConfig = {
    pending: {
      icon: <Clock className="h-4 w-4 text-muted-foreground" />,
      text: '대기 중',
      bgColor: 'bg-muted/30',
      borderColor: 'border-muted',
      textColor: 'text-muted-foreground',
    },
    running: {
      icon: <Loader2 className="h-4 w-4 animate-spin text-blue-500" />,
      text: '실행 중...',
      bgColor: 'bg-blue-50 dark:bg-blue-950/20',
      borderColor: 'border-blue-200 dark:border-blue-800',
      textColor: 'text-blue-600 dark:text-blue-400',
    },
    success: {
      icon: <CheckCircle className="h-4 w-4 text-green-500" />,
      text: '완료',
      bgColor: 'bg-green-50 dark:bg-green-950/20',
      borderColor: 'border-green-200 dark:border-green-800',
      textColor: 'text-green-600 dark:text-green-400',
    },
    error: {
      icon: <AlertCircle className="h-4 w-4 text-destructive" />,
      text: '오류',
      bgColor: 'bg-red-50 dark:bg-red-950/20',
      borderColor: 'border-red-200 dark:border-red-800',
      textColor: 'text-destructive',
    },
  };

  const config = statusConfig[toolCall.status];

  // 결과 미리보기 텍스트 생성
  const getResultPreview = () => {
    if (toolCall.error) {
      return `오류: ${toolCall.error}`;
    }
    if (toolCall.result !== undefined) {
      if (typeof toolCall.result === 'string') {
        return toolCall.result.length > 100
          ? toolCall.result.substring(0, 100) + '...'
          : toolCall.result;
      }
      const jsonStr = JSON.stringify(toolCall.result);
      return jsonStr.length > 100 ? jsonStr.substring(0, 100) + '...' : jsonStr;
    }
    return null;
  };

  const resultPreview = getResultPreview();

  return (
    <Card
      className={`p-3 my-2 transition-all duration-200 ${config.bgColor} ${config.borderColor} border-2 ${
        toolCall.status === 'running' ? 'animate-pulse' : ''
      }`}
    >
      <div
        className="flex items-center justify-between cursor-pointer hover:opacity-80 transition-opacity"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className={`p-1.5 rounded-md ${config.bgColor}`}>
            {toolCall.status === 'running' ? (
              <Play className="h-3.5 w-3.5 text-blue-500" />
            ) : (
              <Wrench className="h-3.5 w-3.5 text-primary" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm truncate">{toolCall.toolName}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${config.bgColor} ${config.textColor} font-medium`}>
                {config.text}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-muted-foreground truncate">
                {toolCall.serverName}
              </span>
              {resultPreview && !isExpanded && (
                <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                  • {resultPreview}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 ml-2">
          {config.icon}
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 space-y-3 text-xs animate-in slide-in-from-top-2 duration-200">
          {/* 인자 */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-muted-foreground">입력 인자</span>
              <div className="flex-1 h-px bg-border" />
            </div>
            <div className="p-2.5 bg-background/60 rounded-md border border-border">
              <pre className="text-xs overflow-auto max-h-32 font-mono">
                {JSON.stringify(toolCall.arguments, null, 2)}
              </pre>
            </div>
          </div>

          {/* 결과 */}
          {toolCall.result !== undefined && (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                <span className="font-medium text-green-600 dark:text-green-400">실행 결과</span>
                <div className="flex-1 h-px bg-border" />
              </div>
              <div className="p-2.5 bg-green-50 dark:bg-green-950/10 rounded-md border border-green-200 dark:border-green-800">
                <pre className="text-xs overflow-auto max-h-48 font-mono">
                  {typeof toolCall.result === 'string'
                    ? toolCall.result
                    : JSON.stringify(toolCall.result, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* 오류 */}
          {toolCall.error && (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                <span className="font-medium text-destructive">오류 발생</span>
                <div className="flex-1 h-px bg-border" />
              </div>
              <div className="p-2.5 bg-destructive/10 rounded-md border border-destructive/20">
                <pre className="text-xs text-destructive whitespace-pre-wrap break-words">
                  {toolCall.error}
                </pre>
              </div>
            </div>
          )}

          {/* 실행 시간 */}
          {toolCall.timestamp && (
            <div className="text-xs text-muted-foreground pt-1 border-t border-border">
              실행 시간: {new Date(toolCall.timestamp).toLocaleTimeString()}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

interface ToolCallsListProps {
  toolCalls: ToolCallInfo[];
}

export function ToolCallsList({ toolCalls }: ToolCallsListProps) {
  if (toolCalls.length === 0) return null;

  return (
    <div className="space-y-1">
      {toolCalls.map((call) => (
        <ToolCallCard key={call.id} toolCall={call} />
      ))}
    </div>
  );
}
