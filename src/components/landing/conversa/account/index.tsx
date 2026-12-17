import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { getServerI18n } from '@/i18n/server';
import { DEFAULT_TRIAL_DAYS } from '@/lib/plans-types';
import { Landscape, Site } from '../site';
import s from './account.module.css';

const screens = {
  login: {
    'pt-BR': {
      heading: <>Olá de <em>novo.</em></>,
      description: 'Entre para continuar suas conversas.',
      question: 'Ainda não tem conta?',
    },
    'en-US': {
      heading: <>Welcome <em>back.</em></>,
      description: 'Sign in to continue your conversations.',
      question: 'New to Dialogy?',
    },
    'es-ES': {
      heading: <>Hola de <em>nuevo.</em></>,
      description: 'Inicia sesión para continuar tus conversaciones.',
      question: '¿Aún no tienes cuenta?',
    },
    link: 'Começar grátis',
  },
  register: {
    'pt-BR': {
      heading: <>Crie sua <em>conta.</em></>,
      description: `Teste a Dialogy com sua equipe por ${DEFAULT_TRIAL_DAYS} dias grátis.`,
      question: 'Já tem conta?',
    },
    'en-US': {
      heading: <>Create your <em>account.</em></>,
      description: `Try Dialogy with your team free for ${DEFAULT_TRIAL_DAYS} days.`,
      question: 'Already have an account?',
    },
    'es-ES': {
      heading: <>Crea tu <em>cuenta.</em></>,
      description: `Prueba Dialogy con tu equipo gratis durante ${DEFAULT_TRIAL_DAYS} días.`,
      question: '¿Ya tienes cuenta?',
    },
    link: 'Entrar',
  },
  forgot: {
    'pt-BR': {
      heading: <>Esqueceu a <em>senha?</em></>,
      description: 'Digite o e-mail da sua conta para receber um link de redefinição.',
      question: 'Lembrou a senha?',
    },
    'en-US': {
      heading: <>Forgot your <em>password?</em></>,
      description: 'Enter your account email to receive a password reset link.',
      question: 'Remember your password?',
    },
    'es-ES': {
      heading: <>¿Olvidaste tu <em>contraseña?</em></>,
      description: 'Introduce el correo de tu cuenta para recibir un enlace de recuperación.',
      question: '¿Recuerdas tu contraseña?',
    },
    link: 'Entrar',
  },
  reset: {
    'pt-BR': {
      heading: <>Nova <em>senha.</em></>,
      description: 'Escolha uma senha com pelo menos 8 caracteres e confirme abaixo.',
    },
    'en-US': {
      heading: <>New <em>password.</em></>,
      description: 'Choose a password with at least 8 characters and confirm it below.',
    },
    'es-ES': {
      heading: <>Nueva <em>contraseña.</em></>,
      description: 'Elige una contraseña de al menos 8 caracteres y confírmala abajo.',
    },
    link: 'Voltar para o login',
  },
};

const slogan = {
  'pt-BR': <>Conversa boa<br />vira <em>venda.</em></>,
  'en-US': <>Good chats<br />drive <em>sales.</em></>,
  'es-ES': <>Una charla<br />que <em>vende.</em></>,
};

export async function Account({ screen, alternateHref, children }: {
  screen: keyof typeof screens;
  alternateHref: string;
  children: ReactNode;
}) {
  const { locale, t } = await getServerI18n();
  const copy = screens[screen][locale];
  return (
    <Site>
      <div className={s.shell} lang={locale}>
        <header className={s.header}>
          <Link href="/" aria-label={t('Dialogy — página inicial')}>
            <Image src="/logo-dark.png" alt="Dialogy" width={1200} height={324} unoptimized />
          </Link>
          <Link className={s.back} href="/"><ArrowLeft size={16} /> {t('Voltar ao site')}</Link>
        </header>
        <main className={s.panel}>
          <h1>{copy.heading}</h1>
          <p className={s.description}>{copy.description}</p>
          {children}
          <p className={s.alternate}>
            {'question' in copy && copy.question}{' '}
            <Link href={alternateHref}>{t(screens[screen].link)} <ArrowUpRight size={16} /></Link>
          </p>
        </main>
        <footer className={s.footer}>
          <span>© {new Date().getFullYear()} Dialogy</span>
          <Link href="/privacy">{t('Privacidade')}</Link>
          <Link href="/terms">{t('Termos de uso')}</Link>
        </footer>
        <aside aria-hidden="true" className={s.sky}>
          <p>{slogan[locale]}</p>
          <Landscape className={s.landscape} />
        </aside>
      </div>
    </Site>
  );
}
