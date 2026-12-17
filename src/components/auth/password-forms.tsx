'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { useI18n } from '@/i18n/i18n-provider';
import { AuthInput } from './auth-input';

export function ForgotPasswordForm({ resetHref = '/reset-password', submitLabel }: {
  resetHref?: string;
  submitLabel?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) router.replace('/inbox');
    });
  }, [router, supabase]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus('sending');
    setError(null);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const redirectTo = `${origin}${resetHref}`;

    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) {
      setStatus('error');
      setError(error.message);
    } else {
      setStatus('sent');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="reset-email" className="text-xs font-semibold text-gray-300 ml-1">{t("E-mail")}</Label>
        <AuthInput
          id="reset-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={t("voce@empresa.com")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          icon={<Mail className="h-4 w-4" />}
        />
      </div>

      {error && (
        <Alert variant="destructive" className="bg-red-500/10 border-red-500/20 text-red-400 animate-in shake duration-500">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="font-bold">{t("Erro ao enviar e-mail")}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {status === 'sent' && (
        <Alert data-success className="bg-[#20E401]/10 border-[#20E401]/20 text-[#20E401] animate-in fade-in slide-in-from-top-2">
          <AlertTitle className="font-bold">{t("E-mail enviado")}</AlertTitle>
          <AlertDescription>{t("Confira sua caixa de entrada (e o spam) para redefinir sua senha.")}</AlertDescription>
        </Alert>
      )}

      <Button
        type="submit"
        className={`w-full h-11 transition-all duration-300 ${status === 'sending' ? 'bg-zinc-800' : 'bg-white text-black hover:bg-[#20E401] hover:text-black hover:shadow-[0_0_20px_rgba(32,228,1,0.4)]'}`}
        disabled={status === 'sending'}
      >
        {status === 'sending' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        <span className="font-bold">
          {status === 'sending' ? t("Enviando...") : submitLabel ?? t("Enviar link de redefinicao")}
        </span>
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ loginHref = '/login', recoveryHref }: {
  loginHref?: string;
  recoveryHref?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const supabase = createClient();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const codeExchanged = useRef(false);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const initSession = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');

      if (code) {
        if (codeExchanged.current) return;
        codeExchanged.current = true;
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          setExpired(true);
          setError(t("Erro ao validar o link de recuperacao: ") + exchangeError.message);
          return;
        }
        // Remove code from URL to prevent reuse
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setExpired(true);
        setError(t("Link invalido ou expirado. Solicite um novo e-mail de redefinicao."));
      }
    };

    initSession();
  }, [supabase, t]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError(t("As senhas precisam ser iguais."));
      return;
    }
    setStatus('submitting');
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setStatus('error');
      setError(error.message);
    } else {
      setStatus('success');
      setTimeout(() => router.push(loginHref), 1500);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="password">{t("Nova senha")}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder={recoveryHref ? 'Mínimo de 8 caracteres' : t("Minimo 8 caracteres")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">{t("Confirmar nova senha")}</Label>
        <Input
          id="confirm-password"
          name="confirm-password"
          type="password"
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t("Erro ao redefinir")}</AlertTitle>
          <AlertDescription>
            {expired && recoveryHref
              ? <>Este link é inválido ou expirou. <Link href={recoveryHref}>Solicitar outro link</Link></>
              : error}
          </AlertDescription>
        </Alert>
      )}
      {status === 'success' && (
        <Alert data-success>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertTitle>{t("Senha atualizada")}</AlertTitle>
          <AlertDescription>{t("Redirecionando para o login...")}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" className="w-full" disabled={status === 'submitting' || !!(expired && recoveryHref)}>
        {status === 'submitting' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {status === 'submitting' ? t("Salvando...") : t("Salvar nova senha")}
      </Button>
    </form>
  );
}
