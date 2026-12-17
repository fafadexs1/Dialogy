'use client';

import React, { useState, useMemo } from 'react';
import { Search, X, Loader2, MessageSquarePlus } from 'lucide-react';
import { getInboxChatsSnapshotAction } from '@/actions/chats';
import { InboxTriageDialog } from '../inbox-triage-dialog';
import { NewConversationDialog } from '../new-conversation-dialog';
import { Button } from '@/components/ui/button';
import { InboxThemePicker } from '../inbox-design';
import { MobileChatCard } from './mobile-chat-card';
import { useInboxStore } from '@/hooks/use-inbox-store';
import { isChatInInboxQueueScope } from '@/lib/inbox-pagination';
import { isChatVisibleForOwnership } from '@/lib/inbox-ownership';
import type { MobileInboxTab, MobileChatListProps } from '@/types/mobile-chat';
import { cn } from '@/lib/utils';

interface TabConfig {
  id: MobileInboxTab;
  label: string;
}

const TABS: TabConfig[] = [
  { id: 'atendimentos', label: 'Atendendo' },
  { id: 'gerais', label: 'Fila' },
  { id: 'robo', label: 'Robô' },
  { id: 'encerrados', label: 'Encerrados' },
];

export function MobileChatList({
  chats,
  selectedChatId,
  onSelectChat,
  currentUser,
  ownershipFilter,
  onOwnershipFilterChange,
  isLoadingMore = false,
  hasMore = false,
  onLoadMore,
  className,
}: MobileChatListProps) {
  const [activeTab, setActiveTab] = useState<MobileInboxTab>('atendimentos');
  const [searchQuery, setSearchQuery] = useState('');

  const workspaceId = currentUser?.activeWorkspaceId;
  const refreshSeq = React.useRef(0);
  React.useEffect(() => () => { refreshSeq.current++; }, [workspaceId, ownershipFilter]);

  const refreshAfterSend = async () => {
    if (!workspaceId) return;
    setActiveTab('atendimentos');
    setSearchQuery('');
    const seq = ++refreshSeq.current;
    try {
      const data = await getInboxChatsSnapshotAction({ workspaceId, status: 'atendimentos', ownership: ownershipFilter });
      if (seq !== refreshSeq.current || !data.success) return;
      const store = useInboxStore.getState();
      store.upsertChats(data.chats);
      if (data.counts) store.setInboxCounts(data.counts);
    } catch (error) {
      console.error('[MobileChatList] Falha ao atualizar conversas', error);
    }
  };

  // Live queue counts from global Zustand store
  const inboxCounts = useInboxStore((state) => state.inboxCounts);

  // Filter chats by Tab, Search query, and Ownership
  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return chats.filter((chat) => {
      // 1. Tab filter
      let matchesTab = false;
      if (activeTab === 'robo') {
        matchesTab = chat.status === 'gerais' && isChatInInboxQueueScope(chat, 'robo');
      } else if (activeTab === 'gerais') {
        matchesTab = chat.status === 'gerais' && isChatInInboxQueueScope(chat, 'fila');
      } else if (activeTab === 'atendimentos') {
        matchesTab = chat.status === 'atendimentos';
      } else if (activeTab === 'encerrados') {
        matchesTab = chat.status === 'encerrados';
      }

      if (!matchesTab) return false;

      // 2. Ownership filter (only for Atendendo and Encerrados)
      if (activeTab === 'atendimentos' || activeTab === 'encerrados') {
        const isVisible = isChatVisibleForOwnership(
          {
            id: chat.id,
            status: chat.status,
            agent_id: chat.agentId || chat.agent?.id || null,
          },
          ownershipFilter,
          currentUser?.id
        );
        if (!isVisible) return false;
      }

      // 3. Search query filter
      if (q) {
        const name = chat.contact?.name?.toLowerCase() || '';
        const phone = chat.contact?.phone?.toLowerCase() || '';
        const protocol = chat.protocol?.toLowerCase() || '';
        if (!name.includes(q) && !phone.includes(q) && !protocol.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [activeTab, chats, currentUser?.id, ownershipFilter, searchQuery]);

  return (
    <div
      className={cn(
        'mobile-chat-screen flex h-[100dvh] w-full flex-col overflow-hidden bg-background',
        className
      )}
    >
      {/* Top Header & Search Area */}
      <header className="safe-area-top shrink-0 px-4 pt-3">
        <div className="flex items-center justify-between gap-2 py-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground">Conversas</h1>
            {workspaceId && <InboxTriageDialog key={workspaceId} workspaceId={workspaceId} />}
          </div>

          <div role="group" aria-label="Mostrar conversas" className="flex shrink-0 items-center p-0.5 max-[360px]:[&>button]:px-2">
            <button
              type="button"
              aria-pressed={ownershipFilter === 'mine'}
              onClick={() => onOwnershipFilterChange('mine')}
              className={cn(
                'h-7 px-3 text-xs font-semibold',
                ownershipFilter === 'mine'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Minhas
            </button>
            <button
              type="button"
              aria-pressed={ownershipFilter === 'everyone'}
              onClick={() => onOwnershipFilterChange('everyone')}
              className={cn(
                'h-7 px-3 text-xs font-semibold',
                ownershipFilter === 'everyone'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Todas
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="pb-3">
          <label className="flex h-10 items-center gap-2 px-3">
            <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar conversas"
              placeholder="Buscar conversas"
              className="flex-1 outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="shrink-0 text-muted-foreground hover:text-foreground"
                aria-label="Limpar busca"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <InboxThemePicker />
          {workspaceId && (
            <NewConversationDialog
              workspaceId={workspaceId}
              trigger={<button type="button" aria-label="Nova conversa" className="inbox-mobile-compose"><MessageSquarePlus size={19} /></button>}
              onActionSuccess={refreshAfterSend}
            />
          )}
        </div>

        <nav
          aria-label="Filas de atendimento"
          className="-mx-4 flex items-center overflow-x-auto border-b border-border/60 px-1.5 no-scrollbar"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const count = inboxCounts?.[tab.id] ?? 0;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={isActive ? 'true' : undefined}
                className={cn(
                  'relative flex h-11 flex-auto items-center justify-center gap-1 px-1.5 text-[13px] whitespace-nowrap max-[360px]:px-1 max-[360px]:text-xs',
                  isActive ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'
                )}
              >
                <span>{tab.label}</span>
                {count > 0 && tab.id !== 'encerrados' && (
                  <span
                    className={cn(
                      'flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : tab.id === 'gerais' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Chat Cards List */}
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        {filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground h-64">
            <p className="text-sm font-medium">Nenhuma conversa encontrada.</p>
            <p className="text-xs mt-1 text-muted-foreground/80">
              {searchQuery ? 'Tente buscar com outro termo.' : 'Esta fila está sem atendimentos no momento.'}
            </p>
          </div>
        ) : (
          filteredChats.map((chat) => (
            <MobileChatCard
              key={chat.id}
              chat={chat}
              isSelected={chat.id === selectedChatId}
              onClick={() => onSelectChat(chat.id)}
            />
          ))
        )}

        {/* Load More Trigger */}
        {hasMore && onLoadMore ? (
          <div className="flex justify-center p-4">
            <Button
              variant="outline"
              size="sm"
              onClick={onLoadMore}
              disabled={isLoadingMore}
              className="rounded-xl text-xs"
            >
              {isLoadingMore ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Carregando...
                </>
              ) : (
                'Carregar mais conversas'
              )}
            </Button>
          </div>
        ) : null}
      </main>
    </div>
  );
}
