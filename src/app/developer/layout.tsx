import type { ReactNode } from 'react';
import { Header, Footer, Site } from '@/components/landing/conversa/site';
import DeveloperNavigation from '@/components/landing/conversa/developer/navigation';
import s from '@/components/landing/conversa/developer/portal.module.css';

export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return (
    <Site>
      <div className={s.portal}>
        <Header />
        <DeveloperNavigation />
        {children}
      </div>
      <Footer />
    </Site>
  );
}
