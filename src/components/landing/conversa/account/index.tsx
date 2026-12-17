import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { DEFAULT_TRIAL_DAYS } from '@/lib/plans-types';
import { Landscape } from '../site';
import s from './account.module.css';

const screens = {
  login: {
    heading: <>Olá de <em>novo.</em></>,
    description: 'Entre para continuar suas conversas.',
    question: 'Ainda não tem conta?',
    link: 'Começar grátis',
  },
  register: {
    heading: <>Crie sua <em>conta.</em></>,
    description: `Teste a Dialogy com sua equipe por ${DEFAULT_TRIAL_DAYS} dias grátis.`,
    question: 'Já tem conta?',
    link: 'Entrar',
  },
  forgot: {
    heading: <>Esqueceu a <em>senha?</em></>,
    description: 'Digite o e-mail da sua conta para receber um link de redefinição.',
    question: 'Lembrou a senha?',
    link: 'Entrar',
  },
  reset: {
    heading: <>Nova <em>senha.</em></>,
    description: 'Escolha uma senha com pelo menos 8 caracteres e confirme abaixo.',
    question: '',
    link: 'Voltar para o login',
  },
};

export function Account({ screen, alternateHref, children }: {
  screen: keyof typeof screens;
  alternateHref: string;
  children: ReactNode;
}) {
  const { heading, description, question, link } = screens[screen];
  return (
    <div className={s.shell}>
      <header className={s.header}>
        <Link href="/previa" aria-label="Dialogy, página inicial">
          <Image src="/logo-dark.png" alt="Dialogy" width={1200} height={324} unoptimized />
        </Link>
        <Link className={s.back} href="/previa"><ArrowLeft size={16} /> Voltar ao site</Link>
      </header>
      <main className={s.panel}>
        <h1>{heading}</h1>
        <p className={s.description}>{description}</p>
        {children}
        <p className={s.alternate}>
          {question}{' '}
          <Link href={alternateHref}>{link} <ArrowUpRight size={16} /></Link>
        </p>
      </main>
      <footer className={s.footer}>
        <span>© {new Date().getFullYear()} Dialogy</span>
        <Link href="/previa/privacy">Privacidade</Link>
        <Link href="/previa/terms">Termos de uso</Link>
      </footer>
      <aside aria-hidden="true" className={s.sky}>
        <p>Conversa boa<br />vira <em>venda.</em></p>
        <Landscape className={s.landscape} />
      </aside>
    </div>
  );
}
