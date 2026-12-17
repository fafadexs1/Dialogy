import { ForgotPasswordForm } from '@/components/auth/password-forms';
import { Account } from '@/components/landing/conversa/account';
import { getServerLocale, getServerI18n } from '@/i18n/server';

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t('Recuperar acesso') };
}

export default async function ForgotPasswordPage() {
  const locale = await getServerLocale();
  return (
    <Account screen="forgot" alternateHref="/login">
      <ForgotPasswordForm submitLabel={locale === 'pt-BR' ? 'Enviar link de redefinição' : undefined} />
    </Account>
  );
}
