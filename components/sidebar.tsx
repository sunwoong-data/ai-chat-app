'use client';

import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { MessageSquare, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ChatSession {
  id: string;
  title: string;
  timestamp: number;
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  sessions: ChatSession[];
}

export function Sidebar({
  isOpen,
  onClose,
  currentSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  sessions,
}: SidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-background transition-transform duration-300 md:static md:translate-x-0',
          !isOpen && '-translate-x-full'
        )}
      >
        <div className="flex h-14 items-center justify-between border-b px-4">
          <Button
            variant="outline"
            className="flex-1 justify-start gap-2"
            onClick={onNewChat}
          >
            <Plus className="h-4 w-4" />
            새 채팅
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-2 p-4">
            {sessions.length === 0 ? (
              <div className="text-center text-sm text-muted-foreground py-8">
                저장된 대화가 없습니다.
              </div>
            ) : (
              sessions.map((session) => (
                <div
                  key={session.id}
                  className={cn(
                    'group flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
                    currentSessionId === session.id
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground'
                  )}
                >
                  <button
                    className="flex flex-1 items-center gap-2 overflow-hidden text-left"
                    onClick={() => {
                      onSelectSession(session.id);
                      if (window.innerWidth < 768) {
                        onClose();
                      }
                    }}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0" />
                    <span className="truncate">{session.title}</span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm('이 대화를 삭제하시겠습니까?')) {
                        onDeleteSession(session.id);
                      }
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    </>
  );
}
