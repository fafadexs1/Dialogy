'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CheckCheck, CircleCheck, Menu, RotateCcw, Sparkles, X } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import shoe from './assets/tenis.webp';
import s from './conversa.module.css';

export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className={s.mobile} ref={container}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" onClick={() => setOpen(!open)} ref={button}
        aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="navegacao">
        {open ? <X /> : <Menu />}
      </button>
      <nav aria-label="Principal" id="navegacao" hidden={!open}>
        {[...links, { href: '/previa/login', label: 'Entrar na minha conta' }].map(({ href, label }) => (
          <Link href={href} key={href} onClick={() => setOpen(false)}>
            {label} <ArrowUpRight size={16} />
          </Link>
        ))}
      </nav>
    </div>
  );
}

const stages = [
  {
    title: 'A IA responde',
    text: 'Com base no catálogo da loja, a IA responde pelo WhatsApp e pergunta se a cliente quer reservar.',
    next: 'Continuar a conversa',
  },
  {
    title: 'A equipe assume',
    text: 'A Dialogy repassa o pedido e o horário à equipe da loja. A cliente não precisa repetir os detalhes.',
    next: 'Acompanhar no CRM',
  },
  {
    title: 'O CRM registra',
    text: 'A equipe confirma a reserva e atualiza o CRM. Produto, tamanho e horário ficam à mão para a retirada.',
    next: 'Rever demonstração',
  },
];

export function Demo({ question, reply }: { question: string; reply: string }) {
  const [index, setIndex] = useState(0);
  const stage = stages[index];

  return (
    <section className={s.demo} id="plataforma" aria-labelledby="demo-titulo">
      <div className={s.guide}>
        <span className={s.kicker}>Dialogy na prática</span>
        <h2 id="demo-titulo">Do primeiro “oi”<br /><em>ao pedido.</em></h2>
        <div className={s.steps} role="group" aria-label="Etapas da demonstração">
          {stages.map(({ title, text }, i) => (
            <button type="button" key={title} aria-label={title} aria-pressed={index === i}
              aria-controls="conversa" onClick={() => setIndex(i)}>
              <span>0{i + 1}</span>
              <span>{title}{index === i && <small>{text}</small>}</span>
              <ArrowRight size={19} />
            </button>
          ))}
        </div>
        <p className={s.mobileStep}>{stage.text}</p>
      </div>
      <div className={s.stage} data-step={index}>
        <div className={s.window}>
          <div className={s.contact}>
            <span className={s.avatar}>MC</span>
            <div>Marina Costa<small><FaWhatsapp /> WhatsApp</small></div>
            <span className={s.counter}>0{index + 1} / 03</span>
          </div>
          <div id="conversa" aria-live="polite" aria-atomic="true">
            <div key={index} className={s.story}>
              {index === 0 && (
                <>
                  <div className={s.message}>
                    <Image width={186} height={139} src={shoe} unoptimized alt="Tênis branco com detalhes verdes" />
                    {question}
                  </div>
                  <div className={s.answer}>
                    <small><Sparkles size={13} /> IA da loja</small>
                    {reply}<CheckCheck size={16} />
                  </div>
                </>
              )}
              {index === 1 && (
                <>
                  <div className={s.message}>Quero! Posso buscar às 17h?</div>
                  <div className={s.transfer}>
                    <small><Sparkles size={14} /> Resumo para a equipe de vendas</small>
                    Marina quer reservar o tênis Lima, tamanho 38, para retirar hoje às 17h.
                  </div>
                  <div className={s.answer}>
                    <small>Luiza · Vendas</small>
                    Combinado, Marina! Já separei seu par. Até as 17h! <CheckCheck size={16} />
                  </div>
                </>
              )}
              {index === 2 && (
                <>
                  <strong className={s.status}><CircleCheck size={17} /> Reserva confirmada</strong>
                  <div className={s.product}>
                    <Image width={90} height={68} src={shoe} unoptimized alt="" />
                    <div>Tênis Lima<small>Branco e verde · 38</small></div>
                  </div>
                  <dl className={s.deal}>
                    <div><dt>Responsável</dt><dd>Luiza · Vendas</dd></div>
                    <div><dt>Próxima ação</dt><dd>Retirada na loja</dd></div>
                    <div><dt>Horário</dt><dd>Hoje, às 17h</dd></div>
                  </dl>
                </>
              )}
            </div>
          </div>
          <button className={s.next} type="button" onClick={() => setIndex((index + 1) % stages.length)}>
            {stage.next}
            {index === stages.length - 1 ? <RotateCcw size={16} /> : <ArrowRight size={17} />}
          </button>
        </div>
      </div>
    </section>
  );
}
