import { setTimeout as delay } from 'node:timers/promises';
import { notFound } from 'next/navigation';
import Pricing from '@/components/landing/conversa/pricing';
import { PLANS, UNLIMITED } from '@/lib/plans-types';
import { readBillingCatalog } from '@/services/billing/catalog';

export const metadata = { title: 'Planos e preços' };

// Development mockup only. Public tiers checked against the catalog on 17/12/2026.
// The live storefront and checkout always require a successful catalog read.
const sample = Object.values(PLANS).map(plan => ({
  ...plan,
  active: true,
  limits: plan.id === 'enterprise' ? { ...plan.limits, monthly_chats: UNLIMITED } : plan.limits,
}));

export default async function PricingPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();

  const plans = await Promise.race([
    readBillingCatalog().catch(() => null),
    delay(800, null),
  ]);
  return <Pricing plans={plans ?? sample} demo={plans === null} />;
}
