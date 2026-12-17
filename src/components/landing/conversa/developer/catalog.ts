import { SEED_ARTICLES, SEED_CATEGORIES } from '@/content/developer-docs';
import type { DeveloperDocsPayload } from '@/components/developer/docs/types';

export const baseUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://dialogy.klyraai.com.br'
).replace(/\/+$/, '');

const data: DeveloperDocsPayload = {
  baseUrl,
  categories: SEED_CATEGORIES,
  articles: SEED_ARTICLES.map(article => ({ ...article, id: article.slug })),
};

export const catalog: DeveloperDocsPayload = JSON.parse(
  JSON.stringify(data).replaceAll('{{BASE_URL}}', baseUrl)
);
