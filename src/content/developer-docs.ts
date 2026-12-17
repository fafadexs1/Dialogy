import type {
  ApiCategoryDoc,
  DocArticleBlock,
  DocArticleSectionGroup,
} from '../components/developer/docs/types';

type SeedArticle = {
  slug: string;
  sectionGroup: DocArticleSectionGroup;
  title: string;
  summary: string;
  keywords: string;
  sortOrder: number;
  content: DocArticleBlock[];
};

const BASE = '{{BASE_URL}}';

export const SEED_ARTICLES: SeedArticle[] = [
  {
    slug: 'introducao',
    sectionGroup: 'getting_started',
    title: 'Introdução',
    summary:
      'Guia técnico completo para integrar ERPs, CRMs, fluxos de IA, webhooks e canais omnichannel (WhatsApp Cloud/Evolution, Webchat, Telegram, Instagram e Messenger) com a plataforma Dialogy.',
    keywords: 'introducao visao geral base url plataforma dialogy',
    sortOrder: 10,
    content: [
      {
        type: 'cards',
        items: [
          {
            title: 'Primeiros Passos',
            description:
              'Crie seu Agente de Sistema, obtenha o token e envie a primeira mensagem em minutos.',
            href: '#primeiros-passos',
            linkLabel: 'Começar agora',
          },
          {
            title: 'Modelos de Autenticação',
            description:
              'Bearer token de Agente de Sistema, tokens Nexus com HMAC, sessões Webchat e RBAC.',
            href: '#autenticacao',
            linkLabel: 'Ver autenticação',
          },
          {
            title: 'Mensagens, Listas & Templates',
            description:
              'Dispare texto, mídia base64, botões Pix, listas interativas e templates Meta aprovados.',
            href: '#api-mensagens',
            linkLabel: 'Explorar endpoints',
          },
          {
            title: 'Webhooks & Nexus',
            description:
              'Receba eventos message.created e dispare fluxos publicados no Nexus.',
            href: '#webhooks-saida',
            linkLabel: 'Ver payload e eventos',
          },
        ],
      },
    ],
  },
  {
    slug: 'autenticacao',
    sectionGroup: 'getting_started',
    title: 'Autenticação',
    summary:
      'A plataforma utiliza quatro esquemas de autenticação distintos, sempre isolados por workspace.',
    keywords: 'autenticacao bearer token system agent nexus hmac webchat rbac seguranca',
    sortOrder: 20,
    content: [
      {
        type: 'cards',
        items: [
          {
            title: '1. Agente de Sistema (API Principal)',
            description:
              'Usado em /api/agent/* e /api/teams/*/status. Envie o token gerado no painel do workspace em Configurações → Agentes de Sistema.',
            codeLabel: 'Header',
            code: 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT',
          },
          {
            title: '2. Token na URL / SGP (Sistemas Legados)',
            description:
              'Sistemas sem suporte a headers podem usar POST/GET /api/hooks/{token} ou enviar ?token= / body.token em /api/agent/send.',
            codeLabel: 'URL',
            code: `${BASE}/api/hooks/TOKEN_DO_SYSTEM_AGENT`,
          },
          {
            title: '3. Webhooks Nexus (+ HMAC opcional)',
            description:
              'Endpoints /api/nexus/webhooks/* aceitam Authorization: Bearer ou x-nexus-key. Se o nó tiver credencial de assinatura, envie também o header HMAC configurado (ex: x-signature).',
            codeLabel: 'Header',
            code: 'x-nexus-key: NEXUS_WEBHOOK_TOKEN',
          },
          {
            title: '4. Sessão Webchat & Sessão de Usuário',
            description:
              'O Webchat autentica visitantes com Bearer sessionToken emitido na criação da sessão. Rotas de painel como /api/campaigns exigem sessão autenticada e permissão RBAC (campaigns:manage).',
            codeLabel: 'Webchat Header',
            code: 'Authorization: Bearer SESSION_TOKEN',
          },
        ],
      },
    ],
  },
  {
    slug: 'primeiros-passos',
    sectionGroup: 'getting_started',
    title: 'Primeiros Passos',
    summary: 'Coloque sua primeira integração no ar em quatro etapas simples.',
    keywords: 'inicio rapido quickstart token primeira mensagem webhook',
    sortOrder: 30,
    content: [
      {
        type: 'steps',
        items: [
          {
            step: '01',
            title: 'Crie um Agente de Sistema',
            text: 'No painel do Dialogy, acesse o workspace desejado, crie um Agente de Sistema ativo e copie seu Token Bearer.',
          },
          {
            step: '02',
            title: 'Confirme a instância conectada',
            text: 'Verifique o instanceName da sua conexão WhatsApp (ex: zap7) e, para templates, consulte GET /api/agent/templates.',
          },
          {
            step: '03',
            title: 'Envie sua primeira mensagem',
            text: 'Dispare um POST para /api/agent/messages informando chatId ou phoneNumber. O contato e o chat são resolvidos automaticamente.',
          },
          {
            step: '04',
            title: 'Receba eventos no seu backend',
            text: 'Configure a URL de Webhook no workspace para receber eventos message.created em tempo real com todos os dados do contato e CRM.',
          },
        ],
      },
      {
        type: 'code',
        label: 'Exemplo rápido — Enviar mensagem',
        code: `curl --request POST '${BASE}/api/agent/messages' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "phoneNumber": "5511999998888",
    "instance": "zap7",
    "content": "Olá! Primeira mensagem enviada pela API do Dialogy."
  }'`,
      },
    ],
  },
  {
    slug: 'codigos-de-erro',
    sectionGroup: 'getting_started',
    title: 'Códigos HTTP, Idempotência & Limites',
    summary:
      'Para evitar operações duplicadas em retentativas de rede, envie o header Idempotency-Key nas rotas de transferência (/transfer e /transfer-auto) e x-nexus-event-id nos webhooks do Nexus. Webhooks Nexus aceitam no máximo 1 MB por requisição e execuções síncronas respeitam janela configurável de até 20s.',
    keywords: 'erros status http idempotency-key limites rate limit 409 429 413',
    sortOrder: 40,
    content: [
      {
        type: 'table',
        columns: ['Status', 'Significado', 'Como tratar'],
        highlightFirstColumn: 'status',
        rows: [
          [
            '200 OK',
            'Requisição processada com sucesso ou execução síncrona finalizada.',
            'Leia os campos retornados no JSON de resposta.',
          ],
          [
            '201 Created',
            'Recurso criado com sucesso (ex: sessão de webchat ou mensagem registrada).',
            'Armazene o identificador e token de sessão retornados quando aplicável.',
          ],
          [
            '202 Accepted',
            'Workflow ou evento aceito para processamento assíncrono em fila.',
            'Consulte o statusUrl retornado (ou header Location) para acompanhar a execução.',
          ],
          [
            '400 Bad Request',
            'JSON inválido, parâmetros obrigatórios ausentes ou valores fora do formato esperado.',
            'Corrija o payload conforme a tabela de parâmetros do endpoint.',
          ],
          [
            '401 Unauthorized',
            'Token ausente, sessão expirada ou assinatura HMAC inválida/expirada.',
            'Verifique o header Authorization, x-nexus-key ou assinatura da requisição.',
          ],
          [
            '402 Payment Required',
            'Limite mensal de chats do plano atingido no workspace.',
            'Verifique o plano e a franquia mensal do workspace no painel de cobrança.',
          ],
          [
            '403 Forbidden',
            'Token inválido, agente desativado, origem não permitida ou ausência de permissão.',
            'Confirme se o Agente de Sistema está ativo, no workspace correto, ou valide allowedDomains.',
          ],
          [
            '404 Not Found',
            'Chat, contato, equipe, widget, workflow ou integração não encontrados no workspace.',
            'Valide os UUIDs e confirme que o recurso pertence ao workspace do token.',
          ],
          [
            '405 Method Not Allowed',
            'Método HTTP diferente do configurado no gatilho do webhook Nexus.',
            'Consulte o header Allow retornado e envie com o método configurado no fluxo.',
          ],
          [
            '409 Conflict',
            'Conflito operacional (equipe indisponível, fora do expediente, telefone duplicado ou fluxo sem webhook).',
            'Leia reason/error no corpo da resposta antes de tentar novamente.',
          ],
          [
            '413 Payload Too Large',
            'Corpo da requisição excede o limite de 1 MB (webhooks Nexus).',
            'Reduza o payload ou envie referências/URLs de arquivos em vez de binários inline.',
          ],
          [
            '429 Too Many Requests',
            'Limite de taxa (rate limit) atingido na sessão do webchat.',
            'Aplique backoff exponencial antes de reenviar mensagens.',
          ],
          [
            '500 Internal Server Error',
            'Falha interna ou erro devolvido pelo provedor de mensageria conectado.',
            'Verifique os logs do provedor/instância e o payload enviado; use chaves de idempotência ao repetir.',
          ],
        ],
      },
    ],
  },
  {
    slug: 'webhooks-saida',
    sectionGroup: 'webhooks_widget',
    title: 'Webhooks de Saída (Eventos da Plataforma)',
    summary:
      'Sempre que uma mensagem é criada ou entregue em um canal conectado, o Dialogy pode enviar um POST JSON para os webhooks configurados no workspace com o evento message.created. O timeout padrão da entrega é de 8 segundos (configurável via WEBHOOK_TIMEOUT_MS) e todas as tentativas ficam registradas para auditoria na tabela webhook_logs.',
    keywords: 'webhook saida message.created payload evento timeout webhook_logs',
    sortOrder: 50,
    content: [
      {
        type: 'code',
        label: 'Payload message.created',
        code: `{
  "event": "message.created",
  "account": {
    "id": "workspace-uuid",
    "name": "Sua Empresa"
  },
  "conversation": {
    "id": "chat-uuid",
    "status": "atendimentos",
    "channel": "WhatsApp",
    "instance_name": "zap7",
    "instance_type": "cloud",
    "assigned_agent": {
      "id": "agent-uuid",
      "name": "Ana Souza"
    }
  },
  "contact": {
    "id": "contact-uuid",
    "name": "João da Silva",
    "phone_number": "5511999998888",
    "email": "joao@empresa.com.br",
    "avatar_url": "https://...",
    "custom_fields": {
      "CPF": "123.456.789-00",
      "Plano": "Fibra 600MB"
    }
  },
  "message": {
    "id": "message-uuid",
    "content": "Olá, preciso da 2ª via da fatura.",
    "type": "text",
    "from_me": false,
    "created_at": "2026-11-25T15:30:00.000Z",
    "metadata": {}
  }
}`,
      },
    ],
  },
  {
    slug: 'webhooks-entrada',
    sectionGroup: 'webhooks_widget',
    title: 'Webhooks de Entrada & Canais',
    summary:
      'Endpoints públicos usados por provedores externos para entregar mensagens, notificações de pagamento e eventos de rastreamento para dentro da plataforma.',
    keywords: 'webhook entrada evolution meta whatsapp instagram messenger telegram asaas stripe mercadolivre',
    sortOrder: 60,
    content: [
      {
        type: 'table',
        columns: ['Provedor', 'Rota', 'Verificação', 'Função'],
        highlightFirstColumn: 'mono',
        rows: [
          [
            'WhatsApp (Evolution API)',
            'POST /api/webhooks/evolution/{instanceName}',
            'Instância registrada no workspace + validação de payload Evolution',
            'Recebe mensagens, confirmações de entrega (ACK) e eventos de conexão das instâncias Baileys/Cloud.',
          ],
          [
            'Meta WhatsApp Cloud API',
            'GET / POST /api/webhooks/meta/whatsapp',
            'hub.verify_token (GET) + assinatura HMAC-SHA256 em x-hub-signature-256 (POST)',
            'Endpoint oficial de verificação e ingestão direta de mensagens e status da Meta.',
          ],
          [
            'Meta Instagram & Messenger',
            'GET / POST /api/webhooks/meta/instagram e /api/webhooks/meta/messenger',
            'hub.verify_token (GET) + assinatura x-hub-signature-256 (POST)',
            'Recebe mensagens diretas do Instagram Direct e Facebook Messenger conectados.',
          ],
          [
            'Telegram Bot API',
            'POST /api/webhooks/telegram/{webhookKey}',
            'Chave secreta webhookKey exclusiva da instância Telegram',
            'Recebe updates de texto, foto, documento, vídeo, áudio, voz e sticker.',
          ],
          [
            'Asaas Pagamentos',
            'POST /api/webhooks/asaas',
            'Comparação em tempo constante do header asaas-access-token (limite 128 KB)',
            'Sincroniza eventos de cobrança e assinaturas Asaas com o billing da plataforma.',
          ],
          [
            'Stripe Billing',
            'POST /api/webhooks/stripe',
            'Assinatura Stripe-Signature validada via SDK oficial',
            'Processa eventos de assinatura, faturas e checkout Stripe.',
          ],
          [
            'Mercado Livre',
            'POST /api/webhooks/mercadolivre',
            'Payload oficial de notificações Mercado Livre',
            'Ingestão de perguntas, pedidos e mensagens pós-venda de contas conectadas.',
          ],
          [
            'Google Ads → WhatsApp Tracking',
            'GET /t/wpp/{workspaceId}/{instanceName}',
            'Rota pública de redirecionamento rastreado',
            'Captura GCLID/GBRAID/WBRAID/UTMs, gera código único e redireciona para o WhatsApp da instância.',
          ],
        ],
      },
    ],
  },
  {
    slug: 'widget-embed',
    sectionGroup: 'webhooks_widget',
    title: 'Widget de Webchat (Script Embed)',
    summary:
      'Incorpore o atendimento do Dialogy em qualquer site adicionando a tag abaixo antes do </body>. O script injeta um botão flutuante e um iframe isolado que carrega a configuração do widget e respeita allowedDomains.',
    keywords: 'widget.js embed iframe postmessage site publickey',
    sortOrder: 70,
    content: [
      {
        type: 'code',
        label: 'HTML Embed',
        code: `<script
  src="${BASE}/widget.js"
  data-widget-id="SUA_PUBLIC_KEY_DO_WIDGET"
  async
></script>`,
      },
      {
        type: 'list',
        title: 'Eventos window.postMessage suportados',
        items: [
          {
            label: 'dialogy:webchat:config',
            description:
              'Aplica primaryColor e position (left | right) dinamicamente no botão flutuante.',
          },
          {
            label: 'dialogy:webchat:close',
            description:
              'Fecha o iframe do widget a partir do interior da janela de chat.',
          },
        ],
      },
    ],
  },
  {
    slug: 'guias-especializados',
    sectionGroup: 'guides',
    title: 'Guias Especializados da Plataforma',
    summary:
      'Tutoriais aprofundados de rastreamento, arquitetura de mensagens em tempo real e distribuição inteligente.',
    keywords: 'guias google ads conversoes arquitetura balanceamento carga',
    sortOrder: 80,
    content: [
      {
        type: 'guide_links',
        items: [
          {
            href: '/developer/docs/google-ads-whatsapp',
            title: 'Google Ads + WhatsApp',
            description:
              'Capture GCLID/GBRAID/WBRAID, gere códigos de rastreio e atribua conversões reais.',
          },
          {
            href: '/developer/docs/conversions',
            title: 'Tutorial de Conversões',
            description:
              'Configure funil em 3 etapas e exporte conversões offline para o Google Ads.',
          },
          {
            href: '/developer/docs/architecture',
            title: 'Arquitetura da Plataforma',
            description:
              'Entenda ingestão por webhooks, PostgreSQL/Realtime, workers e isolamento RLS.',
          },
          {
            href: '/developer/docs/load-balancing',
            title: 'Balanceamento de Carga',
            description:
              'Veja como a distribuição por oportunidades aloca conversas entre equipes e agentes.',
          },
        ],
      },
    ],
  },
];

