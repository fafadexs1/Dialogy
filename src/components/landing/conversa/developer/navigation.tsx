'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import s from './portal.module.css';

const sections = [
  { slug: '', label: 'Visão geral', short: 'Início' },
  { slug: 'docs', label: 'Documentação', short: 'Docs' },
  { slug: 'api', label: 'API' },
  { slug: 'sdks', label: 'SDKs' },
  { slug: 'community', label: 'Comunidade' },
];

export default function DeveloperNavigation() {
  const current = useSelectedLayoutSegment() ?? '';
  return (
    <nav className={s.navigation} aria-label="Portal de desenvolvedores">
      {sections.map(({ slug, label, short }) => (
        <Link
          key={slug}
          href={slug ? `/previa/developer/${slug}` : '/previa/developer'}
          aria-current={current === slug ? 'page' : undefined}
        >
          {short ? <><span>{label}</span><span>{short}</span></> : label}
        </Link>
      ))}
    </nav>
  );
}
