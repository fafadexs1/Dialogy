import Link from 'next/link';
import { ArrowRight, ArrowUpRight, MessagesSquare, Share2, Users } from 'lucide-react';
import { Landscape } from '@/components/landing/conversa/site';
import s from '@/components/landing/conversa/developer/portal.module.css';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/community' });
}

export default function Community() {
  return (
    <main id="conteudo">
      <StoredSeoJsonLd pathname="/developer/community" />
      <section className={s.community}>
        <div className={s.sky}><Landscape /></div>
        <div className={s.copy}>
          <p className={s.tag}><Users size={16} /> Comunidade Dialogy</p>
          <h1>O que vamos<br />criar <em>juntos?</em></h1>
          <p className={s.lead}>Explore projetos para o seu time. Se encontrar um problema na integração ou tiver uma ideia, conte para a equipe da Dialogy.</p>
          <div className={s.actions}>
            <Link href="/support" className={s.button}>Falar com a equipe <ArrowUpRight size={18} /></Link>
            <a href="#projetos" className={s.link}>Ver projetos <ArrowRight size={17} /></a>
          </div>
        </div>
      </section>
      <section id="projetos" className={s.topics}>
        <h2>Ideias de <em>projetos.</em></h2>
        <div>
          <Link href="/developer/docs#webhooks-entrada">
            <MessagesSquare size={23} />
            <span>Chatbot de atendimento<small>Ative um fluxo de atendimento quando chegar um evento do seu sistema.</small></span>
            <ArrowUpRight size={20} />
          </Link>
          <Link href="/developer/docs#api-mensagens">
            <Share2 size={23} />
            <span>Assistente de viagens<small>Envie ao viajante a confirmação da reserva com os dados do voo.</small></span>
            <ArrowUpRight size={20} />
          </Link>
        </div>
      </section>
    </main>
  );
}
