import type { AuthScheme } from './types';

export const AUTH_SCHEME_LABELS: Record<AuthScheme, { label: string; description: string }> = {
  system_agent: {
    label: 'Bearer Token (Agente de Sistema)',
    description: 'Header Authorization: Bearer <TOKEN_DO_SYSTEM_AGENT>',
  },
  system_agent_or_url: {
    label: 'Token de Agente (Header, Query ou Body)',
    description: 'Bearer header, ?token= ou token no JSON/URL',
  },
  nexus_webhook: {
    label: 'Token Nexus (Bearer ou x-nexus-key)',
    description: 'Header Authorization: Bearer ou x-nexus-key (+ assinatura HMAC opcional)',
  },
  webchat_session: {
    label: 'Sessão Webchat (Bearer sessionToken)',
    description: 'Header Authorization: Bearer <sessionToken> retornado na criação da sessão',
  },
  public_widget: {
    label: 'Chave Pública + Origem Permitida',
    description: 'Identificado pela publicKey do widget com validação de allowedDomains',
  },
  user_session: {
    label: 'Sessão Autenticada (RBAC)',
    description: 'Cookie de sessão do usuário autenticado com permissão no workspace',
  },
  provider_signature: {
    label: 'Assinatura / Token do Provedor',
    description: 'Verificado por assinatura HMAC, secret de rota ou access-token do provedor',
  },
};
