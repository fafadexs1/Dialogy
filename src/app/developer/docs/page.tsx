import DocsPortalClient from '@/components/developer/docs/docs-portal-client';
import { catalog } from '@/components/landing/conversa/developer/catalog';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/docs' });
}

export default function Docs() {
  return (
    <>
      <StoredSeoJsonLd pathname="/developer/docs" />
      <DocsPortalClient {...catalog} />
    </>
  );
}
