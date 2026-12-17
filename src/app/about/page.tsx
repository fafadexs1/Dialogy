import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Heart, MessagesSquare, Sparkles } from 'lucide-react';
import { Header, Footer, Landscape, Site } from '@/components/landing/conversa/site';
import s from '@/components/landing/conversa/conversa.module.css';
import c from '@/components/landing/conversa/company.module.css';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { JsonLd, getBreadcrumbSchema, getOrganizationSchema } from '@/lib/seo/schema';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/about' });
}

export default async function Page() {
  const organizationSchema = await getOrganizationSchema();
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Sobre', path: '/about' },
  ]);
  return (
    <Site>
      <JsonLd id="about-organization-schema" data={organizationSchema} />
      <JsonLd id="about-breadcrumb-schema" data={breadcrumbSchema} />
      <StoredSeoJsonLd pathname="/about" />
      <div className={c.sky}>
        <Header />
        <div className={`${s.container} ${c.intro}`} id="conteudo">
          <span className={s.badge}><Heart size={16} /> Sobre a Dialogy</span>
          <h1>Do outro lado,<br /><em>tem gente.</em></h1>
          <p>
            A gente cria ferramentas para sua equipe lembrar de cada cliente,
            de onde a conversa parou e do que ficou combinado.
          </p>
          <Link href="/creators" className={s.button}>
            Conheça a equipe <ArrowUpRight size={18} />
          </Link>
        </div>
        <Landscape />
      </div>
      <main className={s.container}>
        <section className={c.story}>
          <div>
            <span className={s.kicker}>Nossa plataforma</span>
            <h2>“Já falei com<br />vocês <em>ontem.”</em></h2>
          </div>
          <div>
            <p>Uma cliente pergunta sobre um produto pelo Instagram. No dia seguinte, ela chama no WhatsApp para fechar o pedido. Quem atende precisa saber o que aconteceu ontem.</p>
            <p>É para isso que criamos a Dialogy. Nossa plataforma reúne os canais, o histórico de cada contato e as oportunidades de venda em um só lugar. A IA ajuda com as dúvidas e sua equipe acompanha o pedido até a entrega.</p>
            <div className={s.actions}>
              <Link className={s.textLink} href="/#plataforma">
                <MessagesSquare size={19} /> Ver a plataforma <ArrowUpRight size={17} />
              </Link>
              <Link className={s.textLink} href="/ia">
                <Sparkles size={18} /> Agentes de IA <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
        </section>
        <section className={c.people}>
          <div className={c.photos}>
            {['fabricio.jpg', 'helton.jpg', 'caio.png'].map(file =>
              <div key={file}><Image src={'/' + file} alt="" fill unoptimized /></div>)}
          </div>
          <div>
            <h2>Quem faz<br /><em>a Dialogy.</em></h2>
            <Link className={s.button} href="/creators">Conhecer o time <ArrowUpRight size={17} /></Link>
          </div>
        </section>
      </main>
      <Footer />
    </Site>
  );
}