export const SEED_CATEGORIES: ApiCategoryDoc[] = [
  {
    id: 'api-mensagens',
    title: 'Mensagens, Mídia & Templates',
    badge: 'Agente de Sistema',
    description:
      'Endpoints para envio de mensagens de texto, arquivos de mídia, listas interativas, botões, templates aprovados da Meta e integrações legadas no padrão SGP.',
    endpoints: [
      {
        id: 'post-agent-messages',
        method: 'POST',
        path: '/api/agent/messages',
        title: 'Enviar mensagem, mídia, lista ou botões',
        summary:
          'Endpoint principal para envio outbound via Agente de Sistema. Aceita chatId direto ou resolve/cria contato e conversa automaticamente a partir de phoneNumber.',
        auth: 'system_agent',
        tags: ['mensagens', 'texto', 'mídia', 'lista', 'botões', 'pix', 'whatsapp'],
        params: [
          {
            name: 'Authorization',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Bearer token do Agente de Sistema ativo no workspace.',
          },
          {
            name: 'type',
            in: 'body',
            type: "'text' | 'list' | 'buttons'",
            required: false,
            description: 'Tipo do envio. Padrão: "text" (também usado quando media[] é enviado).',
          },
          {
            name: 'chatId',
            in: 'body',
            type: 'string (UUID)',
            required: false,
            description: 'ID da conversa existente no workspace. Obrigatório se phoneNumber não for informado.',
          },
          {
            name: 'phoneNumber',
            in: 'body',
            type: 'string',
            required: false,
            description:
              'Número ou JID do destinatário (ex: 5511999998888 ou 5511999998888@s.whatsapp.net). Resolve ou cria contato/chat.',
          },
          {
            name: 'instance',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Nome da instância WhatsApp (ex: zap7). Obrigatório para type "list" e "buttons".',
          },
          {
            name: 'content',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Texto da mensagem ou legenda (caption) quando media[] estiver presente.',
          },
          {
            name: 'skipUserSignature',
            in: 'body',
            type: 'boolean',
            required: false,
            description: 'Quando true, omite a assinatura automática do agente no texto enviado.',
          },
          {
            name: 'media',
            in: 'body',
            type: 'MediaFilePayload[]',
            required: false,
            description:
              'Lista de anexos com base64, mimetype, filename e mediatype (image | video | document | audio).',
          },
          {
            name: 'list',
            in: 'body',
            type: 'object',
            required: false,
            description:
              'Configuração de lista interativa (buttonText, sections[{ title, rows[{ title, description?, rowId }] }], title?, description?, footerText?).',
          },
          {
            name: 'buttons',
            in: 'body',
            type: 'ButtonItem[]',
            required: false,
            description:
              'Botões interativos (type: reply | copy | url | call | pix). Use com title, description?, footer?, thumbnailUrl?.',
          },
        ],
        examples: [
          {
            label: 'cURL (Texto)',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/messages' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "phoneNumber": "5511999998888",
    "instance": "zap7",
    "content": "Olá! Seu atendimento foi atualizado com sucesso."
  }'`,
          },
          {
            label: 'JSON (Mídia Base64)',
            language: 'json',
            code: `{
  "chatId": "8f1d2c3b-4a5e-6f70-8192-aabbccddeeff",
  "instance": "zap7",
  "content": "Segue o boleto atualizado em anexo.",
  "media": [
    {
      "base64": "JVBERi0xLjQKJ...",
      "mimetype": "application/pdf",
      "filename": "fatura-maio.pdf",
      "mediatype": "document"
    }
  ]
}`,
          },
          {
            label: 'JSON (Lista Interativa)',
            language: 'json',
            code: `{
  "type": "list",
  "phoneNumber": "5511999998888",
  "instance": "zap7",
  "list": {
    "title": "Autoatendimento",
    "description": "Escolha uma das opções abaixo para continuar:",
    "buttonText": "Ver opções",
    "footerText": "Dialogy Atendimento",
    "sections": [
      {
        "title": "Financeiro",
        "rows": [
          { "title": "2ª via de fatura", "description": "Receber boleto ou Pix", "rowId": "opt_fatura" },
          { "title": "Desbloqueio em confiança", "rowId": "opt_desbloqueio" }
        ]
      }
    ]
  }
}`,
          },
          {
            label: 'JSON (Botões + Pix)',
            language: 'json',
            code: `{
  "type": "buttons",
  "phoneNumber": "5511999998888",
  "instance": "zap7",
  "title": "Pagamento pendente",
  "description": "Selecione como deseja concluir o pagamento:",
  "footer": "Atendimento automático",
  "buttons": [
    { "type": "reply", "displayText": "Já paguei", "id": "btn_paid" },
    { "type": "url", "displayText": "Abrir portal", "url": "https://cliente.suaempresa.com.br" },
    {
      "type": "pix",
      "displayText": "Copiar chave Pix",
      "currency": "BRL",
      "name": "Sua Empresa LTDA",
      "keyType": "cnpj",
      "key": "00000000000191"
    }
  ]
}`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Sucesso (Texto / Mídia)',
            description: 'Mensagem aceita e enfileirada/enviada ao canal.',
            body: `{
  "success": true,
  "message": "Message sent successfully."
}`,
          },
          {
            status: 200,
            label: 'Sucesso (Lista / Botões)',
            description: 'Lista ou botões enviados com sucesso.',
            body: `{
  "success": true,
  "message": "List sent successfully.",
  "chatId": "8f1d2c3b-4a5e-6f70-8192-aabbccddeeff",
  "apiResponse": { "key": { "id": "BAE5..." } }
}`,
          },
          {
            status: 400,
            label: 'Parâmetros inválidos',
            description: 'Falta chatId/phoneNumber, content/media ou instance para lista/botões.',
            body: `{ "error": "Either chatId or phoneNumber is required." }`,
          },
          {
            status: 403,
            label: 'Token inválido ou agente inativo',
            description: 'O token não existe ou o Agente de Sistema está desativado.',
            body: `{ "error": "Invalid token." }`,
          },
          {
            status: 404,
            label: 'Chat não encontrado',
            description: 'O chatId informado não pertence ao workspace do agente.',
            body: `{ "error": "Chat not found in the agent workspace." }`,
          },
        ],
        notes: [
          {
            type: 'tip',
            text: 'Quando phoneNumber é informado sem chatId, a API busca um chat aberto (gerais/atendimentos), reutiliza o último encerrado se não houver aberto, ou cria um novo chat respeitando o limite mensal do plano.',
          },
        ],
      },
      {
        id: 'post-agent-send',
        method: 'POST',
        path: '/api/agent/send',
        title: 'Enviar mensagem multi-formato e SGP',
        summary:
          'Endpoint unificado compatível com payloads padrão Dialogy (text, media, template, list) e payloads no formato SGP (to, instance, token, message, is_hsm).',
        auth: 'system_agent_or_url',
        authNote: 'Aceita Authorization: Bearer <TOKEN>, query string ?token=<TOKEN> ou campo token no corpo JSON.',
        tags: ['send', 'sgp', 'template', 'list', 'media', 'hsm'],
        params: [
          {
            name: 'Authorization / token',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Token via Bearer header, ?token= na URL ou campo "token" no JSON.',
          },
          {
            name: 'type',
            in: 'body',
            type: "'text' | 'media' | 'template' | 'list'",
            required: false,
            description: 'Tipo da mensagem no formato nativo. Para SGP, adaptado automaticamente.',
          },
          {
            name: 'phoneNumber / to',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Número de destino (formato nativo) ou "to" (formato SGP). Obrigatório se chatId não for informado.',
          },
          {
            name: 'instance',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Nome da instância WhatsApp. Obrigatório para type "template" e "list".',
          },
          {
            name: 'template',
            in: 'body',
            type: '{ name, language, components, renderedContent? }',
            required: false,
            description: 'Objeto do template Meta quando type="template".',
          },
        ],
        examples: [
          {
            label: 'cURL (Template via /send)',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/send' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "type": "template",
    "phoneNumber": "5561995215930",
    "instance": "zap7",
    "template": {
      "name": "aviso_vencimento",
      "language": "pt_BR",
      "components": [
        {
          "type": "body",
          "parameters": [
            { "type": "text", "text": "Maria Silva" },
            { "type": "text", "text": "10/06/2026" }
          ]
        }
      ]
    }
  }'`,
          },
          {
            label: 'JSON (Formato SGP)',
            language: 'json',
            code: `{
  "token": "TOKEN_DO_SYSTEM_AGENT",
  "instance": "zap7",
  "to": "5561995215930",
  "message": "Olá! Sua conexão foi normalizada.",
  "is_hsm": 0
}`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Enviado',
            description: 'Mensagem, lista ou template processado com sucesso.',
            body: `{ "success": true, "message": "Message sent successfully." }`,
          },
          {
            status: 400,
            label: 'Payload inválido',
            description: 'Campos obrigatórios ausentes para o tipo escolhido.',
            body: `{ "error": "Template object is required for type \\"template\\"." }`,
          },
        ],
      },
      {
        id: 'any-hooks-token',
        method: 'ANY',
        path: '/api/hooks/{token}',
        title: 'Webhook de disparo direto com token na URL (GET / POST)',
        summary:
          'Atalho compatível com ERPs e sistemas legados (como SGP) que não permitem configurar headers de autenticação. Aceita POST (JSON) e GET (query parameters).',
        auth: 'system_agent_or_url',
        authNote: 'O próprio {token} da rota identifica e autentica o Agente de Sistema.',
        tags: ['hooks', 'erp', 'sgp', 'get', 'post', 'webhook'],
        params: [
          {
            name: 'token',
            in: 'path',
            type: 'string',
            required: true,
            description: 'Token ativo do Agente de Sistema.',
          },
          {
            name: 'phoneNumber / chatId / content / type',
            in: 'body',
            type: 'object | query',
            required: false,
            description:
              'Aceita os mesmos parâmetros de /api/agent/send no body JSON (POST) ou como query params (GET).',
          },
        ],
        examples: [
          {
            label: 'cURL (POST)',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/hooks/TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "phoneNumber": "5511999998888",
    "instance": "zap7",
    "content": "Disparo automático via /api/hooks."
  }'`,
          },
          {
            label: 'cURL (GET)',
            language: 'bash',
            code: `curl --get '${BASE}/api/hooks/TOKEN_DO_SYSTEM_AGENT' \\
  --data-urlencode 'phoneNumber=5511999998888' \\
  --data-urlencode 'instance=zap7' \\
  --data-urlencode 'content=Olá via GET hook!'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Enviado',
            description: 'Requisição processada com sucesso.',
            body: `{ "success": true, "message": "Message sent successfully." }`,
          },
          {
            status: 403,
            label: 'Token inválido ou inativo',
            description: 'Token não encontrado ou agente desativado.',
            body: `{ "error": "Invalid token." }`,
          },
        ],
      },
      {
        id: 'get-agent-templates',
        method: 'GET',
        path: '/api/agent/templates',
        title: 'Listar templates WhatsApp Cloud',
        summary:
          'Retorna os templates sincronizados de todas as instâncias WhatsApp Cloud (wa_cloud) conectadas ao workspace do agente.',
        auth: 'system_agent',
        tags: ['templates', 'whatsapp cloud', 'meta'],
        params: [
          {
            name: 'Authorization',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Bearer token do Agente de Sistema.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/agent/templates' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Lista de templates',
            description: 'Inclui quantidade calculada de variáveis posicionais no BODY.',
            body: `{
  "templates": [
    {
      "instanceName": "zap7",
      "name": "fatura_velpro_clientes_2026_maio",
      "language": "pt_BR",
      "status": "APPROVED",
      "bodyText": "Olá {{1}}, sua fatura {{2}} vence em {{3}}.",
      "bodyParameterCount": 3
    }
  ]
}`,
          },
        ],
      },
      {
        id: 'post-agent-templates-send',
        method: 'POST',
        path: '/api/agent/templates/send',
        title: 'Enviar template aprovado da Meta',
        summary:
          'Envia templates aprovados pelo WhatsApp Cloud API conectado na Dialogy. Valida o token, resolve ou cria o contato/chat e repassa os componentes para a Evolution API.',
        auth: 'system_agent',
        tags: ['templates', 'whatsapp', 'meta', 'order_details', 'pix', 'fatura'],
        params: [
          {
            name: 'Authorization',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Bearer token do Agente de Sistema ativo.',
          },
          {
            name: 'numberid',
            in: 'body',
            type: 'string',
            required: true,
            description: 'Número do destinatário com DDI e DDD. Ex: 5561995215930.',
          },
          {
            name: 'instanceName',
            in: 'body',
            type: 'string',
            required: true,
            description: 'Nome da instância WhatsApp Cloud conectada ao workspace. Ex: zap7.',
          },
          {
            name: 'name',
            in: 'body',
            type: 'string',
            required: true,
            description: 'Nome exato do template aprovado na Meta.',
          },
          {
            name: 'language',
            in: 'body',
            type: 'string',
            required: true,
            description: 'Código do idioma do template. Ex: pt_BR.',
          },
          {
            name: 'components',
            in: 'body',
            type: 'array',
            required: true,
            description: 'Componentes no formato Evolution/Meta: header, body e button.',
          },
          {
            name: 'renderedContent',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Texto renderizado opcional para registro legível no histórico do chat.',
          },
        ],
        examples: [
          {
            label: 'Template Simples (BODY)',
            language: 'json',
            code: `{
  "numberid": "5561995215930",
  "instanceName": "zap7",
  "name": "nome_do_template_aprovado",
  "language": "pt_BR",
  "components": [
    {
      "type": "body",
      "parameters": [
        { "type": "text", "text": "Primeira variável" },
        { "type": "text", "text": "Segunda variável" }
      ]
    }
  ]
}`,
          },
          {
            label: 'cURL (ORDER_DETAILS + Pix)',
            language: 'bash',
            code: `curl --location '${BASE}/api/agent/templates/send' \\
  --header 'Content-Type: application/json' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --data '{
    "numberid": "5561995215930",
    "instanceName": "zap7",
    "name": "fatura_velpro_clientes_2026_maio",
    "language": "pt_BR",
    "components": [
      {
        "type": "header",
        "parameters": [
          {
            "type": "image",
            "image": {
              "link": "https://velpro.net.br/uploads/site-assets/public/company-logo.png"
            }
          }
        ]
      },
      {
        "type": "body",
        "parameters": [
          { "type": "text", "text": "Nome do Cliente" },
          { "type": "text", "text": "123456" },
          { "type": "text", "text": "31/05/2026" },
          { "type": "text", "text": "99,90" },
          { "type": "text", "text": "78910" }
        ]
      },
      {
        "type": "button",
        "sub_type": "order_details",
        "index": 0,
        "parameters": [
          {
            "type": "action",
            "action": {
              "order_details": {
                "reference_id": "fatura_123456_78910",
                "type": "digital-goods",
                "payment_type": "br",
                "payment_settings": [
                  {
                    "type": "pix_dynamic_code",
                    "pix_dynamic_code": {
                      "code": "00020101021226860014br.gov.bcb.pix...",
                      "merchant_name": "VELPRO TELECOM",
                      "key": "00000000000000",
                      "key_type": "CNPJ"
                    }
                  }
                ],
                "currency": "BRL",
                "total_amount": { "value": 9990, "offset": 100 },
                "order": {
                  "status": "pending",
                  "items": [
                    {
                      "retailer_id": "fatura_123456",
                      "name": "Fatura 123456",
                      "amount": { "value": 9990, "offset": 100 },
                      "quantity": 1
                    }
                  ],
                  "subtotal": { "value": 9990, "offset": 100 },
                  "tax": { "value": 0, "offset": 100 }
                }
              }
            }
          }
        ]
      }
    ]
  }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Template aceito',
            description: 'Aceito pela Evolution/WhatsApp Cloud. Status inicial costuma retornar PENDING.',
            body: `{
  "success": true,
  "message": "Template sent successfully.",
  "apiResponse": {
    "key": {
      "fromMe": true,
      "id": "wamid...",
      "remoteJid": "5561995215930@s.whatsapp.net"
    },
    "status": "PENDING"
  }
}`,
          },
          {
            status: 400,
            label: 'Campos ausentes ou componentes inválidos',
            description: 'Tentativas com componentes inválidos são registradas como falha na conversa.',
            body: `{ "error": "Missing required fields: numberid, instanceName, name, language." }`,
          },
        ],
        notes: [
          {
            type: 'warning',
            text: 'O template precisa estar aprovado na Meta e disponível na instância informada. Se tiver HEADER IMAGE, envie header com URL pública HTTPS válida.',
          },
          {
            type: 'warning',
            text: 'Valores em order_details usam centavos com offset 100 (ex: R$ 99,90 = value: 9990, offset: 100). Divergências entre total_amount, subtotal, itens e o código Pix impedem o envio.',
          },
        ],
      },
      {
        id: 'post-agent-response-deprecated',
        method: 'POST',
        path: '/api/agent-response',
        title: 'Resposta legada em texto',
        summary: 'Endpoint legado que aceita apenas chatId e content em texto simples.',
        auth: 'system_agent',
        deprecated: true,
        deprecatedNote: 'Use POST /api/agent/messages. Este endpoint será removido em versão futura.',
        tags: ['deprecated', 'legado'],
        params: [
          {
            name: 'chatId',
            in: 'body',
            type: 'string (UUID)',
            required: true,
            description: 'ID da conversa no workspace do agente.',
          },
          {
            name: 'content',
            in: 'body',
            type: 'string',
            required: true,
            description: 'Conteúdo da mensagem em texto.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent-response' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{ "chatId": "UUID_DO_CHAT", "content": "Resposta de texto" }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Enviado',
            description: 'Mensagem enviada com sucesso.',
            body: `{ "success": true, "message": "Message sent successfully." }`,
          },
        ],
      },
    ],
  },
  {
    id: 'api-conversas',
    title: 'Conversas, Transferências, IA & Equipes',
    badge: 'Orquestração',
    description:
      'Endpoints para listar destinos de transferência, rotear chats para equipes/agentes/IA com idempotência, gerenciar tags da conversa, encerrar atendimentos e checar horário de expediente.',
    endpoints: [
      {
        id: 'get-agent-transfer-targets',
        method: 'GET',
        path: '/api/agent/transfer-targets',
        title: 'Listar equipes e atendentes de IA disponíveis',
        summary:
          'Retorna todas as equipes e Agentes Inteligentes (intelligent_attendant) ativos no workspace para uso em fluxos de transferência.',
        auth: 'system_agent',
        tags: ['equipes', 'ia', 'transferência'],
        params: [
          {
            name: 'Authorization',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Bearer token do Agente de Sistema.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/agent/transfer-targets' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Destinos disponíveis',
            description: 'Lista ordenada alfabeticamente por nome.',
            body: `{
  "workspace": { "id": "ws-uuid", "name": "Minha Empresa" },
  "teams": [
    { "id": "team-uuid-1", "name": "Suporte Nível 1" },
    { "id": "team-uuid-2", "name": "Financeiro" }
  ],
  "intelligentAgents": [
    { "id": "agent-uuid-1", "name": "Lia - Triagem IA" }
  ]
}`,
          },
        ],
      },
      {
        id: 'post-chat-transfer',
        method: 'POST',
        path: '/api/agent/chats/{chatId}/transfer',
        title: 'Transferir conversa para equipe ou agente',
        summary:
          'Transfere o chat para uma equipe (com balanceamento de carga automático entre membros online) ou diretamente para um agente específico.',
        auth: 'system_agent',
        tags: ['transferência', 'balanceamento', 'idempotência'],
        params: [
          {
            name: 'chatId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID da conversa a transferir.',
          },
          {
            name: 'Idempotency-Key',
            in: 'header',
            type: 'string',
            required: false,
            description: 'Chave única para evitar transferências duplicadas em retries.',
          },
          {
            name: 'teamId',
            in: 'body',
            type: 'string (UUID)',
            required: false,
            description: 'ID da equipe de destino. Obrigatório se agentId não for enviado.',
          },
          {
            name: 'agentId',
            in: 'body',
            type: 'string (UUID)',
            required: false,
            description: 'ID do agente humano de destino. Obrigatório se teamId não for enviado.',
          },
          {
            name: 'operationId',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Alternativa ao header Idempotency-Key.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/chats/CHAT_UUID/transfer' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Idempotency-Key: trf-2026-0001' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "teamId": "TEAM_UUID"
  }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Transferido',
            description: 'Conversa atribuída conforme política de balanceamento.',
            body: `{
  "success": true,
  "message": "Chat transferred successfully.",
  "operationId": "trf-2026-0001",
  "outcome": "transferred",
  "assignedAgent": { "id": "user-uuid", "name": "Ana Souza" }
}`,
          },
          {
            status: 409,
            label: 'Conflito / Indisponibilidade',
            description: 'Equipe fora do expediente, sem agentes online ou conflito de estado.',
            body: `{
  "success": false,
  "error": "Nenhum agente disponível na equipe.",
  "reason": "no_online_agents"
}`,
          },
        ],
      },
      {
        id: 'post-chat-transfer-auto',
        method: 'POST',
        path: '/api/agent/chats/{chatId}/transfer-auto',
        title: 'Transferência automática inteligente entre equipes',
        summary:
          'Classifica todas as equipes aptas no momento (membros online, dentro do expediente, distribuição ativa) da menor para a maior carga e atribui usando o alocador atômico.',
        auth: 'system_agent',
        tags: ['transfer-auto', 'balanceamento', 'filas', 'idempotência'],
        params: [
          {
            name: 'chatId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID da conversa a distribuir.',
          },
          {
            name: 'Idempotency-Key',
            in: 'header',
            type: 'string',
            required: false,
            description: 'Chave idempotente para garantir o mesmo resultado em reenvios.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/chats/CHAT_UUID/transfer-auto' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Idempotency-Key: auto-2026-0001'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Distribuído com sucesso',
            description: 'Retorna equipe selecionada e agente atribuído.',
            body: `{
  "success": true,
  "message": "Chat transferido com sucesso.",
  "operationId": "auto-2026-0001",
  "outcome": "transferred",
  "teamId": "team-uuid",
  "teamName": "Suporte Nível 1",
  "agentId": "user-uuid",
  "agentName": "Carlos Lima"
}`,
          },
          {
            status: 409,
            label: 'Nenhuma equipe elegível',
            description: 'Nenhuma equipe possui agentes online dentro do expediente no momento.',
            body: `{
  "success": false,
  "error": "Nenhuma equipe pode receber o atendimento agora. Verifique se há agentes online, dentro do expediente e com distribuição ativa."
}`,
          },
        ],
      },
      {
        id: 'post-chat-transfer-to-ai',
        method: 'POST',
        path: '/api/agent/chats/{chatId}/transfer-to-ai',
        title: 'Transferir conversa para Atendente Inteligente (IA)',
        summary:
          'Entrega a conversa para um Agente de Sistema do tipo intelligent_attendant com Autopilot ativo.',
        auth: 'system_agent',
        tags: ['ia', 'autopilot', 'transferência'],
        params: [
          {
            name: 'chatId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID da conversa.',
          },
          {
            name: 'systemAgentId',
            in: 'body',
            type: 'string (UUID)',
            required: true,
            description: 'ID do atendente inteligente (consultável em GET /api/agent/transfer-targets).',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/chats/CHAT_UUID/transfer-to-ai' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{ "systemAgentId": "AI_AGENT_UUID" }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Transferido para IA',
            description: 'Atendente inteligente assumiu a conversa.',
            body: `{
  "success": true,
  "message": "Chat transferred to intelligent attendant.",
  "chat": { "id": "CHAT_UUID", "is_autopilot_active": true }
}`,
          },
          {
            status: 400,
            label: 'Falha na transferência',
            description: 'systemAgentId ausente ou incompatível.',
            body: `{ "success": false, "error": "systemAgentId is required." }`,
          },
        ],
      },
      {
        id: 'post-agent-chats-close',
        method: 'POST',
        path: '/api/agent/chats/close',
        title: 'Encerrar atendimento',
        summary:
          'Move a conversa para "encerrados", desativa Autopilot/Copilot, grava tag de motivo e notas, atualiza memória de casos de IA e dispara a mensagem de encerramento do workspace (se configurada).',
        auth: 'system_agent',
        tags: ['encerrar', 'close', 'atendimento'],
        params: [
          {
            name: 'chatId',
            in: 'body',
            type: 'string (UUID)',
            required: true,
            description: 'ID da conversa a ser encerrada.',
          },
          {
            name: 'reasonTagId',
            in: 'body',
            type: 'string (UUID)',
            required: false,
            description: 'ID da tag de motivo de encerramento pertencente ao workspace.',
          },
          {
            name: 'notes',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Observações internas de encerramento.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/chats/close' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "chatId": "CHAT_UUID",
    "reasonTagId": "TAG_UUID",
    "notes": "Solicitação concluída via integração ERP."
  }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Encerrado',
            description: 'Conversa encerrada com sucesso.',
            body: `{ "success": true, "message": "Chat closed successfully." }`,
          },
          {
            status: 400,
            label: 'Motivo inválido',
            description: 'reasonTagId não pertence ao workspace.',
            body: `{ "error": "Invalid close reason for this workspace." }`,
          },
        ],
      },
      {
        id: 'get-post-chat-tags',
        method: 'POST',
        path: '/api/agent/chats/{chatId}/tags',
        title: 'Consultar ou atualizar tag da conversa (GET / POST)',
        summary:
          'Use GET para ler a tag/cor atual do chat ou POST com tagId (ou null para limpar) para atualizar a classificação do atendimento.',
        auth: 'system_agent',
        tags: ['tags', 'chat'],
        params: [
          {
            name: 'chatId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID da conversa.',
          },
          {
            name: 'tagId',
            in: 'body',
            type: 'string (UUID) | null',
            required: true,
            description: 'UUID da tag do workspace (no POST) ou null para remover a tag atual.',
          },
        ],
        examples: [
          {
            label: 'cURL (POST)',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/chats/CHAT_UUID/tags' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{ "tagId": "TAG_UUID" }'`,
          },
          {
            label: 'cURL (GET)',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/agent/chats/CHAT_UUID/tags' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'GET / POST Sucesso',
            description: 'Retorna status da tag atualizada ou leitura atual.',
            body: `{
  "chatId": "CHAT_UUID",
  "tag": "Financeiro",
  "color": "#2563eb"
}`,
          },
        ],
      },
      {
        id: 'get-team-status',
        method: 'GET',
        path: '/api/teams/{teamId}/status',
        title: 'Verificar horário de funcionamento da equipe',
        summary:
          'Verifica em tempo real se a equipe está aberta considerando o fuso horário do workspace, expediente semanal e exceções de calendário (feriados/plantões).',
        auth: 'system_agent',
        tags: ['equipe', 'horário', 'expediente'],
        params: [
          {
            name: 'teamId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID da equipe no workspace.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/teams/TEAM_UUID/status' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Status da equipe',
            description: 'Indica se está aberta e o motivo calculado.',
            body: `{
  "teamId": "TEAM_UUID",
  "teamName": "Suporte Nível 1",
  "isOpen": true,
  "reason": "open_by_schedule",
  "checkedAt": "2026-11-25T15:30:00.000Z",
  "currentTime": "12:30",
  "timezone": "America/Sao_Paulo"
}`,
          },
        ],
      },
    ],
  },
  {
    id: 'api-crm',
    title: 'CRM, Contatos & Integrações',
    badge: 'Dados & Tags',
    description:
      'Endpoints para leitura e atualização em lote de campos nativos/customizados do CRM, gestão de etiquetas de contatos e leitura de credenciais da integração SGP.',
    endpoints: [
      {
        id: 'get-crm-fields',
        method: 'GET',
        path: '/api/agent/crm-fields',
        title: 'Listar campos do CRM',
        summary:
          'Lista todos os campos nativos do contato (native:name, native:email, native:phone_number_jid, native:address) e todos os campos customizados definidos no workspace (custom:{id}).',
        auth: 'system_agent',
        tags: ['crm', 'campos customizados', 'contatos'],
        params: [
          {
            name: 'Authorization',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Bearer token do Agente de Sistema.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/agent/crm-fields' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Lista de campos',
            description: 'Retorna campos nativos e customizados do workspace.',
            body: `{
  "workspace": { "id": "ws-uuid", "name": "Minha Empresa" },
  "fields": [
    { "key": "native:name", "label": "Nome", "type": "text", "kind": "native" },
    { "key": "native:email", "label": "E-mail", "type": "email", "kind": "native" },
    { "key": "custom:field-uuid", "label": "CPF / CNPJ", "type": "text", "kind": "custom" }
  ]
}`,
          },
        ],
      },
      {
        id: 'patch-crm-fields',
        method: 'PATCH',
        path: '/api/agent/crm-fields',
        title: 'Atualizar campos do contato via chatId',
        summary:
          'Atualiza atomicamente em transação um ou mais campos nativos e/ou customizados do contato associado ao chatId informado.',
        auth: 'system_agent',
        tags: ['crm', 'patch', 'contato'],
        params: [
          {
            name: 'chatId',
            in: 'body',
            type: 'string (UUID)',
            required: true,
            description: 'ID do chat cujo contato será atualizado.',
          },
          {
            name: 'fields',
            in: 'body',
            type: 'Array<{ fieldKey: string; value: unknown }>',
            required: true,
            description: 'Lista de atualizações usando as chaves retornadas em GET /api/agent/crm-fields.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request PATCH '${BASE}/api/agent/crm-fields' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "chatId": "CHAT_UUID",
    "fields": [
      { "fieldKey": "native:name", "value": "João da Silva" },
      { "fieldKey": "native:email", "value": "joao@empresa.com.br" },
      { "fieldKey": "custom:FIELD_UUID", "value": "123.456.789-00" }
    ]
  }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Atualizado',
            description: 'Campos atualizados em transação única.',
            body: `{ "success": true, "contactId": "CONTACT_UUID", "updatedFields": 3 }`,
          },
          {
            status: 409,
            label: 'Telefone duplicado',
            description: 'Outro contato no workspace já utiliza o telefone informado.',
            body: `{ "error": "Já existe outro contato com este telefone." }`,
          },
        ],
      },
      {
        id: 'post-delete-contact-tags',
        method: 'POST',
        path: '/api/agent/contacts/{contactId}/tags',
        title: 'Adicionar ou remover etiquetas de contato (POST / DELETE)',
        summary:
          'Adiciona (POST) ou remove (DELETE) múltiplas tags em lote para um contato pertencente ao workspace do agente.',
        auth: 'system_agent',
        tags: ['contatos', 'tags', 'etiquetas'],
        params: [
          {
            name: 'contactId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID do contato no CRM.',
          },
          {
            name: 'tagIds',
            in: 'body',
            type: 'string[] (UUID[])',
            required: true,
            description: 'Array não vazio com os IDs das tags do workspace.',
          },
        ],
        examples: [
          {
            label: 'cURL (POST - Adicionar)',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/agent/contacts/CONTACT_UUID/tags' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{ "tagIds": ["TAG_UUID_1", "TAG_UUID_2"] }'`,
          },
          {
            label: 'cURL (DELETE - Remover)',
            language: 'bash',
            code: `curl --request DELETE '${BASE}/api/agent/contacts/CONTACT_UUID/tags' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT' \\
  --header 'Content-Type: application/json' \\
  --data '{ "tagIds": ["TAG_UUID_1"] }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Sucesso',
            description: 'Tags aplicadas ou removidas com sucesso.',
            body: `{ "success": true, "message": "Tags added successfully." }`,
          },
        ],
      },
      {
        id: 'get-sgp-config',
        method: 'GET',
        path: '/api/agent/sgp-config',
        title: 'Obter configuração da integração SGP',
        summary:
          'Retorna endpoints de URA e credenciais da integração SGP ativa configurada no workspace do agente.',
        auth: 'system_agent',
        tags: ['sgp', 'provedor', 'erp'],
        params: [
          {
            name: 'Authorization',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Bearer token do Agente de Sistema.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/agent/sgp-config' \\
  --header 'Authorization: Bearer TOKEN_DO_SYSTEM_AGENT'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Configuração SGP',
            description: 'URLs normalizadas e credenciais configuradas.',
            body: `{
  "endpoint": "https://seu-sgp.com.br/api/ura/clientes/",
  "paymentPromiseEndpoint": "https://seu-sgp.com.br/api/ura/liberacaopromessa/",
  "app": "dialogy",
  "token": "SGP_APP_TOKEN"
}`,
          },
          {
            status: 404,
            label: 'Integração incompleta',
            description: 'Integração SGP ausente ou com campos obrigatórios vazios.',
            body: `{ "error": "A integração SGP da workspace está incompleta." }`,
          },
        ],
      },
    ],
  },
  {
    id: 'api-nexus',
    title: 'Automações & Workflows Nexus',
    badge: 'Workflow Engine',
    description:
      'Endpoints públicos de execução de workflows publicados no Nexus, consulta de execuções assíncronas e injeção de eventos externos para retomar fluxos em espera.',
    endpoints: [
      {
        id: 'any-nexus-webhook',
        method: 'ANY',
        path: '/api/nexus/webhooks/{workflowId}',
        title: 'Disparar workflow publicado via Webhook',
        summary:
          'Executa um workflow publicado cujo nó inicial é trigger.webhook. Suporta GET, POST, PUT, PATCH ou DELETE conforme configurado no nó, assinatura HMAC opcional, idempotência e resposta síncrona ou assíncrona.',
        auth: 'nexus_webhook',
        tags: ['nexus', 'workflow', 'webhook', 'hmac', 'automação'],
        params: [
          {
            name: 'workflowId',
            in: 'path',
            type: 'string',
            required: true,
            description: 'ID do workflow publicado no Nexus.',
          },
          {
            name: 'Authorization / x-nexus-key',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Token do webhook publicado via Authorization: Bearer <TOKEN> ou x-nexus-key: <TOKEN>.',
          },
          {
            name: 'x-nexus-event-id',
            in: 'header',
            type: 'string',
            required: false,
            description: 'Chave de idempotência para evitar execuções duplicadas do mesmo evento.',
          },
          {
            name: 'x-signature',
            in: 'header',
            type: 'string',
            required: false,
            description:
              'Assinatura HMAC quando signatureCredentialId estiver configurado no nó (nome do header configurável).',
          },
        ],
        examples: [
          {
            label: 'cURL (POST)',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/nexus/webhooks/WF_ID' \\
  --header 'Authorization: Bearer NEXUS_WEBHOOK_TOKEN' \\
  --header 'x-nexus-event-id: evt_12345' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "customerId": "cust_901",
    "action": "renew_subscription"
  }'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Execução síncrona / legacy concluída',
            description: 'Retorna o resultado terminal do workflow.',
            body: `{
  "executionId": "exec_abc123",
  "status": "completed",
  "output": { "approved": true }
}`,
          },
          {
            status: 202,
            label: 'Execução assíncrona aceita',
            description: 'Retorna header Location e URL para polling do resultado.',
            body: `{
  "executionId": "exec_abc123",
  "status": "accepted",
  "statusUrl": "/api/nexus/webhooks/WF_ID/executions/exec_abc123"
}`,
          },
          {
            status: 405,
            label: 'Método não permitido',
            description: 'O nó trigger.webhook foi configurado para outro método HTTP.',
            body: `{ "error": "Este webhook aceita POST." }`,
          },
          {
            status: 413,
            label: 'Payload maior que 1 MB',
            description: 'O corpo ultrapassou 1.000.000 bytes.',
            body: `{ "error": "Payload excede 1 MB." }`,
          },
        ],
      },
      {
        id: 'get-nexus-execution',
        method: 'GET',
        path: '/api/nexus/webhooks/{workflowId}/executions/{executionId}',
        title: 'Consultar status de execução Nexus',
        summary:
          'Retorna o estado atual da execução (accepted, running, waiting, completed, failed, cancelled) e a saída final quando concluída.',
        auth: 'nexus_webhook',
        tags: ['nexus', 'polling', 'execution'],
        params: [
          {
            name: 'workflowId',
            in: 'path',
            type: 'string',
            required: true,
            description: 'ID do workflow Nexus.',
          },
          {
            name: 'executionId',
            in: 'path',
            type: 'string',
            required: true,
            description: 'ID da execução retornado pelo disparo.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/nexus/webhooks/WF_ID/executions/EXEC_ID' \\
  --header 'x-nexus-key: NEXUS_WEBHOOK_TOKEN'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Status da execução',
            description: 'Cache-Control: no-store aplicado na resposta.',
            body: `{
  "executionId": "exec_abc123",
  "status": "completed",
  "output": { "ticket": "TK-442" }
}`,
          },
        ],
      },
      {
        id: 'post-nexus-events',
        method: 'POST',
        path: '/api/nexus/webhooks/{workflowId}/events',
        title: 'Enviar evento externo para execução em espera',
        summary:
          'Despacha um evento nomeado para retomar uma execução do Nexus que está aguardando callback externo. Deduplicado via eventId.',
        auth: 'nexus_webhook',
        tags: ['nexus', 'callback', 'eventos'],
        params: [
          {
            name: 'executionId',
            in: 'body',
            type: 'string',
            required: true,
            description: 'ID da execução em espera.',
          },
          {
            name: 'eventId',
            in: 'body',
            type: 'string',
            required: true,
            description: 'Identificador único do evento para deduplicação.',
          },
          {
            name: 'name',
            in: 'body',
            type: 'string',
            required: true,
            description: 'Nome do evento esperado pelo nó de espera.',
          },
          {
            name: 'data',
            in: 'body',
            type: 'object',
            required: false,
            description: 'Dados JSON entregues ao fluxo ao retomar.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/nexus/webhooks/WF_ID/events' \\
  --header 'Authorization: Bearer NEXUS_WEBHOOK_TOKEN' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "executionId": "exec_abc123",
    "eventId": "pix_confirmado_991",
    "name": "payment.confirmed",
    "data": { "paidAt": "2026-11-25T12:00:00Z", "amount": 99.9 }
  }'`,
          },
        ],
        responses: [
          {
            status: 202,
            label: 'Evento aceito',
            description: 'Indica se o evento foi gravado ou já havia sido recebido.',
            body: `{ "accepted": true, "duplicate": false }`,
          },
        ],
      },
    ],
  },
  {
    id: 'api-webchat',
    title: 'Webchat Público & Widget',
    badge: 'Canal Web',
    description:
      'API pública utilizada pelo widget de chat embutido em sites externos e clientes customizados para inicializar visitantes, abrir sessões e trocar mensagens.',
    endpoints: [
      {
        id: 'get-webchat-widget',
        method: 'GET',
        path: '/api/webchat/widgets/{publicKey}',
        title: 'Obter configuração pública do widget',
        summary:
          'Retorna título, mensagem de boas-vindas, cor primária, posição e requisitos de formulário, validando o domínio de origem contra allowedDomains.',
        auth: 'public_widget',
        tags: ['webchat', 'widget', 'cors'],
        params: [
          {
            name: 'publicKey',
            in: 'path',
            type: 'string',
            required: true,
            description: 'Chave pública do widget configurado no workspace.',
          },
          {
            name: 'origin',
            in: 'query',
            type: 'string',
            required: false,
            description: 'Origin do site hospedeiro para validação de domínio permitido.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/webchat/widgets/PUBLIC_KEY?origin=https://seusite.com.br'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Configuração do widget',
            description: 'Metadados visuais e regras de captura inicial.',
            body: `{
  "publicKey": "wgt_abc123",
  "name": "Suporte Site",
  "title": "Atendimento Dialogy",
  "welcomeMessage": "Olá! Como podemos ajudar?",
  "primaryColor": "#2563eb",
  "position": "right",
  "requireName": true,
  "requireEmail": false
}`,
          },
          {
            status: 403,
            label: 'Origem não autorizada',
            description: 'Domínio fora da lista allowedDomains do widget.',
            body: `{ "error": "origin_not_allowed" }`,
          },
        ],
      },
      {
        id: 'post-webchat-session',
        method: 'POST',
        path: '/api/webchat/widgets/{publicKey}/sessions',
        title: 'Criar sessão de visitante',
        summary:
          'Inicia ou retoma uma sessão de atendimento para um visitante do site, capturando dados de identificação e UTMs.',
        auth: 'public_widget',
        tags: ['webchat', 'sessão', 'utm'],
        params: [
          {
            name: 'publicKey',
            in: 'path',
            type: 'string',
            required: true,
            description: 'Chave pública do widget.',
          },
          {
            name: 'visitorId',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Identificador persistido do visitante no navegador.',
          },
          {
            name: 'name / email / phone',
            in: 'body',
            type: 'string',
            required: false,
            description: 'Dados do visitante (obrigatórios conforme requireName / requireEmail do widget).',
          },
          {
            name: 'origin / currentUrl / referrer / utm',
            in: 'body',
            type: 'string | object',
            required: false,
            description: 'Metadados de navegação e rastreamento.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/webchat/widgets/PUBLIC_KEY/sessions' \\
  --header 'Content-Type: application/json' \\
  --data '{
    "visitorId": "vis_9911",
    "origin": "https://seusite.com.br",
    "currentUrl": "https://seusite.com.br/planos",
    "name": "Mariana Costa",
    "email": "mariana@exemplo.com.br",
    "utm": { "utm_source": "google", "utm_medium": "cpc" }
  }'`,
          },
        ],
        responses: [
          {
            status: 201,
            label: 'Sessão criada',
            description: 'Retorna sessionId e token Bearer para ler/enviar mensagens.',
            body: `{
  "sessionId": "sess_uuid",
  "sessionToken": "wct_...",
  "chatId": "chat_uuid"
}`,
          },
        ],
      },
      {
        id: 'get-post-webchat-messages',
        method: 'POST',
        path: '/api/webchat/sessions/{sessionId}/messages',
        title: 'Listar e enviar mensagens da sessão (GET / POST)',
        summary:
          'Use GET (com query ?after=ISO_TIMESTAMP opcional) para buscar novas mensagens da conversa ou POST com { content } para enviar uma mensagem como visitante.',
        auth: 'webchat_session',
        tags: ['webchat', 'mensagens', 'polling'],
        params: [
          {
            name: 'Authorization',
            in: 'header',
            type: 'string',
            required: true,
            description: 'Bearer <sessionToken> retornado em POST /sessions.',
          },
          {
            name: 'after',
            in: 'query',
            type: 'string (ISO 8601)',
            required: false,
            description: '(GET) Filtra mensagens criadas após o timestamp informado.',
          },
          {
            name: 'content',
            in: 'body',
            type: 'string',
            required: true,
            description: '(POST) Texto da mensagem do visitante.',
          },
        ],
        examples: [
          {
            label: 'cURL (POST)',
            language: 'bash',
            code: `curl --request POST '${BASE}/api/webchat/sessions/SESSION_ID/messages' \\
  --header 'Authorization: Bearer SESSION_TOKEN' \\
  --header 'Content-Type: application/json' \\
  --data '{ "content": "Olá, gostaria de falar com o comercial." }'`,
          },
          {
            label: 'cURL (GET)',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/webchat/sessions/SESSION_ID/messages?after=2026-11-25T12:00:00Z' \\
  --header 'Authorization: Bearer SESSION_TOKEN'`,
          },
        ],
        responses: [
          {
            status: 201,
            label: 'Mensagem registrada (POST)',
            description: 'Mensagem salva e roteada para a fila/IA do widget.',
            body: `{ "id": "msg_uuid", "createdAt": "2026-11-25T12:30:00.000Z" }`,
          },
          {
            status: 429,
            label: 'Rate limit',
            description: 'Muitas mensagens em curto intervalo.',
            body: `{ "error": "rate_limited" }`,
          },
        ],
      },
    ],
  },
  {
    id: 'api-campanhas',
    title: 'Campanhas (Leitura & Monitoramento)',
    badge: 'Dashboard API',
    description:
      'Endpoints autenticados via sessão de usuário (com permissão campaigns:manage no workspace) para monitoramento de campanhas de disparo e destinatários.',
    endpoints: [
      {
        id: 'get-campaigns',
        method: 'GET',
        path: '/api/campaigns',
        title: 'Listar campanhas do workspace',
        summary:
          'Retorna os resumos das campanhas do workspace, taxas configuradas e timestamp de geração.',
        auth: 'user_session',
        tags: ['campanhas', 'rbac'],
        params: [
          {
            name: 'workspaceId',
            in: 'query',
            type: 'string (UUID)',
            required: true,
            description: 'ID do workspace.',
          },
          {
            name: 'scope',
            in: 'query',
            type: "'active' | 'all'",
            required: false,
            description: 'Se "active", filtra apenas campanhas ativas sem aguardar sincronização com a Meta.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/campaigns?workspaceId=WORKSPACE_UUID&scope=active' \\
  --header 'Cookie: sb-access-token=...'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Feed de campanhas',
            description: 'Lista de campanhas e flags de configuração.',
            body: `{
  "campaigns": [],
  "ratesConfigured": true,
  "canConfigureRates": true,
  "generatedAt": "2026-11-25T15:30:00.000Z"
}`,
          },
        ],
      },
      {
        id: 'get-campaign-detail',
        method: 'GET',
        path: '/api/campaigns/{campaignId}',
        title: 'Obter detalhes de uma campanha',
        summary: 'Retorna métricas consolidadas e configuração detalhada de uma campanha específica.',
        auth: 'user_session',
        tags: ['campanhas', 'métricas'],
        params: [
          {
            name: 'campaignId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID da campanha.',
          },
          {
            name: 'workspaceId',
            in: 'query',
            type: 'string (UUID)',
            required: true,
            description: 'ID do workspace.',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/campaigns/CAMPAIGN_UUID?workspaceId=WORKSPACE_UUID' \\
  --header 'Cookie: sb-access-token=...'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Detalhes da campanha',
            description: 'Objeto completo da campanha.',
            body: `{ "campaign": { "id": "CAMPAIGN_UUID", "status": "running" } }`,
          },
        ],
      },
      {
        id: 'get-campaign-recipients',
        method: 'GET',
        path: '/api/campaigns/{campaignId}/recipients',
        title: 'Listar destinatários da campanha',
        summary:
          'Lista paginada dos destinatários da campanha com filtro por status de entrega e busca textual.',
        auth: 'user_session',
        tags: ['campanhas', 'destinatários', 'paginação'],
        params: [
          {
            name: 'campaignId',
            in: 'path',
            type: 'string (UUID)',
            required: true,
            description: 'ID da campanha.',
          },
          {
            name: 'workspaceId',
            in: 'query',
            type: 'string (UUID)',
            required: true,
            description: 'ID do workspace.',
          },
          {
            name: 'filter',
            in: 'query',
            type: "'all' | 'sent' | 'delivered' | 'read' | 'failed' | 'pending'",
            required: false,
            description: 'Filtro por estado de entrega (padrão: all).',
          },
          {
            name: 'q',
            in: 'query',
            type: 'string',
            required: false,
            description: 'Termo de busca (máx. 120 caracteres).',
          },
          {
            name: 'page / pageSize',
            in: 'query',
            type: 'number',
            required: false,
            description: 'Paginação: page >= 1, pageSize entre 10 e 100 (padrão: 25).',
          },
        ],
        examples: [
          {
            label: 'cURL',
            language: 'bash',
            code: `curl --request GET '${BASE}/api/campaigns/CAMPAIGN_UUID/recipients?workspaceId=WORKSPACE_UUID&filter=failed&page=1&pageSize=25' \\
  --header 'Cookie: sb-access-token=...'`,
          },
        ],
        responses: [
          {
            status: 200,
            label: 'Lista paginada',
            description: 'Retorna os destinatários filtrados e metadados de paginação.',
            body: `{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 25
}`,
          },
        ],
      },
    ],
  },
];
