'use client';

import { useState } from 'react';
import { ArrowRight, AudioLines, CheckCheck, ChevronDown, CircleCheck, FileText, RotateCcw, Sparkles, UserRound } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import s from './conversa.module.css';
import a from './agents.module.css';

export function AudioExample() {
  return (
    <details className={a.audio}>
      <summary>
        <span className={a.wave} aria-hidden="true">
          <AudioLines size={18} />
          {Array.from({ length: 29 }, (_, i) => <i key={i} style={{ height: 4 + Math.abs(Math.cos(i * 2.8) * Math.sin(i * .77)) * 22 }} />)}
          0:06
        </span>
        <span>Transcrição <ChevronDown size={16} /></span>
      </summary>
      <p>“Oi! Adorei o tênis que vocês postaram. Tem no 38? Posso buscar hoje?”</p>
    </details>
  );
}

const examples = [
  {
    name: 'Vendas', question: 'Tem o tênis Lima no 38? Posso buscar hoje?',
    replies: [
      'Tem sim, Marina! Quer que eu separe um par pra você buscar hoje?',
      'Sim, temos o 38 para retirada hoje. Quer reservar?',
      'Oi, Marina! Temos o seu número. Posso pedir à equipe para deixar um par reservado para você?',
    ],
    request: 'Pode separar! Consigo chegar às 17h.',
    team: 'Vendas', note: 'Reservar o Lima 38 para as 17h.',
    handoff: 'Oi, Marina! Aqui é a Luiza. Já deixei seu par no balcão. Até as 17h!',
  },
  {
    name: 'Suporte', question: 'Meu WhatsApp desconectou. O que eu faço?',
    replies: [
      'Vamos resolver juntos! Apareceu algum aviso na tela? Se quiser, manda um print aqui.',
      'Você pode enviar uma imagem do aviso de conexão?',
      'Imagino a preocupação de ficar sem o canal, Marina. Pode me mostrar o aviso que aparece na tela?',
    ],
    request: 'Aparece “sessão expirada”. Preciso de ajuda para conectar de novo.',
    team: 'Suporte', note: 'A sessão do WhatsApp expirou. A cliente precisa reconectar o canal.',
    handoff: 'Marina, aqui é o Caio do suporte. Vamos reconectar seu WhatsApp. Você está com o celular por perto?',
  },
  {
    name: 'Financeiro', question: 'Preciso da segunda via da minha fatura.',
    replies: [
      'Claro, Marina! De qual mês você precisa?',
      'Qual é o mês de referência da fatura?',
      'Posso te ajudar com isso, Marina. Você lembra a qual mês a fatura se refere?',
    ],
    request: 'A de novembro. Quero conferir o valor com alguém do financeiro.',
    team: 'Financeiro', note: 'Conferir o valor da fatura de novembro antes de emitir a segunda via.',
    handoff: 'Oi, Marina! Sou a Bia do financeiro. Vamos confirmar seu cadastro para conferir a cobrança de novembro.',
  },
];
const tones = ['Descontraído', 'Objetivo', 'Acolhedor'];

export function TryAgent() {
  const [topic, setTopic] = useState(0);
  const [tone, setTone] = useState(0);
  const [human, setHuman] = useState(false);
  const example = examples[topic];
  return (
    <section id="possibilidades" className={s.demo} aria-label="Simulador de atendimento">
      <div>
        <span className={s.kicker}>Experimente a conversa</span>
        <h2>A sua marca.<br /><em>Até no “oi”.</em></h2>
        <p className={a.description}>Escolha um assunto e mude o tom de voz para comparar as respostas do agente.</p>
        <div id="personalidade">
          {[examples.map(e => e.name), tones].map((options, group) => (
            <fieldset className={a.options} key={group}>
              <legend>{group ? 'Tom de voz' : 'Atendimento'}</legend>
              {options.map((label, i) => (
                <button key={label} type="button" aria-pressed={(group ? tone : topic) === i}
                  onClick={() => { (group ? setTone : setTopic)(i); setHuman(false); }}>
                  {label}
                </button>
              ))}
            </fieldset>
          ))}
        </div>
      </div>
      <div className={s.stage} data-step={topic}>
        <div className={s.window}>
          <div className={s.contact}>
            <span className={s.avatar}>MC</span>
            <div>Marina Costa<small><FaWhatsapp /> WhatsApp</small></div>
            <span className={s.counter}>Simulação</span>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className={s.story} key={topic + '-' + tone + '-' + human}>
              <div className={s.message}>{human ? example.request : example.question}</div>
              {human && <div className={s.transfer}><small><FileText size={15} /> Resumo para {example.team}</small>{example.note}</div>}
              <div className={s.answer}>
                <small>{human ? <UserRound size={15} /> : <Sparkles size={15} />}{human ? example.team : 'Agente de IA'}</small>
                {human ? example.handoff : example.replies[tone]}<CheckCheck size={16} />
              </div>
            </div>
          </div>
          <button className={s.next} type="button" onClick={() => setHuman(!human)}>
            {human ? <>Voltar ao agente <RotateCcw size={17} /></> : <>Passar para a equipe <ArrowRight size={17} /></>}
          </button>
        </div>
      </div>
    </section>
  );
}

const steps = [
  ['Escolha as fontes', 'Adicione catálogos, documentos e perguntas frequentes ao Estúdio de IA. O agente consulta esses materiais ao responder.', 'Catálogo de tênis', 'Tabela de tamanhos', 'Política de retirada'],
  ['Defina as regras', 'Conecte o CRM e os sistemas que sua equipe usa. Escolha quais ações precisam de confirmação e quando chamar uma pessoa.', 'Consultar o estoque', 'Confirmar o tamanho', 'Encaminhar a reserva'],
  ['Teste antes de publicar', 'Simule uma conversa, confira a resposta e ajuste as instruções. Depois de publicar, acompanhe as sessões e o uso de créditos.', 'Mensagem de voz transcrita', 'Produto identificado pela foto', 'Atendimento enviado a vendas'],
];

export function Training() {
  const [current, setCurrent] = useState(0);
  return (
    <section className={a.training} id="como-funciona">
      <div>
        <span className={s.kicker}>Estúdio de IA</span>
        <h2>Como ensinar<br /><em>seu agente.</em></h2>
        <div className={s.steps}>
          {steps.map(([title, text], index) => (
            <button type="button" key={title} aria-pressed={current === index} aria-controls="fontes" onClick={() => setCurrent(index)}>
              <span>0{index + 1}</span>
              <span>{title}{current === index && <small>{text}</small>}</span>
              <ArrowRight size={18} />
            </button>
          ))}
        </div>
        <p className={s.mobileStep}>{steps[current][1]}</p>
      </div>
      <div className={a.papers}>
        <div id="fontes" aria-live="polite">
          <strong>{['Base de conhecimento', 'Regras do agente', 'Teste de atendimento'][current]}</strong>
          {steps[current].slice(2).map(file => <span key={file}><CircleCheck size={18} />{file}</span>)}
        </div>
      </div>
    </section>
  );
}
