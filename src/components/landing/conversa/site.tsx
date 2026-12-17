import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUp, ArrowUpRight, Plus } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { Mascot } from './mascot';
import { MobileMenu } from './interactions';
import landscape from './assets/colina.webp';
import s from './conversa.module.css';

const sans = localFont({
  src: './assets/dm-sans.woff2',
  weight: '100 1000',
  variable: '--font-dialogy',
});

const serif = localFont({
  src: './assets/instrument-serif.woff2',
  weight: '400',
  style: 'italic',
  variable: '--font-accent',
});

export const sales = 'https://wa.me/551151994714';

export function Site({ children }: { children: ReactNode }) {
  return (
    <div id="inicio" className={`${s.page} ${sans.variable} ${serif.variable}`} lang="pt-BR">
      {children}
    </div>
  );
}

function Brand() {
  return (
    <Link className={s.logo} href="/previa" aria-label="Dialogy, página inicial">
      <Image src="/logo-dark.png" alt="Dialogy" width={1200} height={324} unoptimized />
    </Link>
  );
}

export function Header({ home = false }: { home?: boolean }) {
  const root = home ? '' : '/previa';
  const links = [
    { href: root + '#plataforma', label: 'Plataforma' },
    { href: '/previa/ia', label: 'Agentes de IA' },
    { href: '/previa/pricing', label: 'Planos' },
    { href: '/previa/about', label: 'Sobre' },
    { href: root + '#faq', label: 'Dúvidas' },
  ];
  return (
    <header className={`${s.header} ${s.container}`}>
      <a className={s.skip} href="#conteudo">Pular para o conteúdo</a>
      <Brand />
      <nav className={s.desktopNav} aria-label="Principal">
        {links.map(({ href, label }) => (
          <Link href={href} key={href}>{label}</Link>
        ))}
      </nav>
      <div className={s.access}>
        <Link className={s.login} href="/previa/login">Entrar</Link>
        <Link href="/previa/register" className={s.button}>
          Começar grátis <ArrowUpRight size={18} />
        </Link>
        <MobileMenu links={links} />
      </div>
    </header>
  );
}

export function Landscape({ children, className = '', isolated = false }: {
  children?: ReactNode;
  className?: string;
  isolated?: boolean;
}) {
  return (
    <div className={`${s.scene} ${className} ${isolated ? s.isolated : ''}`} aria-hidden="true">
      <Image className={s.landscape} src={landscape} alt="" preload unoptimized />
      <Mascot />
      {children}
    </div>
  );
}

export function Questions({ questions }: { questions: { question: string; answer: string }[] }) {
  return (
    <section className={s.faq} id="faq" aria-labelledby="titulo-faq">
      <div>
        <h2>Ficou com<br /><em>alguma dúvida?</em></h2>
        <a className={s.textLink} href={sales} target="_blank" rel="noopener noreferrer">
          Falar com a equipe <ArrowUpRight size={18} />
        </a>
      </div>
      <div className={s.questions}>
        {questions.map(({ question, answer }) => (
          <details name="perguntas" key={question}>
            <summary>{question}<Plus size={21} aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}


const sections = [
  { title: 'Produto', links: [
    ['Plataforma', '/previa#plataforma'], ['Agentes de IA', '/previa/ia'],
    ['Planos', '/previa/pricing'], ['Dúvidas', '/previa#faq'],
  ] },
  { title: 'Dialogy', links: [
    ['Sobre a Dialogy', '/previa/about'], ['Quem somos', '/previa/creators'],
    ['Entrar', '/previa/login'], ['Criar conta', '/previa/register'],
  ] },
  { title: 'Desenvolvedores', links: [
    ['Portal do desenvolvedor', '/previa/developer'], ['Documentação', '/previa/developer/docs'],
    ['API', '/previa/developer/api'], ['Comunidade', '/previa/developer/community'],
  ] },
];

export function Footer() {
  return (
    <footer className={`${s.footer} ${s.container}`}>
      <div className={s.footerTop}>
        <div>
          <Brand />
          <a className={s.textLink} href={sales} target="_blank" rel="noopener noreferrer">
            <FaWhatsapp size={17} /> Falar com vendas
          </a>
        </div>
        {sections.map(({ title, links }) => (
          <nav key={title} className={s.footerLinks} aria-label={title}>
            <strong>{title}</strong>
            {links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}
          </nav>
        ))}
      </div>
      <div className={s.footerEnd}>
        <span>© {new Date().getFullYear()} Dialogy</span>
        <Link href="/previa/privacy">Privacidade</Link>
        <Link href="/previa/terms">Termos de uso</Link>
        <a href="#inicio" className={s.up} aria-label="Voltar ao início"><ArrowUp size={20} /></a>
      </div>
    </footer>
  );
}
