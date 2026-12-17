'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ArrowRightLeft, CheckCheck, SquarePen, PlusCircle, File, Video, Mic, Image as ImageIcon, Users, Loader2, Filter, MessageSquare, MapPin, Megaphone, Check, UserCheck, PencilLine, User as UserIcon, ChevronsUpDown, AlertTriangle, ListTodo, CheckCircle2, Bot, MessageSquareQuote, Search, MessageCircle, X, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn, formatMessageTime } from '@/lib/utils';
import { badgeColorStyle } from '@/lib/color-contrast';
import { resolveClientMediaUrl } from '@/lib/storage-url';
import { Virtuoso } from 'react-virtuoso';
import { useInboxStore } from '@/hooks/use-inbox-store';
import { getInboxChatsSnapshotAction } from '@/actions/chats';
import { transferChatsBulkAction } from '@/actions/bulk-transfer';
import { AgentProfileSheet } from '@/components/team/agent-profile-sheet';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { type Chat, type OnlineAgent, type User, type Message, type Team, type AutopilotConfig } from '@/lib/types';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { usePresence } from '@/hooks/use-online-status';
import { FaWhatsapp, FaInstagram, FaFacebookMessenger, FaTelegram } from 'react-icons/fa6';
import { Badge } from '../ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from '../ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/select';
import { Textarea } from '../ui/textarea';
import { closeMultipleChatsAction, toggleMultipleChatsAutopilotAction } from '@/actions/chats';
import { guardedAssignChat, guardedCloseChat } from '@/actions/chat-guards';
import { toast } from '@/hooks/use-toast';
import { buildChatProtocol } from '@/lib/utils';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { getTeams } from '@/actions/teams';
import { getWorkspaceUsers } from '@/actions/crm';
import { getChatPlatformLabel, resolveChatPlatform } from '@/lib/chat-platform';
import { isMarketingMessage, matchesChatTeamFilter, matchesInboxMarketingFilter } from './chat-list-visibility';
import { isChatVisibleForOwnership, isOwnershipScopedChat } from '@/lib/inbox-ownership';
import { formatInboxCount, getInboxPaginationScope, hasMoreChatsInScope, isChatInInboxQueueScope, isInboxAssignmentFilterTab, resolveInboxStatusFilterForTab, scopeInboxListFilters, type InboxListFilters } from '@/lib/inbox-pagination';

import { SearchDetailsDialog } from './search-details-dialog';
import { QuickTagPopover } from './quick-tag-popover';
import { InboxSearchInput } from './inbox-search-input';
import { InboxThemePicker } from './inbox-design';
import { NewConversationDialog } from './new-conversation-dialog';
import { InboxTriageDialog } from './inbox-triage-dialog';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePremiumWheelScroller } from '@/hooks/use-premium-wheel-scroller';

const MAX_VISIBLE_ONLINE_AGENTS = 5;
const PRIORITY_REEVALUATION_INTERVAL_MS = 60_000;

interface LastMessagePreviewProps {
  message: Message;
  currentUser?: User | null;
  showSender?: boolean;
}

const isMessageOutgoing = (message: Message): boolean => Boolean(
  message.from_me ||
  message.direction === 'outgoing' ||
  message.sender?.type === 'user' ||
  message.sender?.type === 'system_agent'
);

const isIncomingCustomerMessage = (message: Message): boolean => (
  message.type !== 'system' && !isMessageOutgoing(message)
);

const LastMessagePreview: React.FC<LastMessagePreviewProps> = ({ message, currentUser, showSender = false }) => {
  const { latitude, longitude, address, locationName } = message.metadata || {};
  const isLocation = typeof latitude === 'number' && typeof longitude === 'number' || message.type === 'location';
  const isMedia = message.metadata?.mediaUrl || message.metadata?.thumbnail;
  const senderName = typeof message.sender?.name === 'string' ? message.sender.name.trim() : '';
  const senderId = typeof message.sender?.id === 'string' ? message.sender.id : undefined;
  const isFromCurrentUser = Boolean(
    currentUser &&
    (
      (senderId && senderId === currentUser.id) ||
      (senderName && senderName.toLowerCase() === currentUser.name.trim().toLowerCase())
    )
  );
  const isOutgoing = isMessageOutgoing(message);

  const senderMeta = (() => {
    if (message.type === 'system') {
      return {
        label: 'Sistema',
        tone: 'text-slate-400 dark:text-zinc-400',
        icon: <MessageSquare className="h-3 w-3" />
      };
    }

    if (message.sender?.type === 'system_agent') {
      return {
        label: 'Agente',
        tone: 'text-violet-600',
        icon: <MessageSquare className="h-3 w-3" />
      };
    }

    if (isOutgoing) {
      const shortName = senderName ? senderName.split(' ')[0] : '';
      return {
        label: isFromCurrentUser || !shortName ? 'Você' : shortName,
        tone: 'text-blue-600',
        icon: <UserCheck className="h-3 w-3" />
      };
    }

    return {
      label: 'Cliente',
      tone: 'text-slate-500 dark:text-zinc-400',
      icon: <UserIcon className="h-3 w-3" />
    };
  })();

  const getIcon = () => {
    if (message.type === 'system') return null;
    if (isLocation) return <MapPin className="h-4 w-4 flex-shrink-0" />;
    if (!isMedia) return null;
    const mimetype = message.metadata?.mimetype || '';
    if (mimetype.startsWith('image/')) return <ImageIcon className="h-4 w-4 flex-shrink-0" />;
    if (mimetype.startsWith('video/')) return <Video className="h-4 w-4 flex-shrink-0" />;
    if (mimetype.startsWith('audio/')) return <Mic className="h-4 w-4 flex-shrink-0" />;
    return <File className="h-4 w-4 flex-shrink-0" />;
  };

  const getTextContent = () => {
    let text = '';
    if (message.type === 'system') text = message.content;
    else if (isLocation) {
      const coords = typeof latitude === 'number' && typeof longitude === 'number'
        ? `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`
        : null;
      text = address || locationName || (coords ? `Localização: ${coords}` : 'Localização');
    }
    else if (!isMedia && message.content) text = message.content;
    else if (isMedia && message.content && message.content.length > 0) text = message.content;
    else {
      const mimetype = message.metadata?.mimetype || '';
      if (mimetype.startsWith('image/')) text = 'Foto';
      else if (mimetype.startsWith('video/')) text = 'Vídeo';
      else if (mimetype.startsWith('audio/')) text = 'Mensagem de voz';
      else if (mimetype.includes('pdf')) text = 'Documento PDF';
      else if (message.metadata?.fileName) text = message.metadata.fileName;
      else text = 'Arquivo';
    }

    const charLimit = 35;
    if (text && text.length > charLimit) return text.substring(0, charLimit) + '...';
    return text;
  };

  return (
    <div className="flex items-center gap-1 overflow-hidden text-[13px] leading-[18px] text-slate-500 dark:text-zinc-400">
      <div className="flex-shrink-0 mt-0.5 empty:hidden">
        {message.metadata?.thumbnail && typeof message.metadata.thumbnail === 'string' ? (
          <div className="relative">
            <img
              src={resolveClientMediaUrl(message.metadata.thumbnail, { kind: 'image' })}
              alt="Preview"
              className="h-5 w-5 object-cover rounded-sm"
            />
            {(message.type === 'video' || message.metadata?.mimetype?.startsWith('video/')) && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/20 rounded-sm">
                <Video className="h-3 w-3 text-white/90" />
              </div>
            )}
          </div>
        ) : (
          getIcon()
        )}
      </div>
      {showSender && (
        <span className={cn("inline-flex items-center gap-1 flex-shrink-0 text-[11px] font-semibold", senderMeta.tone)}>
          {senderMeta.icon}
          {senderMeta.label}:
        </span>
      )}
      <p className="truncate">{getTextContent()}</p>
    </div>
  );
};

interface ChatListItemProps {
  chat: Chat;
  isSelected: boolean;
  onSelect: (chat: Chat | null) => void;
  onUpdate: () => void;
  currentUser: User | null;
  showMarketing: boolean;
  isForwarding?: boolean;
  isSelectedForForwarding?: boolean;
  onToggleForwardSelection?: (chatId: string) => void;
  isBulkMode?: boolean;
  isSelectedForBulk?: boolean;
  onToggleBulkSelection?: (chatId: string) => void;
  onAssign?: (chat: Chat) => Promise<void> | void;
  onPrefetch?: (chatId: string) => void;
  priorityNow: number;
}


