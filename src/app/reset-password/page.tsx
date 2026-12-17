import { ResetPasswordForm } from '@/components/auth/password-forms';
import { Account } from '@/components/landing/conversa/account';
import { getServerI18n } from '@/i18n/server';

export async function generateMetadata() {
  const { locale, t } = await getServerI18n();
  return { title: locale === 'pt-BR' ? 'Redefinir senha' : t('Definir nova senha') };
}

export default function ResetPasswordPage() {
  return (
    <Account screen="reset" alternateHref="/login">
      <ResetPasswordForm recoveryHref="/forgot-password" />
    </Account>
  );
}
