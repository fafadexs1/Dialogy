import Link from 'next/link';
import { ArrowUpRight, FileText, ShieldCheck } from 'lucide-react';
import { legal } from '@/content/legal';
import { Header, Footer } from './site';
import s from './conversa.module.css';
import l from './legal.module.css';

export function LegalPage({ document }: { document: keyof typeof legal }) {
  const privacy = document === 'privacy';
  const { date, intro, sections } = legal[document];
  return (
    <>
      <div className={l.top}>
        <Header />
        <div className={s.container} id="conteudo">
          <span className={s.badge}>
            {privacy ? <ShieldCheck size={17} /> : <FileText size={17} />}
            Atualizado em {date}
          </span>
          <h1>{privacy ? <>Política de <em>privacidade.</em></> : <>Termos de <em>uso.</em></>}</h1>
        </div>
      </div>
      <main className={`${s.container} ${l.paper}`}>
        <aside>
          <nav aria-label="Nesta página">
            <strong className={s.kicker}>Nesta página</strong>
            {sections.map(({title}, i) => (
              <a key={title} href={'#secao-' + (i + 1)}>
                <span>0{i + 1}</span>{title}
              </a>
            ))}
          </nav>
        </aside>
        <article>
          <p>{intro}</p>
          {sections.map(({title, body, items}, i) => (
            <section key={title} id={'secao-' + (i + 1)}>
              <h2>{i + 1}. {title}</h2>
              <p>{body}</p>
              {items && <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>}
            </section>
          ))}
          <Link className={s.textLink} href={privacy ? '/previa/terms' : '/previa/privacy'}>
            {privacy ? 'Termos de uso' : 'Política de privacidade'} <ArrowUpRight size={17} />
          </Link>
        </article>
      </main>
      <Footer />
    </>
  );
}