const getDraftPreviewText = (draft: string): string => {
  if (!draft) return '';

  return draft
    .replace(/<\/(div|p)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

const ChatListItem: React.FC<ChatListItemProps> = ({ chat, isSelected, onSelect, onUpdate, currentUser, showMarketing, isForwarding, isSelectedForForwarding, onToggleForwardSelection, onToggleBulkSelection, isBulkMode, isSelectedForBulk, onAssign, onPrefetch, priorityNow }) => {
  const isMarketingChat = useMemo(() => {
    const hasMarketingMessage = chat.messages?.some((m: any) => isMarketingMessage(m as Message)) ?? false;
    // Hide marketing badge if chat is assigned to an agent OR is in 'atendimentos'/'encerrados'
    const isHandedOff = !!chat.agentId || chat.status === 'atendimentos' || chat.status === 'encerrados';
    return hasMarketingMessage && !isHandedOff;
  }, [chat.messages, chat.agentId, chat.status]);
  const visibleMessages = React.useMemo(() => {
    if (!chat.messages) return [];
    if (showMarketing) return chat.messages;
    return chat.messages.filter(m => !isMarketingMessage(m));
  }, [chat.messages, showMarketing]);
  const removeChat = useInboxStore(state => state.removeChat);
  const draft = useInboxStore(state => state.drafts[chat.id]);
  const draftPreview = useMemo(() => getDraftPreviewText(draft || ''), [draft]);
  const hasDraft = draftPreview.length > 0;
  const lastMessage = visibleMessages[visibleMessages.length - 1] || chat.messages?.[chat.messages.length - 1];
  const [isClosing, setIsClosing] = useState(false);
  const canQuickClose = chat.status !== 'atendimentos' && chat.status !== 'encerrados';
  const canAssign = chat.status === 'gerais';
  const isAssignedToIntelligentAgent = chat.assignedSystemAgent?.type === 'intelligent_attendant';
  const isActuallyAttending = chat.status === 'atendimentos' || Boolean(chat.agentId || (chat as any).agent_id || chat.agent?.id);
  const isActuallyClosed = chat.status === 'encerrados';
  const isActuallyQueue = Boolean(chat.tag?.trim() || (chat as any).team_id || chat.teamName?.trim());
  const statusLabel = isActuallyClosed
    ? 'Fechado'
    : isActuallyAttending
      ? 'Em atendimento'
      : isActuallyQueue
        ? 'Fila'
        : 'Robô';
  const hasTag = Boolean(chat.tag);
  const tagLabel = hasTag ? chat.tag : 'Sem tag';
  // Sem cor utilizavel o chip cai para o estilo neutro do tema. Antes o fundo
  // caia para branco a 10% com texto branco: no tema claro a etiqueta
  // simplesmente sumia.
  const teamBadgeStyle = useMemo(() => badgeColorStyle(chat.teamColor), [chat.teamColor]);
  const tagBadgeStyle = useMemo(
    () => (hasTag ? badgeColorStyle(chat.color) : null),
    [hasTag, chat.color]
  );
  const classificationTags = (chat.tags || []).filter(
    (classificationTag) => !chat.team_id || !classificationTag.team_ids?.includes(chat.team_id)
  );
  const classificationTitle = classificationTags.map((tag) => tag.label).join(', ');
  const unreadCount = chat.unreadCount ?? 0;
  const hasUnread = unreadCount > 0;

  // SLA Calculation
  const isWaiting = chat.status === 'atendimentos' && lastMessage && isIncomingCustomerMessage(lastMessage);
  const waitingMinutes = isWaiting && lastMessage
    ? (priorityNow - new Date(lastMessage.createdAt || lastMessage.timestamp).getTime()) / 60000
    : 0;

  const slaStatus = isWaiting && waitingMinutes > 30
    ? 'danger'
    : isWaiting && waitingMinutes > 15
      ? 'warning'
      : null;
  const waitingMinutesRounded = Math.max(1, Math.floor(waitingMinutes));

  const handleSelect = (e?: React.MouseEvent) => {
    if (isBulkMode && onToggleBulkSelection) {
      e?.preventDefault();
      onToggleBulkSelection(chat.id);
      return;
    }
    if (isForwarding && onToggleForwardSelection) {
      e?.preventDefault();
      onToggleForwardSelection(chat.id);
      return;
    }
    onSelect(chat);
  };

  const handleQuickClose = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isClosing) return;

    // Select null if selected (to clear panel)
    if (isSelected) {
      onSelect(null);
    }

    // Optimistic UI: Remove immediately from store
    setIsClosing(true);
    removeChat(chat.id);
    toast({ title: 'Atendimento encerrado' });

    // Async server call
    const result = await guardedCloseChat(chat.id, null, null, false);

    if (!result.success) {
      // Revert/Fix if failed
      toast({ title: 'Erro ao encerrar', description: result.error, variant: 'destructive' });
      onUpdate(); // Re-sync data to restore chat
    }
  };

  const handleAssign = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onAssign) {
      await onAssign(chat);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect();
    }
  };

  const prefetchTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnter = () => {
    if (!onPrefetch) return;
    if (prefetchTimeoutRef.current) clearTimeout(prefetchTimeoutRef.current);
    prefetchTimeoutRef.current = setTimeout(() => {
      onPrefetch(chat.id);
      prefetchTimeoutRef.current = null;
    }, 200);
  };

  const handleMouseLeave = () => {
    if (prefetchTimeoutRef.current) {
      clearTimeout(prefetchTimeoutRef.current);
      prefetchTimeoutRef.current = null;
    }
  };

  useEffect(() => () => {
    if (prefetchTimeoutRef.current) clearTimeout(prefetchTimeoutRef.current);
  }, []);

  const marked = isForwarding ? isSelectedForForwarding : isBulkMode ? isSelectedForBulk : isSelected;

  return (
    <div
      className="group relative flex cursor-pointer items-start gap-3 rounded-xl px-2.5 py-2.5 transition-colors focus-visible:-outline-offset-2 motion-reduce:transition-none"
      onClick={handleSelect}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="option"
      aria-selected={Boolean(marked)}
      aria-label={`Conversa com ${chat.contact?.name || 'Desconhecido'}; ${statusLabel}`}
    >
      <span aria-hidden="true" className={cn(
        "absolute inset-y-2 left-0 w-[3px] origin-center rounded-r-full transition-[opacity,transform] duration-200 motion-reduce:transition-none",
        marked ? "scale-y-100 opacity-100" : "scale-y-50 opacity-0"
      )} />

      {/* Bulk Mode Checkbox */}
      {isBulkMode && (
        <div className={cn(
          "h-5 w-5 rounded-md border-2 flex items-center justify-center transition-all flex-shrink-0 mt-1",
          isSelectedForBulk ? "bg-primary border-primary" : "border-muted-foreground/30 group-hover:border-muted-foreground/50"
        )}>
          {isSelectedForBulk && <Check className="h-3 w-3 text-primary-foreground" />}
        </div>
      )}

      {/* Forwarding Checkbox */}
      {isForwarding && (
        <div className={cn(
          "h-5 w-5 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 mt-1",
          isSelectedForForwarding ? "bg-primary border-primary" : "border-muted-foreground/30 group-hover:border-muted-foreground/50"
        )}>
          {isSelectedForForwarding && <Check className="h-3 w-3 text-primary-foreground" />}
        </div>
      )}

      <div className="relative flex-shrink-0">
        <Avatar className="h-10 w-10">
          <AvatarImage fallbackOnBlank src={chat.contact?.avatar_url || undefined} alt={chat.contact?.name || 'Contato'} data-ai-hint="person" />
          <AvatarFallback className="bg-muted text-muted-foreground">{(chat.contact?.name || '?').charAt(0)}</AvatarFallback>
        </Avatar>
        {(() => {
          const platform = resolveChatPlatform(chat);

          let icon = <FaWhatsapp size={10} />;
          let bg = 'bg-green-500';
          let label = getChatPlatformLabel(platform);

          if (platform === 'instagram') {
            icon = <FaInstagram size={10} />;
            bg = 'bg-gradient-to-tr from-purple-500 via-pink-500 to-yellow-500';
          } else if (platform === 'messenger') {
            icon = <FaFacebookMessenger size={10} />;
            bg = 'bg-blue-500';
          } else if (platform === 'telegram') {
            icon = <FaTelegram size={10} />;
            bg = 'bg-sky-500';
          } else if (platform === 'webchat') {
            icon = <MessageCircle size={10} />;
            bg = 'bg-blue-600';
          }

          return (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={`absolute -bottom-0.5 -right-0.5 flex h-[17px] w-[17px] items-center justify-center rounded-full border-2 border-white text-white shadow-sm ${bg}`}>
                    {icon}
                  </div>
                </TooltipTrigger>
                <TooltipContent className="bg-popover border-border text-popover-foreground">
                  <p>Canal: {label}</p>
                  {chat.instance_name && <p>Instância: {chat.instance_name}</p>}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        })()}
        {isMarketingChat && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card bg-orange-500 text-white shadow-sm">
                  <Megaphone size={10} />
                </div>
              </TooltipTrigger>
              <TooltipContent className="bg-popover border-border text-popover-foreground">
                <p>Campanha de Marketing</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        {chat.adAttribution && !isMarketingChat && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="absolute -left-1 -top-1 flex h-[17px] w-[17px] items-center justify-center rounded-full border-2 border-card bg-white shadow-sm dark:bg-zinc-900">
                  <Image
                    src="/icons/google-ads.svg"
                    alt=""
                    width={9}
                    height={9}
                    className="h-[9px] w-[9px]"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent className="bg-popover border-border text-popover-foreground">
                <p className="font-medium">Veio de anúncio do Google Ads</p>
                {chat.adAttribution.campaign && <p>Campanha: {chat.adAttribution.campaign}</p>}
                {!chat.adAttribution.campaign && chat.adAttribution.campaignId && (
                  <p>Campanha: {chat.adAttribution.campaignId}</p>
                )}
                <p className="text-muted-foreground">
                  {chat.adAttribution.confidence === 'deterministic'
                    ? 'Confirmado pelo código de rastreio'
                    : 'Inferido pelo clique recente'}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center justify-between gap-2 min-w-0 flex-nowrap">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-nowrap">
              <p className="min-w-0 truncate tracking-tight" title={chat.contact?.name || chat.protocol || 'Sem nome'}>
                {chat.contact?.name || chat.protocol || 'Sem nome'}
              </p>
              {isAssignedToIntelligentAgent && (
                <Badge className="flex-shrink-0 border-violet-100 bg-violet-50 px-1.5 py-0 text-[9px] text-violet-600" title={`Atendido por IA: ${chat.assignedSystemAgent?.name || 'Atendente Inteligente'}`}>
                  <Bot className="mr-1 h-3 w-3" />
                  IA
                </Badge>
              )}
            </div>
          </div>
          <div className="flex flex-shrink-0 flex-nowrap items-center justify-end gap-1.5">
            {(canAssign || canQuickClose) && !isForwarding && !isBulkMode && (
            <div className="absolute right-2 top-2 z-20 flex flex-nowrap items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 pointer-events-none opacity-0 shadow-sm transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 dark:border-white/10 dark:bg-zinc-950">
              {canAssign && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-600 dark:text-zinc-400 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
                        aria-label="Assumir conversa"
                        onClick={handleAssign}
                      >
                        <UserCheck className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Assumir</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            {canQuickClose && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-500/10 dark:hover:text-red-300"
                      onClick={handleQuickClose}
                      disabled={isClosing}
                    >
                      {isClosing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Encerrar sem abrir</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            </div>
            )}
            {slaStatus && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div
                      className={cn(
                        "flex h-5 w-5 items-center justify-center flex-shrink-0",
                        slaStatus === 'danger' ? "text-red-500" : "text-amber-500"
                      )}
                      aria-label={slaStatus === 'danger' ? 'SLA estourado' : 'SLA em alerta'}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{slaStatus === 'danger' ? 'SLA estourado' : 'SLA em alerta'}</p>
                    <p>Aguardando resposta ha {waitingMinutesRounded} min</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            {lastMessage && (
              <p className={cn("shrink-0 whitespace-nowrap text-[11px]", hasUnread ? "font-semibold text-blue-600" : "text-slate-400")}>
                {formatMessageTime(lastMessage.createdAt || lastMessage.timestamp, currentUser?.activeWorkspaceTimezone || 'America/Sao_Paulo')}
              </p>
            )}
          </div>
        </div>

        <div className="order-last flex min-h-[18px] flex-nowrap items-center gap-1.5 overflow-hidden">
          {chat.status === 'atendimentos' && chat.teamName ? (
            <Badge
              style={teamBadgeStyle ?? undefined}
              className={cn(
                "flex max-w-[55%] flex-shrink items-center gap-1 truncate border px-1.5 py-0 text-[9px] font-medium",
                teamBadgeStyle ? "shadow-sm" : NEUTRAL_BADGE_CLASS
              )}
              title={chat.teamName}
            >
              <Users className="h-3 w-3" />
              {chat.teamName}
            </Badge>
          ) : (
            <Badge
              style={tagBadgeStyle ?? undefined}
              className={cn(
                "max-w-[55%] flex-shrink truncate border px-1.5 py-0 text-[9px]",
                tagBadgeStyle ? "shadow-sm" : NEUTRAL_BADGE_CLASS
              )}
              title={hasTag ? chat.tag : 'Sem tag'}
            >
              {tagLabel}
            </Badge>
          )}
          {isMarketingChat && (
            <Badge
              variant="secondary"
              className="flex flex-shrink-0 items-center gap-1 border-orange-100 bg-orange-50 px-1.5 py-0 text-[9px] font-medium text-orange-600"
            >
              <Megaphone className="h-3 w-3" />
              Marketing
            </Badge>
          )}
          {classificationTags.length > 0 && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="flex min-w-0 items-center gap-1"
                    aria-label={`${classificationTags.length} etiquetas: ${classificationTitle}`}
                  >
                    {classificationTags.slice(0, 2).map((tag) => (
                      <span
                        key={tag.id}
                        className="flex h-[18px] max-w-[78px] shrink items-center gap-1 truncate rounded-full border px-1.5 text-[9px] font-medium text-slate-600 dark:text-zinc-300"
                        style={{ borderColor: `${tag.color}30`, backgroundColor: `${tag.color}0d` }}
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
                        <span className="truncate">{tag.label}</span>
                      </span>
                    ))}
                    {classificationTags.length > 2 && (
                      <span className="flex h-[18px] shrink-0 items-center rounded-md bg-slate-100 px-1.5 text-[9px] font-semibold text-slate-500 dark:bg-white/[0.06] dark:text-zinc-400">
                        +{classificationTags.length - 2}
                      </span>
                    )}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{classificationTitle}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {chat.status !== 'encerrados' && !isForwarding && !isBulkMode && (
            <QuickTagPopover chat={chat} onUpdate={onUpdate} />
          )}
        </div>

        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            {hasDraft ? (
              <p className="flex items-center gap-1 truncate text-[12px] font-medium text-amber-600">
                <PencilLine className="h-3 w-3" />
                <span className="font-bold">[Rascunho]:</span> {draftPreview}
              </p>
            ) : (
              lastMessage ? <LastMessagePreview message={lastMessage} currentUser={currentUser} showSender={chat.status === 'atendimentos' && !isIncomingCustomerMessage(lastMessage)} /> : <div className="h-[18px]" />
            )}
          </div>
          {hasUnread && (
            <Badge
              aria-label={unreadCount === 1 ? '1 mensagem não lida' : `${unreadCount} mensagens não lidas`}
              className="h-[18px] min-w-[18px] shrink-0 justify-center rounded-full border-0 px-1 text-[10px]"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
};

type ChatPriorityGroupId = 'risk' | 'waiting' | 'recent';

const CHAT_PRIORITY_GROUPS: Record<ChatPriorityGroupId, { label: string; tone: string }> = {
  risk: { label: 'Em risco', tone: 'text-red-700 dark:text-red-400' },
  waiting: { label: 'Aguardando resposta', tone: 'text-amber-700 dark:text-amber-400' },
  recent: { label: 'Recentes', tone: 'text-slate-600' },
};

const getChatPriorityGroup = (chat: Chat, now = Date.now()): ChatPriorityGroupId => {
  if (chat.status === 'encerrados') return 'recent';

  const messages = chat.messages || [];
  const lastMessage = messages[messages.length - 1];
  const waitingForAgent = Boolean(
    chat.status === 'atendimentos' &&
    lastMessage &&
    isIncomingCustomerMessage(lastMessage)
  );
  const lastMessageTime = lastMessage
    ? new Date(lastMessage.createdAt || lastMessage.timestamp).getTime()
    : 0;
  const waitingMinutes = waitingForAgent && Number.isFinite(lastMessageTime)
    ? (now - lastMessageTime) / 60000
    : 0;

  if (waitingForAgent && waitingMinutes > 15) return 'risk';
  if (waitingForAgent || (chat.unreadCount ?? 0) > 0) return 'waiting';
  return 'recent';
};

const NEUTRAL_BADGE_CLASS = 'border-border/70 bg-muted/40 text-muted-foreground';

const getChatItemKey = (_index: number, chat: Chat) => chat.id;

const MemoizedChatListItem = React.memo(ChatListItem);

interface ChatListProps {
  chats: Chat[];
  selectedChat: Chat | null;
  setSelectedChat: (chat: Chat | null) => void;
  currentUser: User;
  onUpdate: () => void;
  ownershipFilter?: 'mine' | 'everyone';
  onOwnershipFilterChange?: (filter: 'mine' | 'everyone') => void;
  isForwarding?: boolean;
  selectedForwardingChatIds?: Set<string>;
  onToggleForwardSelection?: (chatId: string) => void;
  onSelectAllForwarding?: (chatIds: string[]) => void;
  onConfirmForward?: () => void;
  onCancelForward?: () => void;
  onPrefetch?: (chatId: string) => void;
  className?: string;
  loadMore?: (options?: { statuses?: Chat['status'][], ownership?: 'mine' | 'everyone', filters?: InboxListFilters }) => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  bottomPadding?: number;
}

type ChatListTabId = 'robo' | 'gerais' | 'atendimentos' | 'encerrados';


export default function ChatList({ chats, selectedChat, setSelectedChat, currentUser, onUpdate, ownershipFilter: controlledOwnershipFilter, onOwnershipFilterChange, isForwarding, selectedForwardingChatIds, onToggleForwardSelection, onSelectAllForwarding, onConfirmForward, onCancelForward, onPrefetch, className, loadMore, hasMore, isLoadingMore, bottomPadding }: ChatListProps) {
  const { onlineAgents, isOffline } = usePresence();
  const [selectedAgent, setSelectedAgent] = useState<OnlineAgent['user'] | null>(null);
  const [moreAgentsOpen, setMoreAgentsOpen] = useState(false);
  const visibleOnlineAgents = useMemo(
    () => onlineAgents.slice(0, MAX_VISIBLE_ONLINE_AGENTS),
    [onlineAgents]
  );
  const hiddenOnlineAgents = useMemo(
    () => onlineAgents.slice(MAX_VISIBLE_ONLINE_AGENTS),
    [onlineAgents]
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  const [isSearchDialogOpen, setIsSearchDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ChatListTabId>('gerais');
  const [priorityNow, setPriorityNow] = useState(() => Date.now());
  const [uncontrolledOwnershipFilter, setUncontrolledOwnershipFilter] = useState<'mine' | 'everyone'>('mine');
  const ownershipFilter = controlledOwnershipFilter ?? uncontrolledOwnershipFilter;
  const updateOwnershipFilter = useCallback((next: 'mine' | 'everyone') => {
    if (controlledOwnershipFilter === undefined) {
      setUncontrolledOwnershipFilter(next);
    }
    onOwnershipFilterChange?.(next);
  }, [controlledOwnershipFilter, onOwnershipFilterChange]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [showUnassignedOnly, setShowUnassignedOnly] = useState(false);
  const [showMarketing, setShowMarketing] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);

  const selectInboxTab = useCallback((tab: ChatListTabId) => {
    setActiveTab(tab);
    // A aba já define o status principal. Não deixe um filtro global
    // contraditório tornar a aba recém-selecionada vazia.
    setStatusFilter((current) => resolveInboxStatusFilterForTab(tab, current));
  }, []);

  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoadingTeams, setIsLoadingTeams] = useState(false);
  const [teamFilter, setTeamFilter] = useState<string[]>([]);
  const [isTeamFilterOpen, setIsTeamFilterOpen] = useState(false);
  const [teamSearchTerm, setTeamSearchTerm] = useState('');
  const [workspaceUsers, setWorkspaceUsers] = useState<User[]>([]);
  const [isLoadingWorkspaceUsers, setIsLoadingWorkspaceUsers] = useState(false);
  const [responsibleFilter, setResponsibleFilter] = useState<string | null>(null);
  const [isResponsibleFilterOpen, setIsResponsibleFilterOpen] = useState(false);
  const [responsibleSearchTerm, setResponsibleSearchTerm] = useState('');

  const hasMoreChats = useInboxStore((state) => state.hasMoreChats);
  const inboxCounts = useInboxStore((state) => state.inboxCounts);
  const chatPagination = useInboxStore((state) => state.chatPagination);
  const replaceChatsForStatus = useInboxStore((state) => state.replaceChatsForStatus);
  const replaceChatsForQueueScope = useInboxStore((state) => state.replaceChatsForQueueScope);
  const setInboxCounts = useInboxStore((state) => state.setInboxCounts);
  const setChatPagination = useInboxStore((state) => state.setChatPagination);

  const filterRequestSeqRef = React.useRef(0);

  const [isBulkMode, setIsBulkMode] = useState(false);
  const [bulkAction, setBulkAction] = useState<'close' | 'agent' | 'transfer' | null>(null);
  const [selectedBulkChats, setSelectedBulkChats] = useState<Set<string>>(new Set());
  const [bulkTransferOpen, setBulkTransferOpen] = useState(false);
  const [bulkTransferType, setBulkTransferType] = useState<'agent' | 'team'>('agent');
  const [bulkTransferTarget, setBulkTransferTarget] = useState('');
  const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
  const [bulkMessage, setBulkMessage] = useState('');
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const [autopilotAgents, setAutopilotAgents] = useState<AutopilotConfig[]>([]);
  const [selectedBulkAgentId, setSelectedBulkAgentId] = useState<string>('');
  const [isAgentBulkConfigOpen, setIsAgentBulkConfigOpen] = useState(false);
  const [bulkAgentStatus, setBulkAgentStatus] = useState(true);
  const [bulkAgentMode, setBulkAgentMode] = useState<'suggest' | 'auto'>('suggest');

  useEffect(() => {
    const refreshPriorityClock = () => setPriorityNow(Date.now());
    const intervalId = window.setInterval(refreshPriorityClock, PRIORITY_REEVALUATION_INTERVAL_MS);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshPriorityClock();
    };

    window.addEventListener('focus', refreshPriorityClock);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshPriorityClock);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleSubmitSearch = useCallback(() => {
    const query = searchTerm.trim();
    if (!query) return;

    setSubmittedSearchQuery(query);
    setIsSearchDialogOpen(true);
    setSearchTerm('');
  }, [searchTerm]);

  // Assign Confirmation State
  const [chatToAssign, setChatToAssign] = useState<Chat | null>(null);

  const toggleBulkMode = (action: 'close' | 'agent' | 'transfer' = 'close') => {
    if (isBulkMode && bulkAction === action) {
      setIsBulkMode(false);
      setBulkAction(null);
      setSelectedBulkChats(new Set());
    } else if (action === 'agent') {
      setIsAgentBulkConfigOpen(true);
    } else {
      setIsBulkMode(true);
      setBulkAction(action);
      setSelectedBulkChats(new Set());
    }
  };

  const handleToggleBulkSelection = useCallback((chatId: string) => {
    setSelectedBulkChats((current) => {
      const next = new Set(current);
      if (next.has(chatId)) next.delete(chatId);
      else next.add(chatId);
      return next;
    });
  }, []);

  const handleSelectAllBulk = () => {
    if (filteredChats.length === 0) return;
    const allIds = filteredChats.map(c => c.id);
    const allSelected = allIds.every(id => selectedBulkChats.has(id));

    if (allSelected) {
      setSelectedBulkChats(new Set());
    } else {
      setSelectedBulkChats(new Set(allIds));
    }
  };

  const toggleTeamSelection = useCallback((teamId: string) => {
    if (ownershipFilter !== 'everyone') {
      updateOwnershipFilter('everyone');
    }
    setTeamFilter((prev) => {
      return prev.includes(teamId)
        ? prev.filter((id) => id !== teamId)
        : [...prev, teamId];
    });
  }, [ownershipFilter, updateOwnershipFilter]);

  const selectResponsible = useCallback((userId: string | null) => {
    setResponsibleFilter(userId);
    if (userId) {
      setShowUnassignedOnly(false);
      if (ownershipFilter !== 'everyone') updateOwnershipFilter('everyone');
    }
    setIsResponsibleFilterOpen(false);
    setResponsibleSearchTerm('');
  }, [ownershipFilter, updateOwnershipFilter]);

  const clearAdvancedFilters = useCallback(() => {
    setTeamFilter([]);
    setResponsibleFilter(null);
    setStatusFilter('all');
    setShowUnassignedOnly(false);
    setShowMarketing(false);
  }, []);

  const handleBulkSubmit = async () => {
    if (selectedBulkChats.size === 0) return;
    setIsBulkSubmitting(true);

    const chatIds = Array.from(selectedBulkChats);
    let successCount = 0;

    for (const chatId of chatIds) {
      try {
        const result = await closeMultipleChatsAction([chatId], bulkMessage);
        if (result.success) {
          successCount++;
        }
      } catch (err) {
        console.error(`Falha ao encerrar chat ${chatId}`, err);
      }
    }

    if (successCount > 0) {
      toast({ title: `Concluído`, description: `${successCount} atendimentos foram encerrados.` });
      setIsBulkDialogOpen(false);
      setBulkMessage('');
      setSelectedBulkChats(new Set());
      setIsBulkMode(false);
      onUpdate();
    } else {
      toast({ title: 'Erro', description: 'Não foi possível encerrar os atendimentos selecionados.', variant: 'destructive' });
    }

    setIsBulkSubmitting(false);
  };

  const bulkTransferIntentRef = useRef<{signature:string; payload:Parameters<typeof transferChatsBulkAction>[0]} | null>(null);
  const handleBulkTransfer = async () => {
    if (!currentUser.activeWorkspaceId || !bulkTransferTarget || selectedBulkChats.size === 0 || (bulkTransferType === 'agent' && isOffline)) return;
    if (selectedBulkChats.size > 100) { toast({ title: 'Selecione até 100 conversas por vez', variant: 'destructive' }); return; }
    setIsBulkSubmitting(true);
    try {
      const signature=JSON.stringify([currentUser.activeWorkspaceId,[...selectedBulkChats].sort(),bulkTransferType,bulkTransferTarget]);
      if (bulkTransferIntentRef.current?.signature!==signature) bulkTransferIntentRef.current={signature,payload:{
        workspaceId:currentUser.activeWorkspaceId,chatIds:[...selectedBulkChats],destination:{type:bulkTransferType,id:bulkTransferTarget},
        operationId:crypto.randomUUID(),expectedStates:Object.fromEntries([...selectedBulkChats].map(id=>{
          const selected=chats.find(chat=>chat.id===id);
          return [id,{agentId:selected?.agentId ?? selected?.agent?.id ?? null,teamId:selected?.team_id ?? null,systemAgentId:selected?.assigned_system_agent_id ?? null}];
        })),
      }};
      const result = await transferChatsBulkAction(bulkTransferIntentRef.current.payload);
      if (!result.success) { toast({ title: 'Não foi possível transferir', description: result.error, variant: 'destructive' }); return; }
      setSelectedBulkChats(new Set(result.failed.map(item => item.id)));
      setBulkTransferOpen(false);
      if (!result.failed.length) { setIsBulkMode(false); setBulkAction(null); }
      toast({ title: `${result.transferred.length} conversa(s) transferida(s)`, description: result.failed.length ? `${result.failed.length} não transferida(s): ${result.failed[0].error}` : 'As conversas foram encaminhadas ao destino escolhido.', variant: result.failed.length ? 'destructive' : 'default' });
      onUpdate();
    } catch { toast({ title: 'Não foi possível confirmar o lote', description: 'Atualize a lista antes de tentar novamente.', variant: 'destructive' }); }
    finally { setIsBulkSubmitting(false); }
  };

  const handleBulkAgentToggle = async () => {
    if (selectedBulkChats.size === 0) return;
    if (bulkAgentStatus && !selectedBulkAgentId) {
      toast({ title: 'Selecione um Agente', description: 'Você precisa escolher um agente para ativar.', variant: 'destructive' });
      return;
    }

    setIsBulkSubmitting(true);
    const chatIds = Array.from(selectedBulkChats);

    try {
      const result = await toggleMultipleChatsAutopilotAction(
        chatIds, 
        bulkAgentStatus, 
        selectedBulkAgentId || null,
        bulkAgentStatus ? bulkAgentMode : 'off'
      );
      if (result.success) {
        toast({ 
          title: bulkAgentStatus ? 'Agentes Ativados' : 'Agentes Desativados', 
          description: `${chatIds.length} conversas foram atualizadas.` 
        });
        setSelectedBulkChats(new Set());
        setIsBulkMode(false);
        setBulkAction(null);
        onUpdate();
      } else {
        toast({ title: 'Erro', description: result.error || 'Falha ao atualizar agentes.', variant: 'destructive' });
      }
    } catch (err) {
      console.error('Erro bulk agent:', err);
      toast({ title: 'Erro crítico', description: 'Ocorreu um erro ao processar a ação em massa.', variant: 'destructive' });
    } finally {
      setIsBulkSubmitting(false);
    }
  };

  const handleAssignChat = useCallback((chat: Chat) => {
    setChatToAssign(chat);
  }, []);

  const confirmAssignChat = async () => {
    if (!chatToAssign) return;
    const result = await guardedAssignChat(chatToAssign.id);

    if (result.success) {
      toast({ title: 'Assumiu atendimento', description: `${chatToAssign.contact?.name || chatToAssign.protocol || 'O contato'} agora está com você.` });
      if ((result as any).chat) {
        useInboxStore.getState().upsertChats([(result as any).chat]);
      }
      onUpdate();
    } else {
      toast({ title: 'Não foi possível assumir', description: result.error || 'Erro desconhecido', variant: 'destructive' });
    }
    setChatToAssign(null);
  };

  useEffect(() => {
    if (currentUser.activeWorkspaceId) {
      setIsLoadingTeams(true);
      getTeams(currentUser.activeWorkspaceId)
        .then((res) => {
          if (res.teams) {
            setTeams(res.teams);
          }
        })
        .finally(() => setIsLoadingTeams(false));

      setIsLoadingWorkspaceUsers(true);
      getWorkspaceUsers(currentUser.activeWorkspaceId)
        .then((res) => {
          if (res.users) setWorkspaceUsers(res.users);
        })
        .finally(() => setIsLoadingWorkspaceUsers(false));

      // Fetch autopilot agents
      import('@/actions/autopilot').then(({ getAutopilotConfig }) => {
        getAutopilotConfig(currentUser.activeWorkspaceId!)
          .then((res: any) => {
            if (res.agents) {
              setAutopilotAgents(res.agents);
              const primary = res.agents.find((a: any) => a.is_primary) || res.agents[0];
              if (primary) setSelectedBulkAgentId(primary.id);
            }
          });
      });
    }
  }, [currentUser.activeWorkspaceId]);

  const activeStatus: Chat['status'] = activeTab === 'encerrados'
    ? 'encerrados'
    : activeTab === 'atendimentos'
      ? 'atendimentos'
      : 'gerais';
  const serverFilters = useMemo<InboxListFilters>(() => scopeInboxListFilters(activeTab, {
    teamIds: teamFilter,
    responsibleId: responsibleFilter,
    onlyUnread,
    unassignedOnly: showUnassignedOnly,
    includeMarketing: showMarketing,
  }), [activeTab, onlyUnread, responsibleFilter, showMarketing, showUnassignedOnly, teamFilter]);

  useEffect(() => {
    const fetchFilteredChats = async () => {
      if (!currentUser.activeWorkspaceId) return;
      const requestSeq = ++filterRequestSeqRef.current;
      setIsFiltering(true);
      try {
        const data = await getInboxChatsSnapshotAction({
          workspaceId: currentUser.activeWorkspaceId,
          status: activeStatus,
          ownership: ownershipFilter,
          filters: serverFilters,
        });

        if (requestSeq !== filterRequestSeqRef.current) {
          return;
        }

        if (!data.success) {
          toast({ title: 'Erro ao filtrar', description: data.error, variant: 'destructive' });
        } else {
          if (activeStatus === 'gerais' && serverFilters.queueScope) {
            replaceChatsForQueueScope(serverFilters.queueScope, data.chats);
          } else {
            replaceChatsForStatus(activeStatus, data.chats);
          }
          if (data.counts) setInboxCounts(data.counts);
          if (data.pagination) setChatPagination(activeTab, data.pagination);
        }
      } catch (err) {
        if (requestSeq !== filterRequestSeqRef.current) {
          return;
        }
        console.error(err);
        toast({ title: 'Erro ao filtrar', description: 'Falha ao buscar conversas.', variant: 'destructive' });
      } finally {
        if (requestSeq === filterRequestSeqRef.current) {
          setIsFiltering(false);
        }
      }
    };

    fetchFilteredChats();
  }, [
    activeStatus,
    activeTab,
    currentUser.activeWorkspaceId,
    ownershipFilter,
    replaceChatsForQueueScope,
    replaceChatsForStatus,
    serverFilters,
    setChatPagination,
    setInboxCounts,
  ]);

  const sortedChats = useMemo(() => {
    const sorted = [...chats].sort((a, b) => {
      const msgsA = a.messages || [];
      const msgsB = b.messages || [];
      const timeA = msgsA.length > 0 ? new Date(msgsA[msgsA.length - 1].createdAt).getTime() : (a.updatedAt ? new Date(a.updatedAt).getTime() : 0);
      const timeB = msgsB.length > 0 ? new Date(msgsB[msgsB.length - 1].createdAt).getTime() : (b.updatedAt ? new Date(b.updatedAt).getTime() : 0);
      return timeB - timeA;
    });

    const encerrados = sorted.filter((c) => c.status === 'encerrados');
    const atendimentos = sorted.filter((c) => c.status === 'atendimentos' || (c.status !== 'encerrados' && Boolean(c.agentId || (c as any).agent_id || c.agent?.id)));
    const queueChats = sorted.filter((c) => c.status === 'gerais' && !atendimentos.includes(c) && !encerrados.includes(c));
    const robo = queueChats.filter((c) => isChatInInboxQueueScope(c, 'robo'));
    const fila = queueChats.filter((c) => isChatInInboxQueueScope(c, 'fila'));

    return { robo, fila, atendimentos, encerrados };
  }, [chats]);

  const tabs = useMemo(() => [
    { id: 'robo', label: 'Robô', shortLabel: 'Robô', icon: Bot, data: sortedChats.robo },
    { id: 'gerais', label: 'Fila', shortLabel: 'Fila', icon: ListTodo, data: sortedChats.fila },
    { id: 'atendimentos', label: 'Atendendo', shortLabel: 'Atend.', icon: MessageSquare, data: sortedChats.atendimentos },
    { id: 'encerrados', label: 'Encerrados', shortLabel: 'Encerr.', icon: CheckCircle2, data: sortedChats.encerrados }
  ] as const, [sortedChats]);

  const filteredChatsByTab = useMemo(() => {
    const query = debouncedSearchTerm.trim().toLocaleLowerCase('pt-BR');

    const matchesControls = (chat: Chat) => {
      if (!matchesInboxMarketingFilter(chat, showMarketing)) return false;
      const messages = chat.messages || [];
      let matchesMessageContent = false;

      for (const message of messages) {
        if (!showMarketing && isMarketingMessage(message)) continue;
        if (query && !matchesMessageContent && (message.content || '').toLocaleLowerCase('pt-BR').includes(query)) {
          matchesMessageContent = true;
        }
      }

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'open' ? chat.status !== 'encerrados' : chat.status === 'encerrados');

      const chatAgentId = chat.agent?.id || chat.agentId;
      const chatSystemAgentId = chat.assigned_system_agent_id || chat.assignedSystemAgent?.id;
      const matchesTeam = matchesChatTeamFilter(chat, teams, teamFilter);

      const matchesOwner = responsibleFilter && isOwnershipScopedChat(chat)
        ? chatAgentId === responsibleFilter
        : isChatVisibleForOwnership(chat, ownershipFilter, currentUser.id);

      const matchesUnread = !onlyUnread || (chat.unreadCount ?? 0) > 0;
      const matchesUnassigned = !showUnassignedOnly || (!chatAgentId && !chatSystemAgentId);
      const matchesAssignmentFilters = !isOwnershipScopedChat(chat)
        || (matchesStatus && matchesOwner && matchesTeam && matchesUnread && matchesUnassigned);
      let matchesSearch = true;

      if (query) {
        const protocol = chat.protocol || buildChatProtocol(chat.id);
        matchesSearch =
          (chat.contact?.name || '').toLocaleLowerCase('pt-BR').includes(query) ||
          (chat.contact?.phone || '').includes(query) ||
          (chat.contact?.phone_number_jid || '').includes(query) ||
          (protocol || '').toLocaleLowerCase('pt-BR').includes(query) ||
          (chat.id || '').toLocaleLowerCase('pt-BR').includes(query) ||
          matchesMessageContent;
      }

      return matchesAssignmentFilters && matchesSearch;
    };

    return {
      robo: sortedChats.robo.filter(matchesControls),
      gerais: sortedChats.fila.filter(matchesControls),
      atendimentos: sortedChats.atendimentos.filter(matchesControls),
      encerrados: sortedChats.encerrados.filter(matchesControls),
    } satisfies Record<ChatListTabId, Chat[]>;
  }, [
    currentUser.id,
    debouncedSearchTerm,
    onlyUnread,
    ownershipFilter,
    responsibleFilter,
    showMarketing,
    showUnassignedOnly,
    sortedChats,
    statusFilter,
    teamFilter,
    teams,
  ]);

  const filteredChats = filteredChatsByTab[activeTab];
  const isOwnershipFilterVisible = isInboxAssignmentFilterTab(activeTab);
  const loadedTabCounts = useMemo(() => ({
    robo: filteredChatsByTab.robo.length,
    gerais: filteredChatsByTab.gerais.length,
    atendimentos: filteredChatsByTab.atendimentos.length,
    encerrados: filteredChatsByTab.encerrados.length,
  }), [filteredChatsByTab]);

  const hasClientOnlyCountFilters = Boolean(debouncedSearchTerm.trim());
  const tabCounts = useMemo(() => {
    if (!inboxCounts || hasClientOnlyCountFilters) return loadedTabCounts;

    const counts = {
      robo: inboxCounts.robo,
      gerais: inboxCounts.gerais,
      atendimentos: inboxCounts.atendimentos,
      encerrados: inboxCounts.encerrados,
    };

    if (statusFilter === 'open') counts.encerrados = 0;
    if (statusFilter === 'closed') {
      counts.robo = 0;
      counts.gerais = 0;
      counts.atendimentos = 0;
    }

    return counts;
  }, [
    hasClientOnlyCountFilters,
    inboxCounts,
    loadedTabCounts,
    statusFilter,
  ]);

  const { groupedChats, priorityGroupCounts } = useMemo(() => {
    const buckets: Record<ChatPriorityGroupId, Chat[]> = {
      risk: [],
      waiting: [],
      recent: [],
    };

    filteredChats.forEach((chat) => {
      buckets[getChatPriorityGroup(chat, priorityNow)].push(chat);
    });

    return {
      groupedChats: [...buckets.risk, ...buckets.waiting, ...buckets.recent],
      priorityGroupCounts: {
        risk: buckets.risk.length,
        waiting: buckets.waiting.length,
        recent: buckets.recent.length,
      },
    };
  }, [filteredChats, priorityNow]);

  const chatListContentVersion = `${activeTab}:${groupedChats.length}:${groupedChats[0]?.id || 'empty'}:${groupedChats[groupedChats.length - 1]?.id || 'empty'}`;
  const { scrollerRef: premiumWheelScrollerRef } = usePremiumWheelScroller(
    Boolean(isLoadingMore),
    chatListContentVersion
  );

  const areAllForwardingChatsSelected = useMemo(
    () => (
      filteredChats.length > 0 &&
      filteredChats.every((chat) => selectedForwardingChatIds?.has(chat.id))
    ),
    [filteredChats, selectedForwardingChatIds]
  );

  const handleSelectAllForwarding = useCallback(() => {
    onSelectAllForwarding?.(filteredChats.map((chat) => chat.id));
  }, [filteredChats, onSelectAllForwarding]);

  const filteredTeamsBySearch = useMemo(() => {
    const query = teamSearchTerm.trim().toLowerCase();
    if (!query) return teams;
    return teams.filter((team) => team.name.toLowerCase().includes(query));
  }, [teams, teamSearchTerm]);

  const filteredWorkspaceUsers = useMemo(() => {
    const query = responsibleSearchTerm.trim().toLocaleLowerCase('pt-BR');
    if (!query) return workspaceUsers;
    return workspaceUsers.filter((user) =>
      `${user.name || ''} ${user.email || ''}`.toLocaleLowerCase('pt-BR').includes(query)
    );
  }, [responsibleSearchTerm, workspaceUsers]);

  const selectedResponsible = useMemo(
    () => workspaceUsers.find((user) => user.id === responsibleFilter) || null,
    [responsibleFilter, workspaceUsers]
  );

  const selectedTeams = useMemo(
    () => teams.filter((team) => teamFilter.includes(team.id)),
    [teamFilter, teams]
  );

  const advancedFilterCount = isOwnershipFilterVisible
    ? teamFilter.length
      + (responsibleFilter ? 1 : 0)
      + (statusFilter !== 'all' ? 1 : 0)
      + (showUnassignedOnly ? 1 : 0)
      + (showMarketing ? 1 : 0)
    : (showMarketing ? 1 : 0);

  const paginationCounts = inboxCounts ?? loadedTabCounts;
  const paginationScope = getInboxPaginationScope(activeTab, paginationCounts);
  const loadedInPaginationScope = loadedTabCounts[activeTab];
  const canLoadMore = Boolean(loadMore) && !isLoadingMore && !isFiltering && (
    inboxCounts
      ? hasMoreChatsInScope({
        loaded: loadedInPaginationScope,
        total: paginationScope.total,
        paginationHasMore: chatPagination[paginationScope.tab].hasMore,
      })
      : (hasMore ?? hasMoreChats)
  );
  const handleEndReached = useCallback(() => {
    if (!canLoadMore) return;
    loadMore?.({
      statuses: [paginationScope.status],
      ownership: ownershipFilter,
      filters: serverFilters,
    });
  }, [canLoadMore, loadMore, ownershipFilter, paginationScope.status, serverFilters]);

  const virtuosoComponents = useMemo(() => ({
    Header: () => <div className="h-1" />,
    Footer: () => <div style={{ height: (bottomPadding || 0) + 8 }} />,
  }), [bottomPadding]);

  const renderChatItem = useCallback((index: number, chat: Chat) => {
    const groupId: ChatPriorityGroupId = index < priorityGroupCounts.risk
      ? 'risk'
      : index < priorityGroupCounts.risk + priorityGroupCounts.waiting
        ? 'waiting'
        : 'recent';
    const group = CHAT_PRIORITY_GROUPS[groupId];
    const showGroupHeader = index === 0
      || index === priorityGroupCounts.risk
      || index === priorityGroupCounts.risk + priorityGroupCounts.waiting;

    return (
      <div className="px-2 pb-0.5">
        {showGroupHeader && (
          <div className="flex items-center gap-2 px-2.5 pb-1.5 pt-3">
            <p className={cn("flex items-center gap-2 text-[10px] font-bold uppercase", group.tone)}>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
              {group.label}
            </p>
            <span className="text-[10.5px] font-medium tabular-nums text-slate-500">
              {priorityGroupCounts[groupId]}
            </span>
          </div>
        )}
        <MemoizedChatListItem
          chat={chat}
          isSelected={selectedChat?.id === chat.id}
          onSelect={setSelectedChat}
          onUpdate={onUpdate}
          currentUser={currentUser}
          showMarketing={showMarketing}
          isForwarding={isForwarding}
          isSelectedForForwarding={selectedForwardingChatIds?.has(chat.id)}
          onToggleForwardSelection={onToggleForwardSelection}
          isBulkMode={isBulkMode}
          isSelectedForBulk={selectedBulkChats.has(chat.id)}
          onToggleBulkSelection={handleToggleBulkSelection}
          onAssign={chat.status === 'gerais' ? handleAssignChat : undefined}
          onPrefetch={onPrefetch}
          priorityNow={priorityNow}
        />
      </div>
    );
  }, [
    currentUser,
    handleAssignChat,
    handleToggleBulkSelection,
    isBulkMode,
    isForwarding,
    onPrefetch,
    onToggleForwardSelection,
    onUpdate,
    priorityGroupCounts,
    priorityNow,
    selectedBulkChats,
    selectedChat?.id,
    selectedForwardingChatIds,
    setSelectedChat,
    showMarketing,
  ]);

  return (
    <div
      data-forwarding={isForwarding || undefined}
      className={cn(
        "inbox-chat-list flex h-full w-full shrink-0 flex-col border-r border-slate-200/80 bg-white transition-none dark:border-white/[0.07] dark:bg-[#0a0a0d]",
        "md:w-[clamp(320px,27vw,420px)] md:min-w-[320px] md:max-w-[420px]",
        className
      )}
    >
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      <div data-inbox-list-header className="relative shrink-0 border-b">
        <div className="flex items-center justify-between gap-2 px-3.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 className="shrink-0 text-slate-900 dark:text-white">Conversas</h2>
            {currentUser.activeWorkspaceId && (
              <InboxTriageDialog key={currentUser.activeWorkspaceId} workspaceId={currentUser.activeWorkspaceId} />
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {activeTab === 'atendimentos' && !isForwarding && (
              <div className="flex items-center gap-0.5 rounded-lg p-0.5">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant={isBulkMode && bulkAction === 'close' ? "secondary" : "ghost"}
                        size="icon"
                        aria-label={isBulkMode && bulkAction === 'close' ? 'Sair da seleção' : 'Encerrar em massa'}
                        className={cn(
                          "h-7 w-7 text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-90 motion-reduce:transform-none motion-reduce:transition-none",
                          isBulkMode && bulkAction === 'close' && "bg-red-500/20 text-red-600 hover:bg-red-500/30 hover:text-red-700"
                        )}
                        onClick={() => toggleBulkMode('close')}
                      >
                        <CheckCheck className="h-[15px] w-[15px]" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {isBulkMode && bulkAction === 'close' ? "Sair da seleção" : "Encerrar em massa"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant={isBulkMode && bulkAction === 'transfer' ? 'secondary' : 'ghost'} size="icon" aria-label={isBulkMode && bulkAction === 'transfer' ? 'Sair da seleção de transferência' : 'Transferir em lote'} className={cn('h-7 w-7 text-muted-foreground hover:bg-muted hover:text-foreground', isBulkMode && bulkAction === 'transfer' && 'bg-emerald-500/15 text-emerald-700')} onClick={() => toggleBulkMode('transfer')}><ArrowRightLeft className="h-[15px] w-[15px]" /></Button>
                    </TooltipTrigger>
                    <TooltipContent>Transferir em lote</TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant={isBulkMode && bulkAction === 'agent' ? "secondary" : "ghost"}
                        size="icon"
                        aria-label={isBulkMode && bulkAction === 'agent' ? 'Sair da seleção' : 'Ativar agente em massa'}
                        className={cn(
                          "h-7 w-7 text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-90 motion-reduce:transform-none motion-reduce:transition-none",
                          isBulkMode && bulkAction === 'agent' && "bg-blue-500/20 text-blue-600 hover:bg-blue-500/30 hover:text-blue-700"
                        )}
                        onClick={() => toggleBulkMode('agent')}
                      >
                        <Bot className="h-[15px] w-[15px]" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {isBulkMode && bulkAction === 'agent' ? "Sair da seleção" : "Ativar Agente em massa"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}

            {currentUser.activeWorkspaceId && (
              <NewConversationDialog
                workspaceId={currentUser.activeWorkspaceId}
                onActionSuccess={onUpdate}
                trigger={
                  <Button size="sm" aria-label="Nova conversa" className="gap-1.5 rounded-full border-0 text-[13px]">
                    <SquarePen className="h-3.5 w-3.5" />
                    Nova
                  </Button>
                }
              />
            )}
          </div>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-2 px-3.5 pb-2">
          {isOffline ? (
            <span className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
              <Loader2 className="h-3 w-3 animate-spin" /> Reconectando
            </span>
          ) : (
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex shrink-0 items-center -space-x-1.5">
                <TooltipProvider delayDuration={250}>
                  {visibleOnlineAgents.map((agent) => (
                    <Tooltip key={agent.user.id}>
                      <TooltipTrigger asChild>
                        <button type="button" disabled={isOffline} aria-label={`Ver perfil de ${agent.user.name}`} onClick={() => setSelectedAgent(agent.user)} className="group relative shrink-0 hover:z-10 focus-visible:z-10 rounded-full outline-none transition-transform duration-200 hover:-translate-y-0.5 hover:scale-110 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 active:scale-95 motion-reduce:transform-none motion-reduce:transition-none">
                          <Avatar className="h-7 w-7 border-2 border-white shadow-[0_2px_8px_rgba(0,0,0,.12)] ring-1 ring-zinc-200 dark:border-[#050507] dark:ring-white/20"><AvatarImage fallbackOnBlank src={agent.user.avatar || agent.user.avatar_url} alt="" className="object-cover" /><AvatarFallback className="bg-zinc-700 text-[10px] font-bold text-white">{agent.user.name.charAt(0).toUpperCase()}</AvatarFallback></Avatar>
                          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#050507]" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom"><p className="font-medium">{agent.user.name}</p><p className="text-xs opacity-70">{agent.user.team || agent.user.role?.name || 'Pessoa da equipe'} · Online</p></TooltipContent>
                    </Tooltip>
                  ))}
                </TooltipProvider>
                {hiddenOnlineAgents.length > 0 && (
                  <Popover open={moreAgentsOpen} onOpenChange={setMoreAgentsOpen}>
                    <PopoverTrigger asChild><button type="button" disabled={isOffline} aria-label={`Mostrar mais ${hiddenOnlineAgents.length} pessoas online`} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-[10px] font-bold text-zinc-500 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300">+{hiddenOnlineAgents.length}</button></PopoverTrigger>
                    <PopoverContent align="start" className="w-64 rounded-2xl border-zinc-200 bg-white p-3 shadow-xl dark:border-white/10 dark:bg-[#171719]">
                      <p className="px-1 text-[10px] font-bold uppercase tracking-[.15em] text-zinc-400">Mais pessoas online</p>
                      <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">{hiddenOnlineAgents.map((agent) => <button key={agent.user.id} type="button" onClick={() => { setMoreAgentsOpen(false); setSelectedAgent(agent.user); }} className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:hover:bg-white/5"><Avatar className="h-8 w-8 shrink-0"><AvatarImage fallbackOnBlank src={agent.user.avatar || agent.user.avatar_url} alt="" /><AvatarFallback className="bg-zinc-700 text-xs text-white">{agent.user.name.charAt(0).toUpperCase()}</AvatarFallback></Avatar><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{agent.user.name}</span><span className="block truncate text-[11px] text-zinc-400">{agent.user.team || agent.user.role?.name || 'Pessoa da equipe'}</span></span><span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" /></button>)}</div>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
              <span className="truncate text-[11px] text-slate-500">
                {onlineAgents.length > 0 ? `${onlineAgents.length} online` : 'Ninguém online'}
              </span>
            </div>
          )}
          <InboxThemePicker />
        </div>
        <div className="px-3 pb-2.5">
          <InboxSearchInput
            aria-label="Pesquisar conversas"
            placeholder="Pesquisar por nome, telefone ou mensagem..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onEnter={handleSubmitSearch}
            renderFilterTrigger={(filterTriggerClassName) => (
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label={advancedFilterCount > 0 ? `Filtros, ${advancedFilterCount} ativos` : 'Filtros'}
                    className={cn(
                      filterTriggerClassName,
                      "relative",
                      advancedFilterCount > 0 && "bg-blue-600 text-white ring-4 ring-blue-500/10 hover:bg-blue-700 hover:text-white dark:bg-blue-500"
                    )}
                  >
                    <Filter className="h-4 w-4" />
                    {advancedFilterCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-slate-950 px-0.5 text-[8px] font-bold leading-none text-white dark:border-[#050507] dark:bg-white dark:text-slate-950">
                        {advancedFilterCount}
                      </span>
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  sideOffset={10}
                  collisionPadding={12}
                  className="inbox-smart-filter max-h-[720px] space-y-5 overflow-x-hidden overflow-y-auto rounded-2xl border-slate-200/80 bg-white/95 p-5 text-slate-950 shadow-[0_24px_80px_-28px_rgba(15,23,42,0.45)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0b0b0f]/95 dark:text-white"
                  style={{
                    width: 'min(380px, calc(100vw - 24px))',
                    maxHeight: 'min(720px, calc(var(--radix-popover-content-available-height) - 4px))',
                  }}
                  onInteractOutside={(event) => {
                    const target = event.target as HTMLElement | null;
                    if (target?.closest('[data-filter-subpopover="true"]')) {
                      event.preventDefault();
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-white/10">
                    <div className="flex gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20">
                        <SlidersHorizontal className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold tracking-tight">Visão inteligente</p>
                        <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-zinc-400">{isOwnershipFilterVisible ? 'Personalize as conversas exibidas.' : 'Escolha se deseja incluir campanhas na lista.'}</p>
                      </div>
                    </div>
                    {advancedFilterCount > 0 && (
                      <Button variant="ghost" size="sm" onClick={clearAdvancedFilters} className="h-8 rounded-lg px-2 text-[10px] font-semibold text-slate-500 dark:text-zinc-400">
                        <RotateCcw className="mr-1 h-3 w-3" />
                        Limpar
                      </Button>
                    )}
                  </div>

                  {isOwnershipFilterVisible && <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <Label className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">Equipes</Label>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">Uma ou várias, somente nos atendimentos.</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {teamFilter.length > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] text-muted-foreground hover:text-primary"
                            onClick={() => setTeamFilter([])}
                          >
                            Limpar
                          </Button>
                        )}
                      </div>
                    </div>
                    <Popover
                      open={isTeamFilterOpen}
                      onOpenChange={(open) => {
                        setIsTeamFilterOpen(open);
                        if (!open) setTeamSearchTerm('');
                      }}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={isTeamFilterOpen}
                          className="h-11 w-full justify-between rounded-xl border-slate-200 bg-slate-50 text-xs hover:bg-slate-100 hover:text-slate-950 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:hover:text-white"
                        >
                          {teamFilter.length > 0
                            ? `${teamFilter.length} equipe${teamFilter.length > 1 ? 's' : ''} selecionada${teamFilter.length > 1 ? 's' : ''}`
                            : "Todas as equipes"}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="overflow-x-hidden overflow-y-auto rounded-xl p-0"
                        align="start"
                        collisionPadding={12}
                        data-filter-subpopover="true"
                        style={{
                          width: 'min(340px, calc(100vw - 24px))',
                          maxHeight: 'calc(var(--radix-popover-content-available-height) - 4px)',
                        }}
                      >
                        <div className="border-b border-border p-2">
                          <Input
                            value={teamSearchTerm}
                            onChange={(event) => setTeamSearchTerm(event.target.value)}
                            placeholder="Buscar equipe..."
                            className="h-9"
                          />
                        </div>
                        <ScrollArea className="max-h-[220px]">
                          <div className="p-1">
                            {isLoadingTeams ? (
                              <div className="px-2 py-3 text-sm text-muted-foreground">Carregando equipes...</div>
                            ) : filteredTeamsBySearch.length === 0 ? (
                              <div className="px-2 py-3 text-sm text-muted-foreground">Nenhuma equipe encontrada.</div>
                            ) : (
                              filteredTeamsBySearch.map((team) => (
                                <button
                                  key={team.id}
                                  type="button"
                                  onClick={() => toggleTeamSelection(team.id)}
                                  className={cn(
                                    "w-full flex items-center rounded-sm px-2 py-1.5 text-sm transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground",
                                    teamFilter.includes(team.id) && "bg-accent/70 text-accent-foreground"
                                  )}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      teamFilter.includes(team.id) ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  <span className="truncate text-left">{team.name}</span>
                                </button>
                              ))
                            )}
                          </div>
                        </ScrollArea>
                      </PopoverContent>
                    </Popover>
                    {selectedTeams.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTeams.map((team) => (
                          <button key={team.id} type="button" onClick={() => toggleTeamSelection(team.id)} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:hover:bg-blue-500/20">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: team.color || '#2563eb' }} />
                            <span className="max-w-[150px] truncate">{team.name}</span>
                            <X className="h-3 w-3 opacity-60" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-white/10">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">Responsável</p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">Veja apenas as conversas de uma pessoa.</p>
                    </div>
                    <Popover
                      open={isResponsibleFilterOpen}
                      onOpenChange={(open) => {
                        setIsResponsibleFilterOpen(open);
                        if (!open) setResponsibleSearchTerm('');
                      }}
                    >
                      <PopoverTrigger asChild>
                        <button type="button" className={cn(
                          "flex h-11 w-full items-center justify-between rounded-xl border px-3 text-left transition-colors",
                          selectedResponsible
                            ? "border-blue-200 bg-blue-50/70 dark:border-blue-500/20 dark:bg-blue-500/10"
                            : "border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                        )}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Avatar className="h-7 w-7 border border-white shadow-sm dark:border-white/10">
                              <AvatarImage src={selectedResponsible?.avatar || selectedResponsible?.avatar_url} />
                              <AvatarFallback className="bg-gradient-to-br from-blue-500 to-indigo-600 text-[9px] font-bold text-white">
                                {selectedResponsible ? selectedResponsible.name?.slice(0, 2).toUpperCase() : <Users className="h-3.5 w-3.5" />}
                              </AvatarFallback>
                            </Avatar>
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-semibold">{selectedResponsible?.name || 'Qualquer responsável'}</span>
                              <span className="block text-[10px] text-slate-500 dark:text-zinc-400">Filtrar usuário</span>
                            </span>
                          </span>
                          <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="overflow-x-hidden overflow-y-auto rounded-xl p-0"
                        align="start"
                        collisionPadding={12}
                        data-filter-subpopover="true"
                        style={{
                          width: 'min(340px, calc(100vw - 24px))',
                          maxHeight: 'calc(var(--radix-popover-content-available-height) - 4px)',
                        }}
                      >
                        <div className="border-b border-border p-2">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input value={responsibleSearchTerm} onChange={(event) => setResponsibleSearchTerm(event.target.value)} placeholder="Buscar responsável..." className="h-9 pl-9" />
                          </div>
                        </div>
                        <ScrollArea className="max-h-[240px]">
                          <div className="p-1.5">
                            <button type="button" onClick={() => selectResponsible(null)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs hover:bg-accent">
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10"><Users className="h-3.5 w-3.5" /></div>
                              <span className="flex-1 font-medium">Qualquer responsável</span>
                              {!responsibleFilter && <Check className="h-4 w-4 text-blue-600" />}
                            </button>
                            {isLoadingWorkspaceUsers ? (
                              <div className="flex items-center gap-2 px-2 py-4 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />Carregando pessoas...</div>
                            ) : filteredWorkspaceUsers.length === 0 ? (
                              <div className="px-2 py-4 text-xs text-muted-foreground">Nenhum responsável encontrado.</div>
                            ) : filteredWorkspaceUsers.map((user) => (
                              <button key={user.id} type="button" onClick={() => selectResponsible(user.id)} className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-accent", responsibleFilter === user.id && "bg-blue-50 dark:bg-blue-500/10")}>
                                <Avatar className="h-7 w-7"><AvatarImage src={user.avatar || user.avatar_url} /><AvatarFallback className="text-[9px]">{user.name?.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                                <span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{user.name}</span><span className="block truncate text-[10px] text-muted-foreground">{user.email}</span></span>
                                {responsibleFilter === user.id && <Check className="h-4 w-4 text-blue-600" />}
                              </button>
                            ))}
                          </div>
                        </ScrollArea>
                      </PopoverContent>
                    </Popover>
                    {selectedResponsible && (
                      <button type="button" onClick={() => selectResponsible(null)} className="inline-flex h-8 max-w-full items-center gap-2 rounded-full bg-blue-600 px-2.5 pr-2 text-[10px] font-semibold text-white shadow-sm shadow-blue-500/20 hover:bg-blue-700">
                        <Avatar className="h-5 w-5"><AvatarImage src={selectedResponsible.avatar || selectedResponsible.avatar_url} /><AvatarFallback className="bg-white/20 text-[8px] text-white">{selectedResponsible.name?.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                        <span className="truncate">{selectedResponsible.name}</span>
                        <X className="h-3 w-3 opacity-70" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-white/10">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">Escopo das filas</p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">Aplique a visão a todas, abertas ou encerradas.</p>
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/[0.06]" role="group" aria-label="Status das filas">
                      {([
                        { value: 'all', label: 'Todas' },
                        { value: 'open', label: 'Abertas' },
                        { value: 'closed', label: 'Encerradas' },
                      ] as const).map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={statusFilter === option.value}
                          onClick={() => {
                            setStatusFilter(option.value);
                            if (option.value === 'closed') setActiveTab('encerrados');
                            if (option.value === 'open' && activeTab === 'encerrados') setActiveTab('gerais');
                          }}
                          className={cn(
                            "h-9 rounded-lg text-[10px] font-semibold transition-all",
                            statusFilter === option.value
                              ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200 dark:bg-white/10 dark:text-blue-300 dark:ring-white/10"
                              : "text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
                          )}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  </>}
                  <div className="space-y-3">
                    {isOwnershipFilterVisible && <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">Somente sem responsável</p>
                        <p className="text-xs text-muted-foreground">Conversas que ainda precisam de atribuição</p>
                      </div>
                      <Switch
                        checked={showUnassignedOnly}
                        onCheckedChange={(checked) => {
                          setShowUnassignedOnly(checked);
                          if (checked) setResponsibleFilter(null);
                        }}
                        className="data-[state=checked]:bg-blue-600"
                      />
                    </div>}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">Mostrar mensagens de Marketing</p>
                        <p className="text-xs text-muted-foreground">Inclui campanhas sem resposta na Fila e no Robô</p>
                      </div>
                      <Switch checked={showMarketing} onCheckedChange={setShowMarketing} className="data-[state=checked]:bg-blue-600" />
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            )}
          />
          {isOwnershipFilterVisible && selectedResponsible && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => selectResponsible(null)}
                title="Remover filtro de responsável"
                className="group inline-flex h-8 max-w-full items-center gap-2 rounded-full bg-[var(--inbox-action)] px-2.5 pr-2 text-[11px] font-semibold text-[color:var(--inbox-action-text)] transition-transform hover:scale-[1.01] active:scale-[0.98] motion-reduce:transform-none"
              >
                <Avatar className="h-5 w-5 border border-white/20">
                  <AvatarImage src={selectedResponsible.avatar || selectedResponsible.avatar_url} />
                  <AvatarFallback className="bg-white/15 text-[8px] text-white">{selectedResponsible.name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <span className="truncate">Responsável: {selectedResponsible.name}</span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 transition-colors group-hover:bg-white/20"><X className="h-3 w-3" /></span>
              </button>
            </div>
          )}
          {isOwnershipFilterVisible && (
            <div className="flex items-center gap-1.5 pt-2">
              <div role="group" aria-label="Responsável pelas conversas" className="inline-flex h-7 p-0.5">
                {(['mine', 'everyone'] as const).map((owner) => (
                  <button
                    type="button"
                    key={owner}
                    aria-pressed={ownershipFilter === owner}
                    title={owner === 'mine' ? 'Atribuídas a mim' : 'Todas as conversas'}
                    onClick={() => {
                      setResponsibleFilter(null);
                      if (ownershipFilter !== owner) updateOwnershipFilter(owner);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 text-xs font-medium"
                  >
                    {isFiltering && ownershipFilter === owner && <Loader2 className="h-3 w-3 animate-spin" />}
                    {owner === 'mine' ? 'Minhas' : 'Todas'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-pressed={onlyUnread}
                onClick={() => setOnlyUnread(!onlyUnread)}
                className="inline-flex h-7 items-center gap-1.5 border px-2.5 text-xs font-medium"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
                Não lidas
              </button>
            </div>
          )}
        </div>
        <div
          role="tablist"
          aria-label="Status das conversas"
          className="flex w-full items-stretch px-1.5"
          onKeyDown={(event) => {
            const index = tabs.findIndex((tab) => tab.id === activeTab);
            let target = -1;
            switch (event.key) {
              case 'ArrowLeft': target = (index + tabs.length - 1) % tabs.length; break;
              case 'ArrowRight': target = (index + 1) % tabs.length; break;
              case 'Home': target = 0; break;
              case 'End': target = tabs.length - 1; break;
              default: return;
            }
            event.preventDefault();
            selectInboxTab(tabs[target].id);
            event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]?.focus();
          }}
        >
          {tabs.map((tab) => {
            const loadedCount = loadedTabCounts[tab.id];
            const totalCount = tabCounts[tab.id];
            const countDescription = loadedCount === totalCount
              ? `${loadedCount.toLocaleString('pt-BR')} conversas carregadas`
              : `${loadedCount.toLocaleString('pt-BR')} de ${totalCount.toLocaleString('pt-BR')} conversas carregadas`;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                aria-label={`${tab.label}: ${countDescription}`}
                onClick={() => selectInboxTab(tab.id)}
                title={countDescription}
                className="relative flex min-w-0 flex-auto items-center justify-center gap-1 rounded-t-lg px-1 text-xs font-medium transition-colors min-[1440px]:gap-1.5 min-[1440px]:px-1.5 min-[1440px]:text-[13px]"
              >
                <span className="truncate">{tab.label}</span>
                <span className="shrink-0 rounded-full px-1 py-px text-[10.5px] font-semibold tabular-nums leading-4 min-[1440px]:px-1.5">
                  {formatInboxCount(loadedCount)}
                </span>
                {isActive && (
                  <motion.span
                    layoutId="inbox-tab-underline"
                    aria-hidden="true"
                    className="absolute inset-x-1 -bottom-px"
                    transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <SearchDetailsDialog
        isOpen={isSearchDialogOpen}
        onOpenChange={setIsSearchDialogOpen}
        searchQuery={submittedSearchQuery}
        chats={chats}
        workspaceId={currentUser.activeWorkspaceId}
        onSelectChat={setSelectedChat}
      />

      <AgentProfileSheet
        member={selectedAgent}
        isOpen={!!selectedAgent}
        onClose={() => setSelectedAgent(null)}
        isOnline={!isOffline && onlineAgents.some((agent) => agent.user.id === selectedAgent?.id)}
        joinedAt={onlineAgents.find((agent) => agent.user.id === selectedAgent?.id)?.joined_at}
      />


      {
        isBulkMode && (
          <div className={cn(
            "p-2 border-b border-border flex items-center justify-between animate-in slide-in-from-top-2",
            bulkAction === 'agent' ? "bg-blue-500/10" : bulkAction === 'transfer' ? "bg-emerald-500/10" : "bg-red-500/10"
          )}>
            <div className="flex items-center gap-2 px-2">
              <p className={cn(
                "text-sm font-medium",
                bulkAction === 'agent' ? "text-blue-800" : bulkAction === 'transfer' ? "text-emerald-800 dark:text-emerald-200" : "text-red-800"
              )}>
                {selectedBulkChats.size} selecionado(s)
              </p>
              <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground hover:text-foreground" onClick={handleSelectAllBulk}>
                {filteredChats.length > 0 && filteredChats.every(c => selectedBulkChats.has(c.id)) ? "Deselecionar todos" : "Selecionar todos"}
              </Button>
            </div>
            
            <div className="flex items-center gap-2">
              {bulkAction === 'transfer' ? (
                <Button size="sm" className="h-8" disabled={selectedBulkChats.size === 0 || isBulkSubmitting} onClick={() => { setBulkTransferTarget(''); setBulkTransferOpen(true); }}>Transferir</Button>
              ) : bulkAction === 'agent' ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 px-2 border-r border-border mr-2">
                    <p className="text-xs font-semibold text-blue-800 uppercase tracking-wider">
                      Modo: {bulkAgentStatus ? (bulkAgentMode === 'auto' ? 'Automático' : 'Sugestão') : 'Desligado'}
                    </p>
                  </div>
                  <Button 
                    size="sm" 
                    className="h-8 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4"
                    disabled={selectedBulkChats.size === 0 || isBulkSubmitting}
                    onClick={handleBulkAgentToggle}
                  >
                    {isBulkSubmitting ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <CheckCircle2 className="h-3 w-3 mr-2" />}
                    Confirmar Alteração em {selectedBulkChats.size}
                  </Button>
                </div>
              ) : (
                <Dialog open={isBulkDialogOpen} onOpenChange={setIsBulkDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="destructive" className="h-8" disabled={selectedBulkChats.size === 0}>
                      Encerrar Chats
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="bg-background border-border text-foreground sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>Encerrar {selectedBulkChats.size} Atendimentos</DialogTitle>
                      <DialogDescription className="text-muted-foreground">
                        Você pode enviar uma mensagem final para todos os contatos selecionados antes de encerrar.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                      <Label htmlFor="bulk-message" className="text-foreground mb-2 block">Mensagem de Encerramento (opcional)</Label>
                      <Textarea
                        id="bulk-message"
                        placeholder="Ex: Agradecemos o contato!"
                        className="bg-muted/50 border-border text-foreground min-h-[100px]"
                        value={bulkMessage}
                        onChange={(e) => setBulkMessage(e.target.value)}
                      />
                    </div>
                    <DialogFooter>
                      <Button variant="ghost" onClick={() => setIsBulkDialogOpen(false)} disabled={isBulkSubmitting}>Cancelar</Button>
                      <Button onClick={handleBulkSubmit} disabled={isBulkSubmitting}>
                        {isBulkSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Confirmar Encerramento
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </div>
        )
      }

      <Dialog open={bulkTransferOpen} onOpenChange={open => { if (!isBulkSubmitting) setBulkTransferOpen(open); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Transferir {selectedBulkChats.size} conversa(s)</DialogTitle><DialogDescription>Escolha uma pessoa online ou uma equipe. A distribuição respeita as regras e a disponibilidade do destino.</DialogDescription></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-2"><Button type="button" variant={bulkTransferType === 'agent' ? 'default' : 'outline'} onClick={() => { setBulkTransferType('agent'); setBulkTransferTarget(''); }}>Pessoa</Button><Button type="button" variant={bulkTransferType === 'team' ? 'default' : 'outline'} onClick={() => { setBulkTransferType('team'); setBulkTransferTarget(''); }}>Equipe</Button></div>
            <Label htmlFor="bulk-transfer-target">Destino</Label>
            <Select value={bulkTransferTarget} onValueChange={setBulkTransferTarget}><SelectTrigger id="bulk-transfer-target"><SelectValue placeholder={bulkTransferType === 'agent' ? 'Selecione uma pessoa online' : 'Selecione uma equipe'} /></SelectTrigger><SelectContent>{bulkTransferType === 'agent' ? onlineAgents.filter(agent => agent.user.id !== currentUser.id).map(agent => <SelectItem key={agent.user.id} value={agent.user.id}>{agent.user.name}</SelectItem>) : teams.map(team => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}</SelectContent></Select>
            {bulkTransferType === 'agent' && isOffline && <p className="text-xs text-muted-foreground">A presença está reconectando. Aguarde para escolher uma pessoa.</p>}
            {bulkTransferType === 'agent' && !isOffline && !onlineAgents.some(agent => agent.user.id !== currentUser.id) && <p className="text-xs text-muted-foreground">Nenhuma outra pessoa online no momento.</p>}
            <p className="text-xs text-muted-foreground">Até 100 conversas por lote. Se alguma falhar, ela continuará selecionada.</p>
          </div>
          <DialogFooter><Button variant="outline" disabled={isBulkSubmitting} onClick={() => setBulkTransferOpen(false)}>Cancelar</Button><Button disabled={!bulkTransferTarget || isBulkSubmitting || selectedBulkChats.size > 100 || (bulkTransferType === 'agent' && isOffline)} onClick={handleBulkTransfer}>{isBulkSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirmar transferência</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex-1 overflow-hidden relative flex flex-col min-h-0 bg-transparent">
        {filteredChats.length > 0 ? (
          <>
            <Virtuoso
              style={{ height: '100%', width: '100%' }}
              data={groupedChats}
              scrollerRef={premiumWheelScrollerRef}
              components={virtuosoComponents}
              computeItemKey={getChatItemKey}
              endReached={handleEndReached}
              itemContent={renderChatItem}
            />
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center space-y-4">
            {activeTab === 'atendimentos' ? (
              <div className="flex flex-col items-center">
                <div className="relative mb-6">
                  {/* Subtle pulsing background glow */}

                  {/* Floating Container */}
                  <div className="relative z-10 bg-emerald-50 dark:bg-emerald-950 p-5 rounded-full border border-emerald-200 dark:border-emerald-800">
                    <svg className="h-10 w-10 text-emerald-600 dark:text-emerald-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
                      <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
                    </svg>
                  </div>
                </div>

                <h3 className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                  Tudo limpo por aqui!
                </h3>
                <p className="text-sm text-muted-foreground/80 max-w-[240px] mb-6">
                  Bom trabalho. Você não tem atendimentos pendentes no momento.
                </p>

                {currentUser.activeWorkspaceId && (
                  <div className="pt-2 opacity-100 pointer-events-auto">
                    <NewConversationDialog
                      workspaceId={currentUser.activeWorkspaceId}
                      onActionSuccess={onUpdate}
                      trigger={
                        <Button variant="outline" className="gap-2 border-emerald-500/20 hover:bg-emerald-500/10 text-emerald-600 hover:text-emerald-700 rounded-xl shadow-sm transition-all duration-300">
                          <PlusCircle className="h-4 w-4" />
                          Nova Conversa
                        </Button>
                      }
                    />
                  </div>
                )}
              </div>
            ) : (
              <>
                <MessageSquare className="h-12 w-12 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">Nenhuma conversa encontrada nesta seção.</p>
              </>
            )}
          </div>
        )}
      </div>

      {
        isForwarding && (
          <div className="p-4 border-t border-border bg-background border-t-2 shadow-inner">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-foreground font-medium">
                {selectedForwardingChatIds?.size || 0} selecionados
              </span>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto gap-1.5 p-0 text-primary"
                onClick={handleSelectAllForwarding}
                disabled={filteredChats.length === 0 || areAllForwardingChatsSelected}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {areAllForwardingChatsSelected ? 'Todos selecionados' : 'Enviar para todos'}
              </Button>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 border-input hover:bg-accent hover:text-accent-foreground"
                onClick={onCancelForward}
              >
                Cancelar
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white"
                onClick={onConfirmForward}
                disabled={!selectedForwardingChatIds || selectedForwardingChatIds.size === 0}
              >
                Encaminhar
              </Button>
            </div>
          </div>
        )
      }

      {/* Agent Bulk Configuration Dialog */}
      <Dialog open={isAgentBulkConfigOpen} onOpenChange={setIsAgentBulkConfigOpen}>
        <DialogContent className="bg-background border-border text-foreground max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Bot className="h-5 w-5 text-blue-500" />
              Configurar Agente em Massa
            </DialogTitle>
            <DialogDescription className="text-muted-foreground mt-2">
              Defina as configurações do Agente antes de selecionar as conversas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-semibold">Status do Agente</Label>
                <p className="text-xs text-muted-foreground">Ativar ou desativar resposta automática</p>
              </div>
              <Switch 
                checked={bulkAgentStatus} 
                onCheckedChange={setBulkAgentStatus}
              />
            </div>

            <Separator className="bg-border/50" />

            <div className="space-y-3">
              <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Agente Responsável</Label>
              <Select 
                value={selectedBulkAgentId || undefined} 
                onValueChange={setSelectedBulkAgentId}
                disabled={!bulkAgentStatus}
              >
                <SelectTrigger className="h-10 bg-background border-border">
                  <SelectValue placeholder="Selecione o agente" />
                </SelectTrigger>
                <SelectContent>
                  {autopilotAgents.map(agent => (
                    <SelectItem key={agent.id} value={agent.id}>{agent.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Modo de Operação</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button 
                  variant={bulkAgentMode === 'suggest' ? 'secondary' : 'outline'}
                  className={cn(
                    "h-10 text-sm font-medium transition-all duration-200", 
                    bulkAgentMode === 'suggest' && "bg-blue-500/10 text-blue-600 border-blue-200 shadow-sm"
                  )}
                  onClick={() => setBulkAgentMode('suggest')}
                  disabled={!bulkAgentStatus}
                >
                  <MessageSquareQuote className="h-4 w-4 mr-2" />
                  Sugestão
                </Button>
                <Button 
                  variant={bulkAgentMode === 'auto' ? 'secondary' : 'outline'}
                  className={cn(
                    "h-10 text-sm font-medium transition-all duration-200", 
                    bulkAgentMode === 'auto' && "bg-green-500/10 text-green-600 border-green-200 shadow-sm"
                  )}
                  onClick={() => setBulkAgentMode('auto')}
                  disabled={!bulkAgentStatus}
                >
                  <Bot className="h-4 w-4 mr-2" />
                  Automático
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-6 flex gap-2">
            <Button variant="ghost" onClick={() => setIsAgentBulkConfigOpen(false)} className="flex-1">
              Cancelar
            </Button>
            <Button 
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-500/20"
              onClick={() => {
                setIsAgentBulkConfigOpen(false);
                setIsBulkMode(true);
                setBulkAction('agent');
                setSelectedBulkChats(new Set());
              }}
              disabled={bulkAgentStatus && !selectedBulkAgentId}
            >
              Prosseguir para Seleção
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!chatToAssign} onOpenChange={(open) => !open && setChatToAssign(null)}>
        <AlertDialogContent className="bg-background border-border text-foreground">
          <AlertDialogHeader>
            <AlertDialogTitle>Assumir este atendimento?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Você será definido como o responsável pela conversa com <strong>{chatToAssign?.contact?.name || chatToAssign?.protocol || 'este cliente'}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border hover:bg-muted text-foreground">Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAssignChat} className="bg-blue-600 hover:bg-blue-700 text-white border-0">
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </div >
  );
}
