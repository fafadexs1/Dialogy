import ArchitectureGuide from '@/components/developer/docs/guides/architecture';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/docs/architecture' });
}

export default function ArchitectureDocs() {
  return (
    <>
      <StoredSeoJsonLd pathname="/developer/docs/architecture" />
      <ArchitectureGuide />
    </>
  );
}
