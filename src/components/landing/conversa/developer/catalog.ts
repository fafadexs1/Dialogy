import { SEED_ARTICLES, SEED_CATEGORIES } from '@/content/developer-docs';
import type { DeveloperDocsPayload } from '@/components/developer/docs/types';

// Use the site's bundled documentation for the preview, without connecting to Postgres.
const baseUrl = 'https://dialogy.klyraai.com.br';
const articles = SEED_ARTICLES.map(({ slug, ...article }) => ({
  ...article, id: slug, slug,
  content: article.content.map(block => block.type === 'guide_links' ? {
    ...block,
    items: block.items.map(item => ({
      ...item,
      href: item.href.startsWith('/developer/') ? '/previa' + item.href : item.href,
    })),
  } : block),
}));

const data: DeveloperDocsPayload = { baseUrl, categories: SEED_CATEGORIES, articles };
export const catalog: DeveloperDocsPayload = JSON.parse(
  JSON.stringify(data).replaceAll('{{BASE_URL}}', baseUrl)
);
