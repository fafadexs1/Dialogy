import { LoginContent, type LoginParams } from '@/components/auth/login-content';
import { withNext } from '@/components/auth/next-path';
import { Account } from '@/components/landing/conversa/account';

export const metadata = { title: 'Entrar' };

export default async function LoginPreview({ searchParams }: { searchParams: Promise<LoginParams> }) {
  const query = await searchParams;
  return (
    <Account screen="login" alternateHref={withNext('/previa/register', query.next)}>
      <LoginContent query={query} forgotHref="/previa/forgot-password" />
    </Account>
  );
}
