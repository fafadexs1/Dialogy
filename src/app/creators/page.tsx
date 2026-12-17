import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Plus } from 'lucide-react';
import { Footer, Header, sales, Site } from '@/components/landing/conversa/site';
import s from '@/components/landing/conversa/conversa.module.css';
import c from '@/components/landing/conversa/company.module.css';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { JsonLd, getBreadcrumbSchema } from '@/lib/seo/schema';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/creators' });
}

const team = [
  {
    name: 'Fabricio de Sousa Soares', image: '/fabricio.jpg',
    role: 'Criador e idealizador',
    bio: 'Cuida da arquitetura da plataforma e da experiência de quem atende. Lidera o desenvolvimento do produto e a aplicação de IA na Dialogy.',
    expertise: 'Desenvolvimento full stack, inteligência artificial, arquitetura de sistemas, design de interfaces e estratégia de produto.',
  },
  {
    name: 'Helton Pereira Barbosa', image: '/helton.jpg',
    role: 'Codiretor de relações institucionais',
    bio: 'Aproxima a Dialogy de parceiros e identifica oportunidades de levar a plataforma a novos mercados.',
    expertise: 'Relações institucionais, estratégia de mercado, parcerias, posicionamento de marca e expansão de negócios.',
    email: 'helton@dialogy.com',
  },
  {
    name: 'Caio Silva Alixandre da Costa', image: '/caio.png',
    role: 'Codiretor de relações institucionais',
    bio: 'Representa a Dialogy nas relações com outras organizações e participa das decisões de expansão da empresa.',
    expertise: 'Estratégia corporativa, desenvolvimento de mercado, parcerias, representação institucional e consultoria de negócios.',
    email: 'caio@dialogy.com',
  },
];

export default function Page() {
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Criadores', path: '/creators' },
  ]);
  return (
    <Site>
      <JsonLd id="creators-breadcrumb-schema" data={breadcrumbSchema} />
      <StoredSeoJsonLd pathname="/creators" />
      <div className={c.teamIntro}>
        <Header />
        <div className={s.container} id="conteudo">
          <Link className={s.textLink} href="/about"><ArrowLeft size={16} /> Sobre a Dialogy</Link>
          <h1>Quem faz <em>a Dialogy.</em></h1>
        </div>
      </div>
      <main className={s.container}>
        <div className={c.profiles}>
          {team.map(({ name, role, image, bio, expertise, email }) => (
            <article key={name}>
              <div className={c.portrait}><Image src={image} alt={name} fill unoptimized /></div>
              <h2>{name}</h2>
              <strong>{role}</strong>
              <p>{bio}</p>
              <details>
                <summary>Áreas de atuação <Plus size={18} /></summary>
                <p>{expertise}</p>
                {email && <a className={s.textLink} href={'mailto:' + email}>{email}<ArrowUpRight size={15} /></a>}
              </details>
            </article>
          ))}
        </div>
        <div className={c.contact}>
          <h2>Vamos <em>conversar?</em></h2>
          <a className={s.button} target="_blank" rel="noopener noreferrer" href={sales}>Falar com a equipe <ArrowUpRight size={18} /></a>
        </div>
      </main>
      <Footer />
    </Site>
  );
}
