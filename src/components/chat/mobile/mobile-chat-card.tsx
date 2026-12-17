'use client';

import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { FaWhatsapp, FaInstagram, FaFacebookMessenger, FaTelegram } from 'react-icons/fa6';
import { Users } from 'lucide-react';
import type { Chat } from '@/lib/types';
import { cn } from '@/lib/utils';
import { badgeColorStyle } from '@/lib/color-contrast';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface MobileChatCardProps {
  chat: Chat;
  isSelected?: boolean;
  onClick: () => void;
  className?: string;
}

export function formatCardTimestamp(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = typeof dateStr === 'string' ? parseISO(dateStr) : new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    return isToday ? format(d, 'HH:mm', { locale: ptBR }) : format(d, 'dd/MM', { locale: ptBR });
  } catch {
    return '';
  }
}

export function ChannelIcon({ instanceType, source }: { instanceType?: string; source?: string }) {
  const channel = (source || instanceType || '').toLowerCase();
  if (channel.includes('instagram')) {
    return <FaInstagram className="h-3.5 w-3.5 text-pink-500 shrink-0" />;
  }
  if (channel.includes('messenger') || channel.includes('facebook')) {
    return <FaFacebookMessenger className="h-3.5 w-3.5 text-blue-500 shrink-0" />;
  }
  if (channel.includes('telegram')) {
    return <FaTelegram className="h-3.5 w-3.5 text-sky-500 shrink-0" />;
  }
  return <FaWhatsapp className="h-3.5 w-3.5 text-emerald-500 shrink-0" />;
}

export function MobileChatCard({
  chat,
  isSelected = false,
  onClick,
  className,
}: MobileChatCardProps) {
  const contact = chat.contact;
  const name = contact?.name || contact?.phone || 'Contato sem nome';
  const avatarUrl = contact?.avatar_url;
  const unreadCount = chat.unreadCount || 0;

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase() || 'C';

  const lastMessage = chat.messages?.[chat.messages.length - 1];
  const previewText = lastMessage
    ? lastMessage.type === 'audio'
      ? '🎤 Áudio'
      : lastMessage.type === 'image'
      ? '📷 Imagem'
      : lastMessage.type === 'document'
      ? '📄 Documento'
      : lastMessage.content
    : 'Nenhuma mensagem recente';

  const timestamp = formatCardTimestamp(lastMessage?.createdAt || chat.updatedAt);
  const showTeam = chat.status === 'atendimentos' && Boolean(chat.teamName);
  const teamOrQueue = showTeam ? chat.teamName : chat.tag;
  const tags = (chat.tags || []).filter((tag) =>
    (!chat.team_id || !tag.team_ids?.includes(chat.team_id)) &&
    tag.label?.trim().toLowerCase() !== teamOrQueue?.trim().toLowerCase()
  );
  const waitingForReply = chat.status === 'atendimentos' && lastMessage &&
    !lastMessage.from_me && lastMessage.direction !== 'outgoing' && lastMessage.type !== 'system' &&
    lastMessage.sender?.type !== 'user' && lastMessage.sender?.type !== 'system_agent';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        'group flex w-full items-start gap-3 pl-4 pt-3 text-left transition-colors select-none active:bg-muted/70 hover:bg-muted/40 cursor-pointer',
        isSelected ? 'bg-muted/60' : 'bg-background',
        className
      )}
    >
      {/* Avatar with unread indicator dot */}
      <div className="relative shrink-0">
        <Avatar className="h-[52px] w-[52px]">
          {avatarUrl ? <AvatarImage fallbackOnBlank src={avatarUrl} alt="" className="object-cover" /> : null}
          <AvatarFallback className="bg-primary/10 text-primary font-semibold text-sm">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="absolute -bottom-0.5 -right-0.5 rounded-full bg-background p-0.5 shadow-xs">
          <ChannelIcon instanceType={chat.instance_type} source={chat.source} />
        </div>
      </div>

      {/* Center Details: Name + Message Preview */}
      <div className="flex min-h-[60px] min-w-0 flex-1 flex-col justify-center gap-[3px] border-b border-border/50 pb-3 pr-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className={cn('truncate text-[15.5px] leading-5 text-foreground', unreadCount ? 'font-bold' : 'font-semibold')}>
            {name}
          </span>
          <span className={cn('text-[11px] shrink-0', unreadCount > 0 ? 'text-primary font-medium' : 'text-muted-foreground')}>
            {timestamp}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className={cn('flex-1 truncate text-[13.5px] leading-[18px]', unreadCount ? 'font-medium text-foreground' : 'text-muted-foreground')}>
            {previewText}
          </p>

          {/* Unread Pill Badge */}
          {unreadCount > 0 ? (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground shadow-xs shrink-0">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : waitingForReply ? (
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500 ring-4 ring-amber-500/15" aria-label="Aguardando sua resposta" />
          ) : null}
        </div>
        {(teamOrQueue || tags.length > 0) && (
          <div className="mt-0.5 flex min-w-0 items-center gap-1 overflow-hidden text-[10.5px] font-medium">
            {teamOrQueue && (
              <span
                className="flex h-[19px] max-w-[45%] items-center gap-1 rounded-md border border-border/70 bg-muted/40 px-1.5 text-muted-foreground"
                style={badgeColorStyle(showTeam ? chat.teamColor : chat.color) ?? undefined}
              >
                {showTeam && <Users className="h-3 w-3 shrink-0" />}
                <span className="truncate">{teamOrQueue}</span>
              </span>
            )}
            {tags.slice(0, 2).map((tag) => (
              <span key={tag.id} className="flex h-[19px] min-w-0 items-center gap-1 rounded-md border border-border/70 px-1.5 text-muted-foreground">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
                <span className="truncate">{tag.label}</span>
              </span>
            ))}
            {tags.length > 2 && <span className="shrink-0 text-muted-foreground">+{tags.length - 2}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
