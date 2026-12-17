import { LoginContent, type LoginParams } from '@/components/auth/login-content';
import { withNext } from '@/components/auth/next-path';
import { Account } from '@/components/landing/conversa/account';
import { getServerI18n } from '@/i18n/server';

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t('Entrar') };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<LoginParams> }) {
  const query = await searchParams;
  return (
    <Account screen="login" alternateHref={withNext('/register', query.next)}>
      <LoginContent query={query} />
    </Account>
  );
}
