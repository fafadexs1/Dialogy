import GoogleAdsWhatsappGuide from '@/components/developer/docs/guides/google-ads-whatsapp';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/docs/google-ads-whatsapp' });
}

export default function GoogleAdsWhatsappGuidePage() {
  return (
    <>
      <StoredSeoJsonLd pathname="/developer/docs/google-ads-whatsapp" />
      <GoogleAdsWhatsappGuide />
    </>
  );
}
