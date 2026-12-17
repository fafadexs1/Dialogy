import { withNext } from '@/components/auth/next-path';
import { Registration } from '@/components/auth/registration';
import { Account } from '@/components/landing/conversa/account';
import { getServerI18n } from '@/i18n/server';

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t('Criar conta') };
}

export default async function RegisterPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; ref?: string | string[] }>;
}) {
  const query = await searchParams;
  const next = Array.isArray(query.next) ? query.next[0] : query.next;
  const referral = Array.isArray(query.ref) ? query.ref[0] : query.ref;

  return (
    <Account screen="register" alternateHref={withNext('/login', next)}>
      <Registration redirectTo={next} referral={referral} />
    </Account>
  );
}
