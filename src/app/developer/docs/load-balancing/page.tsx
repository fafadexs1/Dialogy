import LoadBalancingGuide from '@/components/developer/docs/guides/load-balancing';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/docs/load-balancing' });
}

export default function LoadBalancingDocs() {
  return (
    <>
      <StoredSeoJsonLd pathname="/developer/docs/load-balancing" />
      <LoadBalancingGuide />
    </>
  );
}
