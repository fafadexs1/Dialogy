'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Check, LayoutTemplate, Loader2, MessageSquarePlus, PlusCircle, Search, Send } from 'lucide-react';
import { FaTelegram, FaWhatsapp } from 'react-icons/fa6';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import ErrorBoundary from '@/components/layout/error-boundary';
import { sanitizeNationalPhoneInput } from '@/lib/phone-input';
import type { EvolutionInstance, TelegramBotInstance } from '@/lib/types';
import { findWhatsappTemplates, getEvolutionApiInstances } from '@/actions/evolution-api';
import { getTelegramInstances } from '@/actions/telegram';
import { startNewConversation } from '@/actions/messages';
import { toast } from '@/hooks/use-toast';

type MessageTemplate = {
  name: string;
  language: string;
  category?: string;
  components: Array<{ type: string; text?: string }>;
};

type Props = { workspaceId: string; onActionSuccess: () => void; trigger?: React.ReactNode };

export function NewConversationDialog(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return (
    <ErrorBoundary key={attempt} fallback={
      <Button type="button" variant="outline" size="sm" onClick={() => setAttempt(value => value + 1)}>Restaurar nova conversa</Button>
    }>
      <ConversationForm key={props.workspaceId} {...props} />
    </ErrorBoundary>
  );
}

