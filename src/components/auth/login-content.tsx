import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/login-form';
import { createClient } from '@/lib/supabase/server';
import { getServerI18n } from '@/i18n/server';
import { safeNextPath } from './next-path';

export type LoginParams = {
  registered?: string;
  error?: string;
  activation_error?: string;
  next?: string;
};

export async function LoginContent({ query, forgotHref }: { query: LoginParams; forgotHref?: string }) {
  const supabase = await createClient();
  const { t } = await getServerI18n();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && !query.error) redirect(safeNextPath(query.next));

  const isRegistered = query.registered === 'true';
  const activationError = query.activation_error === 'invalid_or_expired';

  return (
    <>
      {isRegistered && (
        <div role="status" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
          {t('Conta criada com sucesso! Faça login para continuar.')}
        </div>
      )}
      {activationError && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
          {t('Link de ativação inválido ou expirado. Solicite um novo cadastro ou tente entrar novamente.')}
        </div>
      )}
      <LoginForm redirectTo={query.next} forgotHref={forgotHref} />
    </>
  );
}
