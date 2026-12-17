import type { CSSProperties } from 'react';
import Link from 'next/link';
import {
  ArrowDown, ArrowUpRight, Barcode, Check, CreditCard, Minus, ScanLine,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import type { OfferedPlan } from '@/lib/billing-catalog';
import { DEFAULT_TRIAL_DAYS, UNLIMITED } from '@/lib/plans-types';
import { Footer, Header, Landscape, Questions, sales } from '../site';
import common from '../conversa.module.css';
import s from './pricing.module.css';

export const pricingFaqs = [
  {
    question: 'Como escolho o plano ideal?',
    answer: 'Confira quantas conversas sua equipe atende por mês. Depois, compare os canais que você quer conectar e veja se precisa de agentes de IA, funil de vendas ou integração via API.',
  },
  {
    question: 'Por quanto tempo posso testar?',
    answer: `Os planos de contratação online têm ${DEFAULT_TRIAL_DAYS} dias de teste grátis antes da primeira cobrança. Use esse período para conectar seus canais e convidar a equipe.`,
  },
  {
    question: 'Quanto custa incluir mais atendentes?',
    answer: 'Todos os planos têm usuários ilimitados. Você pode convidar toda a equipe sem aumentar a mensalidade.',
  },
  {
    question: 'Posso trocar de plano?',
    answer: 'Sim. Fale com o suporte para ajustar sua assinatura. A equipe vai conferir o período já contratado e as cobranças em andamento.',
  },
  {
    question: 'A mensalidade inclui as tarifas do WhatsApp?',
    answer: 'As tarifas da Meta pelo uso do WhatsApp oficial são cobradas à parte. Consulte a tabela para ver quantos números você pode conectar em cada plano.',
  },
  {
    question: 'E se eu precisar de mais conversas?',
    answer: 'Fale com a equipe de vendas pelo WhatsApp para combinar o volume de conversas, os canais e o suporte que sua operação precisa.',
  },
];

const features = [
  ['Conversas por mês', 'monthly_chats'],
  ['Usuários', 'users'],
  ['WhatsApp por QR Code', 'whatsapp_baileys'],
  ['WhatsApp oficial', 'whatsapp_cloud'],
  ['Instagram', 'instagram'],
  ['Messenger', 'messenger'],
  ['Telegram', 'telegram'],
  ['Agentes de IA', 'autopilot_agents'],
  ['Documentos na base de conhecimento', 'knowledge_docs'],
  ['Transcrição de áudio', 'transcription'],
  ['CRM com funil de vendas', 'pipeline'],
  ['Automações com NexusFlow', 'nexusflow'],
  ['API pública', 'public_api'],
  ['Webhooks', 'webhook_dispatcher'],
  ['Histórico em meses', 'history_months'],
] as const;

function label(plan: OfferedPlan) {
  return plan.label === 'Operacao' ? 'Operação' : plan.label;
}

function unlimited(value: number) {
  return value >= UNLIMITED || value === 9999;
}

function limit(value: number | boolean) {
  if (value === false || value === 0) return <Minus size={17} aria-label="Não incluído" />;
  if (value === true) return <Check size={20} aria-label="Incluído" />;
  return unlimited(value) ? 'Ilimitado' : value.toLocaleString('pt-BR');
}

function Comparison({ plans }: { plans: OfferedPlan[] }) {
  return (
    <section className={s.compare} id="comparar" aria-labelledby="titulo-comparar">
      <h2 id="titulo-comparar">Compare os <em>recursos.</em></h2>
      <table aria-labelledby="titulo-comparar" style={{ '--plans': plans.length } as CSSProperties}>
        <thead>
          <tr>
            <th scope="col">Recursos</th>
            {plans.map(plan => <th key={plan.id} scope="col">{label(plan)}</th>)}
          </tr>
        </thead>
        <tbody>
          {features.map(([name, key]) => (
            <tr key={key}>
              <th scope="row">{name}</th>
              {plans.map(plan => <td key={plan.id}>{limit(plan.limits[key])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <a href="#planos" className={common.textLink}>Voltar aos planos <ArrowUpRight size={17} /></a>
    </section>
  );
}

function highlights({ limits }: OfferedPlan) {
  function count(value: number, singular: string, plural: string, all: string) {
    if (!value) return null;
    if (unlimited(value)) return all;
    return `${value.toLocaleString('pt-BR')} ${value === 1 ? singular : plural}`;
  }
  return [
    count(limits.monthly_chats, 'conversa por mês', 'conversas por mês', 'Conversas ilimitadas'),
    count(limits.whatsapp_baileys, 'WhatsApp por QR Code', 'conexões de WhatsApp por QR', 'WhatsApp por QR ilimitado'),
    count(limits.whatsapp_cloud, 'WhatsApp oficial', 'canais de WhatsApp oficial', 'WhatsApp oficial ilimitado'),
    count(limits.autopilot_agents, 'agente de IA', 'agentes de IA', 'Agentes de IA ilimitados'),
    count(limits.telegram, 'conta de Telegram', 'contas de Telegram', 'Contas de Telegram ilimitadas'),
    count(limits.history_months, 'mês de histórico', 'meses de histórico', 'Histórico ilimitado'),
  ].filter(Boolean).slice(0, 4);
}

function Offer({ plan }: { plan: OfferedPlan }) {
  const next = `/settings/billing?plan=${encodeURIComponent(plan.id)}`;
  return (
    <article className={s.offer} data-featured={plan.highlighted}>
      <div className={s.name}>
        <h2>{label(plan)}</h2>
        {plan.highlighted && <span>{plan.badge || 'Mais escolhido'}</span>}
      </div>
      <p className={s.description}>{plan.description}</p>
      <p className={s.price}>
        <span>R$</span> {plan.price.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(plan.price) ? 0 : 2 })}
        <small>/mês</small>
      </p>
      <Link className={common.button} href={`/register?next=${encodeURIComponent(next)}`}
        aria-label={`Testar ${label(plan)} grátis por ${plan.trialDays} dias`}>
        Testar grátis por {plan.trialDays} dias <ArrowUpRight size={18} aria-hidden="true" />
      </Link>
      <ul>
        {highlights(plan).map(item => (
          <li key={item}><Check size={17} strokeWidth={2.2} aria-hidden="true" />{item}</li>
        ))}
      </ul>
    </article>
  );
}

export default function Pricing({ plans: catalog }: { plans: OfferedPlan[] | null }) {
  const plans = catalog ?? [];
  const offers = plans.filter(plan => plan.id !== 'enterprise');
  const enterprise = plans.find(plan => plan.id === 'enterprise');

  return (
    <>
      <div className={s.sky}><Header /></div>
      <main id="conteudo">
        <div className={s.hero}>
          <div className={s.intro}>
            <h1>Planos para <em>cada fase.</em></h1>
            <p>Escolha pelo volume de conversas. Toda a sua equipe pode atender sem custo por usuário.</p>
            {plans.length > 0 && (
              <a href="#comparar" className={common.textLink}>Comparar recursos <ArrowDown size={17} /></a>
            )}
            <Landscape className={s.art} isolated />
          </div>
        </div>
        <div className={common.container}>
          <section id="planos" aria-label="Planos disponíveis" className={s.catalog}>
            {offers.length > 0 && (
              <div className={s.offers}>{offers.map(plan => <Offer key={plan.id} plan={plan} />)}</div>
            )}
            {(enterprise || !plans.length) && (
              <div className={s.custom}>
                <div>
                  <h2>{enterprise?.label ?? 'Vamos conversar?'} {enterprise && <em>Sob consulta</em>}</h2>
                  <p>{catalog === null
                    ? 'Não foi possível consultar os planos agora. Tente novamente em instantes ou fale com a equipe de vendas.'
                    : enterprise?.description ?? 'Nenhum plano disponível para contratação online no momento.'}</p>
                </div>
                <a className={common.button} href={sales} target="_blank" rel="noopener noreferrer">
                  <FaWhatsapp size={20} aria-hidden="true" /> Falar com vendas
                </a>
              </div>
            )}
            {offers.length > 0 && (
              <>
                <div className={s.payments}>
                  <span>Pagamento via Asaas</span>
                  <span><ScanLine size={18} />Pix</span>
                  <span><Barcode size={18} />Boleto</span>
                  <span><CreditCard size={18} />Cartão de crédito</span>
                </div>
                <p className={s.note}>
                  Cobrança mensal sem fidelidade. Pague a cada vencimento por Pix ou boleto, ou use o cartão para cobrança automática.
                  As tarifas da Meta e os créditos de IA são cobrados à parte.
                </p>
              </>
            )}
          </section>
          {plans.length > 0 && <Comparison plans={plans} />}
          <Questions questions={pricingFaqs} />
        </div>
      </main>
      <Footer />
    </>
  );
}
