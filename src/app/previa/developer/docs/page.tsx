import DocsPortalClient from '@/components/developer/docs/docs-portal-client';
import { catalog } from '@/components/landing/conversa/developer/catalog';

export const metadata = { title: 'Documentação' };

export default function Docs() {
  return <DocsPortalClient {...catalog} preview />;
}
