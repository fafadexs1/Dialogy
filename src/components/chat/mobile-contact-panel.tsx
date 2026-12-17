import React from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Chat, User, Tag } from '@/lib/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Phone,
    Bot,
    Hash,
    User as UserIcon,
    ArrowRightLeft,
    MessageSquarePlus,
    Copy,
    ExternalLink,
    Clock,
    Shield
} from 'lucide-react';
import { TransferChatDialog, ResumeConversationDialog } from './contact-panel';
import { cn } from '@/lib/utils';
import { resolveInboxAssignee } from '@/lib/inbox-assignee';
import { useInboxStore } from '@/hooks/use-inbox-store';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface MobileContactPanelProps {
    isOpen: boolean;
    onClose: () => void;
    chat: (Chat & { unreadCount?: number }) | null;
    currentUser: User | null;
    onTransferSuccess: () => void;
    onContactUpdate: () => void;
}

export default function MobileContactPanel({
    isOpen,
    onClose,
    chat,
    currentUser,
    onTransferSuccess,
    onContactUpdate
}: MobileContactPanelProps) {
    const heading = React.useRef<HTMLHeadingElement>(null);
    if (!chat) return null;

    const { contact } = chat;

    return (
        <Sheet open={isOpen} onOpenChange={onClose}>
            <SheetContent
                side="bottom"
                className="inbox-mobile-context flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-t-[24px] p-0"
                onOpenAutoFocus={event => {
                    event.preventDefault();
                    heading.current?.focus();
                }}
            >
                <SheetHeader className="shrink-0 px-5 pb-3 pt-4 text-left">
                    <SheetTitle tabIndex={-1} ref={heading} className="text-base font-semibold outline-none">Contexto do contato</SheetTitle>
                    <SheetDescription className="sr-only">Responsável, ações e dados do contato selecionado</SheetDescription>
                </SheetHeader>
                <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-10">
                    <div className="mb-4 flex min-w-0 items-center gap-3">
                        <Avatar className="h-14 w-14 shrink-0">
                            <AvatarImage fallbackOnBlank src={contact.avatar_url || undefined} className="object-cover" />
                            <AvatarFallback className="text-lg font-semibold">
                                {contact.name?.substring(0, 2).toUpperCase() || <UserIcon size={20} />}
                            </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 [overflow-wrap:anywhere]">
                            <h3 className="text-xl font-semibold leading-tight tracking-tight">
                                {contact.name || contact.phone || 'Contato desconhecido'}
                            </h3>
                            {contact.email && <p className="mt-1 text-sm text-muted-foreground">{contact.email}</p>}
                        </div>
                    </div>

                    {isOpen && (
                        <MobileAssignee chat={chat} currentUser={currentUser} onRefresh={onContactUpdate} />
                    )}

                    <div className="inbox-contact-actions mb-6 mt-3 flex gap-2">
                        <TransferChatDialog
                            chat={chat}
                            currentUser={currentUser}
                            onTransferSuccess={() => { onTransferSuccess(); onClose(); }}
                            trigger={
                                <Button
                                    variant="outline"
                                    className="h-10 flex-1 gap-2 rounded-xl"
                                >
                                    <ArrowRightLeft size={16} />
                                    Transferir
                                </Button>
                            }
                        />

                        {chat.status === 'encerrados' && (
                            <ResumeConversationDialog
                                chat={chat}
                                currentUser={currentUser}
                                onSuccess={() => { onTransferSuccess(); onClose(); }}
                                trigger={
                                    <Button
                                        variant="outline"
                                        className="h-10 flex-1 gap-2 rounded-xl"
                                    >
                                        <MessageSquarePlus size={16} />
                                        Reabrir
                                    </Button>
                                }
                            />
                        )}
                    </div>

                    <div className="space-y-6">
                        {/* Tags Section */}
                        {contact.tags && contact.tags.length > 0 && (
                            <div className="space-y-3">
                                <LabelSection>Etiquetas</LabelSection>
                                <div className="flex flex-wrap gap-2">
                                    {contact.tags.map((tag: Tag) => (
                                        <Badge
                                            key={tag.id}
                                            variant="secondary"
                                            className="border-border bg-muted/60 px-3 py-1 text-xs font-normal text-foreground hover:bg-muted"
                                            style={{
                                                borderLeft: `2px solid ${tag.color}`
                                            }}
                                        >
                                            {tag.label}
                                        </Badge>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Details List */}
                        <div className="space-y-4">
                            <LabelSection>Detalhes</LabelSection>
                            <div className="inbox-contact-details space-y-4 rounded-2xl border p-4">
                                <InfoItem
                                    icon={<Hash className="h-4 w-4 text-purple-400" />}
                                    label="Protocolo"
                                    value={chat.protocol || 'N/A'}
                                    copyable
                                />
                                <div className="h-px w-full bg-border" />
                                <InfoItem
                                    icon={<Phone className="h-4 w-4 text-green-400" />}
                                    label="Telefone"
                                    value={contact.phone || 'N/A'}
                                    copyable
                                />
                                {chat.updatedAt && (
                                    <>
                                        <div className="h-px w-full bg-border" />
                                        <InfoItem
                                            icon={<Clock className="h-4 w-4 text-orange-400" />}
                                            label="Última Atividade"
                                            value={format(new Date(chat.updatedAt), "d 'de' MMM, HH:mm", { locale: ptBR })}
                                        />
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Meta Info */}
                        {(chat.metaContactUsername || chat.metaContactExternalId) && (
                            <div className="space-y-4">
                                <LabelSection>Meta / Integração</LabelSection>
                                <div className="inbox-contact-details space-y-4 rounded-2xl border p-4">
                                    <InfoItem
                                        icon={<ExternalLink className="h-4 w-4 text-blue-400" />}
                                        label="Username"
                                        value={chat.metaContactUsername || 'N/A'}
                                        copyable
                                    />
                                    <InfoItem
                                        icon={<Shield className="h-4 w-4 text-yellow-400" />}
                                        label="ID Externo"
                                        value={chat.metaContactExternalId || 'N/A'}
                                        copyable
                                        truncate
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}

function MobileAssignee({ chat, currentUser, onRefresh }: {
    chat: Chat;
    currentUser: User | null;
    onRefresh: () => void;
}) {
    const chats = useInboxStore(state => state.chats);
    const owner = resolveInboxAssignee(chat, currentUser, chats);
    const pending = owner && !owner.name ? [chat.id, owner.kind, owner.id].join('/') : null;
    const lastRefresh = React.useRef<string | null>(null);
    React.useEffect(() => {
        if (pending && lastRefresh.current !== pending) onRefresh();
        lastRefresh.current = pending;
    }, [pending, onRefresh]);

    const closed = chat.status === 'encerrados';
    const isAi = owner?.kind === 'ai';
    const label = closed ? 'Último responsável' : 'Responsável pelo atendimento';
    const name = owner
        ? owner.name || (isAi ? 'Agente de IA' : 'Atendente atribuído')
        : closed ? 'Sem responsável registrado' : 'Aguardando atendimento';

    return (
        <section className="inbox-assignee" aria-label={label} aria-live="polite">
            <Avatar key={owner?.id ?? 'queue'} className="h-10 w-10 shrink-0">
                <AvatarImage src={owner?.avatar || undefined} fallbackOnBlank alt="" className="object-cover" />
                <AvatarFallback>
                    {isAi ? <Bot size={20} /> : owner?.name?.[0]?.toUpperCase() || <UserIcon size={19} />}
                </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-base font-semibold leading-snug">{name}</p>
                {chat.teamName && <p className="text-xs text-muted-foreground">{chat.teamName}</p>}
            </div>
            {(isAi || owner?.isSelf) && <span className="inbox-assignee-badge">{isAi ? 'IA' : 'Você'}</span>}
        </section>
    );
}

function LabelSection({ children }: { children: React.ReactNode }) {
    return (
        <h3 className="pl-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {children}
        </h3>
    );
}

function InfoItem({ icon, label, value, copyable, truncate }: { icon: React.ReactNode, label: string, value: string, copyable?: boolean, truncate?: boolean }) {
    const handleCopy = () => {
        if (copyable) {
            navigator.clipboard.writeText(value);
            // toast here
        }
    };

    return (
        <div className="flex items-center justify-between group">
            <div className="flex items-center gap-3 overflow-hidden">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted/50">
                    {icon}
                </div>
                <div className="flex flex-col overflow-hidden">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
                    <span className={cn(
                        "text-sm font-medium text-foreground",
                        truncate && "truncate max-w-[150px]"
                    )}>{value}</span>
                </div>
            </div>
            {copyable && (
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Copiar ${label}`}
                    onClick={handleCopy}
                    className="h-8 w-8 text-muted-foreground transition-all hover:bg-muted hover:text-foreground"
                >
                    <Copy className="h-3.5 w-3.5" />
                </Button>
            )}
        </div>
    );
}
