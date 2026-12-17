export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'ANY';

export type AuthScheme =
  | 'system_agent'
  | 'system_agent_or_url'
  | 'nexus_webhook'
  | 'webchat_session'
  | 'public_widget'
  | 'user_session'
  | 'provider_signature';

export interface ApiParamDoc {
  name: string;
  in: 'header' | 'path' | 'query' | 'body';
  type: string;
  required: boolean;
  description: string;
  example?: string;
}

export interface ApiResponseDoc {
  status: number;
  label: string;
  description: string;
  body?: string;
}

export interface ApiCodeExample {
  label: string;
  language: string;
  code: string;
}

export interface ApiNoteDoc {
  type: 'info' | 'warning' | 'tip';
  text: string;
}

export interface ApiEndpointDoc {
  id: string;
  method: HttpMethod;
  path: string;
  title: string;
  summary: string;
  auth: AuthScheme;
  authNote?: string;
  deprecated?: boolean;
  deprecatedNote?: string;
  tags?: string[];
  params?: ApiParamDoc[];
  examples: ApiCodeExample[];
  responses: ApiResponseDoc[];
  notes?: ApiNoteDoc[];
}

export interface ApiCategoryDoc {
  id: string;
  title: string;
  badge: string;
  description: string;
  endpoints: ApiEndpointDoc[];
}

export type DocArticleSectionGroup = 'getting_started' | 'webhooks_widget' | 'guides';

export type DocArticleBlock =
  | {
      type: 'paragraph';
      text: string;
    }
  | {
      type: 'code';
      label: string;
      code: string;
    }
  | {
      type: 'cards';
      items: Array<{
        title: string;
        description: string;
        href?: string;
        linkLabel?: string;
        codeLabel?: string;
        code?: string;
      }>;
    }
  | {
      type: 'steps';
      items: Array<{
        step: string;
        title: string;
        text: string;
      }>;
    }
  | {
      type: 'table';
      columns: string[];
      rows: string[][];
      highlightFirstColumn?: 'status' | 'mono';
    }
  | {
      type: 'list';
      title: string;
      items: Array<{
        label: string;
        description: string;
      }>;
    }
  | {
      type: 'guide_links';
      items: Array<{
        href: string;
        title: string;
        description: string;
      }>;
    };

export interface DeveloperDocArticle {
  id: string;
  slug: string;
  sectionGroup: DocArticleSectionGroup;
  title: string;
  summary: string;
  keywords: string;
  content: DocArticleBlock[];
}

export interface DeveloperDocsPayload {
  baseUrl: string;
  categories: ApiCategoryDoc[];
  articles: DeveloperDocArticle[];
}