function ConversationForm({ workspaceId, onActionSuccess, trigger }: Props) {
  const id = React.useId();
  const heading = React.useRef<HTMLHeadingElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [instances, setInstances] = useState<Array<
    Omit<EvolutionInstance, 'status' | 'qrCode'> |
    Omit<TelegramBotInstance, 'status'>
  >>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const [countryCode, setCountryCode] = useState('55');
  const [templateSearch, setTemplateSearch] = useState('');
  const [freeMessage, setFreeMessage] = useState('');

  const [selectedInstanceName, setSelectedInstanceName] = useState('');
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [selectedTemplateName, setSelectedTemplateName] = useState('');
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({});
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const selectedInstance = useMemo(() => instances.find(i => i.instance_name === selectedInstanceName), [instances, selectedInstanceName]);
  const isCloud = selectedInstance?.type === 'wa_cloud';
  const isTelegram = selectedInstance?.type === 'telegram';
  const displayPhone = !editingPhone && !isTelegram && countryCode === '55'
    ? phoneNumber.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3')
    : phoneNumber;

  const selectedTemplate = useMemo(() => templates.find(t => t.name === selectedTemplateName), [templates, selectedTemplateName]);

  // Parse variables from template body
  const variableKeys = useMemo(() => {
    if (!selectedTemplate) return [];
    const bodyComponent = selectedTemplate.components.find(c => c.type === 'BODY');
    if (typeof bodyComponent?.text !== 'string') return [];

    // Match {{1}}, {{2}}, etc.
    const matches = bodyComponent.text.match(/\{\{\d+\}\}/g);
    if (!matches) return [];

    // Extract numbers and sort unique
    const uniqueNumbers = Array.from(new Set(matches.map((m: string) => parseInt(m.replace(/\{|\}/g, ''), 10)))) as number[];
    return uniqueNumbers.sort((a, b) => a - b).map(n => n.toString());
  }, [selectedTemplate]);

  const normalizedPhoneNumber = useMemo(
    () => isTelegram ? phoneNumber.trim() : `${countryCode}${phoneNumber.replace(/\D/g, '')}`,
    [countryCode, isTelegram, phoneNumber]
  );
  const isRecipientValid = isTelegram
    ? normalizedPhoneNumber.length >= 3
    : normalizedPhoneNumber.length >= 10 && normalizedPhoneNumber.length <= 15;
  const filteredTemplates = useMemo(() => {
    const query = templateSearch.trim().toLocaleLowerCase('pt-BR');
    if (!query) return templates;
    return templates.filter(template => {
      const body = template.components?.find(component => component.type === 'BODY')?.text || '';
      return `${template.name || ''} ${body}`.toLocaleLowerCase('pt-BR').includes(query);
    });
  }, [templateSearch, templates]);
  const selectedTemplateBody = useMemo(
    () => selectedTemplate?.components?.find(component => component.type === 'BODY')?.text || '',
    [selectedTemplate]
  );
  const renderedTemplatePreview = useMemo(() => {
    let preview = selectedTemplateBody;
    variableKeys.forEach((key) => {
      preview = preview.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), () => templateVariables[key] || `{{${key}}}`);
    });
    return preview;
  }, [selectedTemplateBody, templateVariables, variableKeys]);
  const areTemplateVariablesComplete = variableKeys.every(key => Boolean(templateVariables[key]?.trim()));
  const canSubmit = !isLoading && Boolean(selectedInstance)
    && isRecipientValid
    && (isCloud ? Boolean(selectedTemplate && areTemplateVariablesComplete) : Boolean(freeMessage.trim()));

  useEffect(() => {
    if (isOpen && workspaceId) {
      let cancelled = false;
      setIsLoading(true);
      Promise.all([
        getEvolutionApiInstances(workspaceId),
        getTelegramInstances(workspaceId),
      ])
        .then(([whatsappRes, telegramRes]) => {
          if (cancelled) return;
          if (whatsappRes.error) {
            toast({ title: 'Erro ao carregar instâncias', description: whatsappRes.error, variant: 'destructive' });
            setInstances([]);
            return;
          }
          if (telegramRes.error) {
            toast({ title: 'Erro ao carregar bots', description: telegramRes.error, variant: 'destructive' });
            setInstances([]);
            return;
          }
          const available = [...(whatsappRes.instances || []), ...(telegramRes.instances || [])];
          setInstances(available);
          if (available.length === 1) {
            setSelectedInstanceName(current => current || available[0].instance_name);
          }
        })
        .catch((error) => {
          if (cancelled) return;
          console.error('[CHAT_LIST] Falha ao buscar instâncias', error);
          toast({ title: 'Erro ao carregar instâncias', description: 'Não foi possível buscar as instâncias de mensageria.', variant: 'destructive' });
          setInstances([]);
        })
        .finally(() => { if (!cancelled) setIsLoading(false); });
      return () => { cancelled = true; };
    }
  }, [isOpen, workspaceId]);

  useEffect(() => {
    if (!isOpen || !isCloud || !selectedInstanceName) return;
    let cancelled = false;
    setLoadingTemplates(true);
    setTemplates([]);
    void findWhatsappTemplates(selectedInstanceName)
      .then(({ templates: rows, error }) => {
        if (cancelled) return;
        if (error) throw new Error(error);
        setTemplates(Array.isArray(rows) ? rows.filter(t => t?.status === 'APPROVED'
          && typeof t.name === 'string' && Array.isArray(t.components)
          && t.components.every((component: { type?: unknown; text?: unknown } | null) =>
            typeof component?.type === 'string' && (component.type !== 'BODY' || typeof component.text === 'string'))) : []);
      })
      .catch(() => {
        if (!cancelled) toast({ title: 'Erro ao carregar templates', variant: 'destructive' });
      })
      .finally(() => { if (!cancelled) setLoadingTemplates(false); });
    return () => { cancelled = true; };
  }, [isOpen, isCloud, selectedInstanceName]);

  function changeInstance(name: string) {
    const next = instances.find(instance => instance.instance_name === name);
    if (isTelegram !== (next?.type === 'telegram')) setPhoneNumber('');
    setSelectedInstanceName(name);
    setSelectedTemplateName('');
    setTemplateVariables({});
    setTemplates([]);
    setTemplateSearch('');
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!canSubmit) {
      toast({
        title: 'Revise os dados da conversa',
        description: !selectedInstanceName
          ? 'Escolha um canal de envio.'
          : !isRecipientValid
            ? 'Informe um destinatário válido.'
            : !isCloud && !freeMessage.trim()
              ? 'Escreva a primeira mensagem do atendimento.'
              : 'Selecione um template e preencha suas variáveis.',
        variant: 'destructive'
      });
      return;
    }
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const message = formData.get('message') as string;

    let templatePayload = undefined;

    if (isCloud && selectedTemplate) {
      // Construct template payload
      // We only support BODY variables for now as per requirement "user fills {{1}}"
      const parameters = variableKeys.map(key => ({
        type: 'text',
        text: templateVariables[key] || ''
      }));

      templatePayload = {
        name: selectedTemplate.name,
        language: selectedTemplate.language,
        components: [
          {
            type: 'body',
            parameters
          }
        ],
        renderedContent: renderedTemplatePreview || `[Template: ${selectedTemplate.name}]`
      };
    }

    const result = await startNewConversation({
      workspaceId,
      instanceName: selectedInstanceName,
      phoneNumber: normalizedPhoneNumber,
      message: templatePayload ? `[Template: ${templatePayload.name}]` : message,
      tabId: null,
      template: templatePayload
    }).catch(() => ({
      success: false,
      error: 'Não foi possível confirmar o envio. Verifique a conversa antes de tentar novamente.',
    }));

    if (result.success) {
      toast({ title: 'Mensagem Enviada!', description: 'A conversa foi iniciada e aparecerá na sua lista.' });
      setIsOpen(false);
      onActionSuccess();
      setPhoneNumber('');
      setTemplateVariables({});
      setSelectedTemplateName('');
      setTemplateSearch('');
      setFreeMessage('');
      // Keep instance selected
    } else {
      toast({ title: 'Erro ao Enviar', description: result.error, variant: 'destructive' });
    }
    setIsSubmitting(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (isSubmitting) return;
      setIsOpen(open);
      if (!open) {
        setTemplateSearch('');
      }
    }}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="icon" aria-label="Nova conversa">
            <PlusCircle className="h-5 w-5" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent translate="no" className="notranslate inbox-dialog inbox-compose"
        onOpenAutoFocus={event => {
          event.preventDefault();
          heading.current?.focus();
        }}>
        <DialogHeader className="inbox-dialog-heading">
          <DialogTitle tabIndex={-1} ref={heading}>
            <span className="inbox-dialog-icon"><MessageSquarePlus aria-hidden /></span>
            Nova conversa
          </DialogTitle>
          <DialogDescription className="sr-only">Escolha o canal e o destinatário da primeira mensagem.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="inbox-dialog-body" inert={isSubmitting}>
            <div className="inbox-field">
              <Label htmlFor={id + '-channel'}>Canal de envio</Label>
              <Select name="instanceName" required value={selectedInstance?.instance_name || ''}
                onValueChange={changeInstance} disabled={isLoading || !instances.length || isSubmitting}>
                <SelectTrigger id={id + '-channel'} className="inbox-control">
                  <SelectValue placeholder={
                    <span>{isLoading ? 'Carregando canais…' : instances.length ? 'Selecione um canal' : 'Nenhum canal disponível'}</span>
                  } />
                </SelectTrigger>
                <SelectContent className="notranslate inbox-dialog-menu" translate="no" position="popper" sideOffset={5}>
                  {instances.map(instance => (
                    <SelectItem key={instance.id} value={instance.instance_name}>
                      <span className="flex min-w-0 items-center gap-2">
                        {instance.type === 'telegram'
                          ? <FaTelegram className="h-4 w-4 shrink-0 text-sky-500" />
                          : <FaWhatsapp className="h-4 w-4 shrink-0 text-emerald-500" />}
                        <span className="truncate" data-no-auto-translate>{instance.display_name || instance.instance_name}</span>
                        {instance.type === 'wa_cloud' && <small className="shrink-0">Cloud API</small>}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="inbox-field">
              <Label htmlFor={id + '-phone'}>{isTelegram ? 'ID do chat' : 'Telefone do cliente'}</Label>
              <div className="inbox-control inbox-recipient">
                {!isTelegram && (
                  <Select value={countryCode} disabled={isSubmitting} onValueChange={value => {
                    setCountryCode(value);
                    setPhoneNumber(current => sanitizeNationalPhoneInput(current, value));
                  }}>
                    <SelectTrigger aria-label="Código do país"><SelectValue /></SelectTrigger>
                    <SelectContent translate="no" className="notranslate inbox-dialog-menu" position="popper" sideOffset={5}>
                      {['BR +55', 'US +1', 'PT +351', 'ES +34', 'MX +52', 'AR +54'].map(country => (
                        <SelectItem key={country} value={country.split('+')[1]}><span>{country}</span></SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <input
                  id={id + '-phone'}
                  name="phoneNumber"
                  type={isTelegram ? 'text' : 'tel'}
                  inputMode={isTelegram ? 'text' : 'numeric'}
                  autoComplete={isTelegram ? 'off' : 'tel-national'}
                  placeholder={isTelegram ? '123456789' : countryCode === '55' ? '(11) 99999-0000' : 'Número de telefone'}
                  required
                  value={displayPhone}
                  onFocus={() => setEditingPhone(true)}
                  onBlur={() => setEditingPhone(false)}
                  onChange={event => setPhoneNumber(isTelegram ? event.target.value : sanitizeNationalPhoneInput(event.target.value, countryCode))}
                />
                {isRecipientValid && <Check aria-hidden className="inbox-valid" size={17} />}
              </div>
              {isTelegram && <small>Use o ID de um chat que já conversou com o bot.</small>}
            </div>

            {!isCloud ? (
              <div className="inbox-field">
                <Label htmlFor={id + '-message'}>Mensagem</Label>
                <Textarea id={id + '-message'} name="message" className="inbox-control" rows={4}
                  placeholder="Escreva a primeira mensagem…" value={freeMessage}
                  onChange={event => setFreeMessage(event.target.value)} required />
              </div>
            ) : (
              <section className="inbox-field" aria-label="Templates aprovados">
                <div className="inbox-row">
                  <span className="inbox-label">{selectedTemplate ? 'Mensagem' : 'Templates aprovados'}</span>
                  {selectedTemplate && (
                    <button type="button" className="inbox-link" onClick={() => {
                      setSelectedTemplateName('');
                      setTemplateSearch('');
                      setTemplateVariables({});
                    }}><LayoutTemplate size={14} />Trocar modelo</button>
                  )}
                </div>
                {loadingTemplates ? (
                  <div role="status" className="inbox-hint"><Loader2 className="animate-spin" size={16} />Buscando modelos…</div>
                ) : selectedTemplate ? (
                  <>
                    <div className="inbox-template-preview">
                      <small>{selectedTemplate.name}</small>
                      <p>{renderedTemplatePreview || 'Modelo sem prévia de texto.'}</p>
                    </div>
                    {variableKeys.length > 0 && (
                      <div className="inbox-variables">
                        {variableKeys.map(key => (
                          <div key={key} className="inbox-field">
                            <Label htmlFor={id + '-var-' + key}>Variável {'{{' + key + '}}'}</Label>
                            <Input id={id + '-var-' + key} value={templateVariables[key] || ''}
                              onChange={event => setTemplateVariables(previous => ({ ...previous, [key]: event.target.value }))}
                              className="inbox-control" placeholder="Preencha o valor" required />
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : !templates.length ? (
                  <p role="status" className="inbox-hint">Este canal precisa de um modelo aprovado no WhatsApp para iniciar a conversa.</p>
                ) : (
                  <>
                    <div className="inbox-control inbox-template-search">
                      <Search size={16} />
                      <input type="search" aria-label="Buscar template aprovado" placeholder="Buscar por nome ou texto"
                        value={templateSearch} onChange={event => setTemplateSearch(event.target.value)}
                        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
                    </div>
                    <div className="inbox-templates">
                      {!filteredTemplates.length && <p className="inbox-hint" role="status">Nenhum modelo encontrado.</p>}
                      {filteredTemplates.map(template => (
                        <button type="button" key={template.name} onClick={() => {
                          setSelectedTemplateName(template.name);
                          setTemplateVariables({});
                        }}>
                          <span className="inbox-row">
                            <strong className="truncate">{template.name}</strong>
                            <small>{[template.category, template.language].filter(Boolean).join(' · ')}</small>
                          </span>
                          <span className="line-clamp-2">{template.components.find(c => c.type === 'BODY')?.text}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}
          </div>
          <div className="inbox-dialog-foot">
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={isSubmitting}>Cancelar</Button>
            </DialogClose>
            <Button type="submit" className="inbox-submit" disabled={isSubmitting || !canSubmit}>
              {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
              {isSubmitting ? 'Enviando…' : 'Enviar mensagem'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
