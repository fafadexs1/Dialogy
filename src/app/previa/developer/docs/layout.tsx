import type { ReactNode } from 'react';
import s from '@/components/landing/conversa/developer/reference.module.css';

export default function DocsLayout({ children }: { children: ReactNode }) {
  return <div className={s.reference}>{children}</div>;
}
