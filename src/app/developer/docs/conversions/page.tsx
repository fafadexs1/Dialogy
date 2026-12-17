import ConversionsGuide from '@/components/developer/docs/guides/conversions';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/docs/conversions' });
}

export default function ConversionsTutorialPage() {
  return (
    <>
      <StoredSeoJsonLd pathname="/developer/docs/conversions" />
      <ConversionsGuide />
    </>
  );
}
