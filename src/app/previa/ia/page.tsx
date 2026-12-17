import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, Sparkles } from 'lucide-react';
import { AI_FAQ } from '@/content/ai-page';
import { Footer, Header, Questions } from '@/components/landing/conversa/site';
import { AudioExample, Training, TryAgent } from '@/components/landing/conversa/agents';
import headset from '@/components/landing/conversa/assets/atendimento.webp';
import s from '@/components/landing/conversa/conversa.module.css';
import a from '@/components/landing/conversa/agents.module.css';

export const metadata = { title: 'Agentes de IA' };

export default function Agents() {
  return (
    <>
      <div className={a.cover}>
        <Header />
        <div id="conteudo" className={`${s.container} ${a.intro}`}>
          <span className={s.badge}><Sparkles size={16} /> Agentes de IA</span>
          <h1>Uma IA com<br /><em>o seu jeito.</em></h1>
          <p>
            Ensine o agente a falar como a sua marca, consultar o catálogo e passar a
            conversa para a pessoa certa.
          </p>
          <div className={s.actions}>
            <Link className={s.button} href="/previa/register">Criar meu agente <ArrowUpRight size={19} /></Link>
            <a className={s.watch} href="#possibilidades">Ver exemplos <ArrowDown size={17} /></a>
          </div>
        </div>
        <div className={a.art}>
          <Image src={headset} alt="" unoptimized preload />
          <AudioExample />
        </div>
      </div>
      <main className={s.container}>
        <TryAgent />
        <Training />
        <Questions questions={AI_FAQ} />
      </main>
      <Footer />
    </>
  );
}
