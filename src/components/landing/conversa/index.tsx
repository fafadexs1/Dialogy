import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUpRight,
  AudioLines,
  ChartNoAxesCombined,
  CheckCheck,
  Globe,
  Play,
  Route,
  Sparkles,
} from 'lucide-react';
import {
  FaFacebookMessenger,
  FaInstagram,
  FaTelegram,
  FaWhatsapp,
} from 'react-icons/fa6';
import { DEFAULT_TRIAL_DAYS } from '@/lib/plans-types';
import headset from './assets/atendimento.webp';
import { Demo } from './interactions';
import { Footer, Header, Landscape, Questions, sales } from './site';
import s from './conversa.module.css';

const customerMessage = 'Oi! Tem esse tênis no 38?';
const assistantReply = 'Tem sim! Quer reservar?';
const channels = [
  { name: 'WhatsApp', Icon: FaWhatsapp },
  { name: 'Instagram', Icon: FaInstagram },
  { name: 'Messenger', Icon: FaFacebookMessenger },
  { name: 'Telegram', Icon: FaTelegram },
  { name: 'Chat do site', Icon: Globe },
];

const resources = [
  {
    Icon: AudioLines,
    title: 'Áudios em texto',
    text: 'Leia a transcrição de um áudio para encontrar um endereço ou conferir os detalhes de um pedido.',
  },
  {
    Icon: Route,
    title: 'Distribuição automática',
    text: 'Defina regras para encaminhar um orçamento para vendas e uma troca para o pós-venda.',
  },
  {
    Icon: ChartNoAxesCombined,
    title: 'Relatórios por equipe',
    text: 'Compare o volume de conversas e o tempo de resposta para descobrir onde a fila cresce.',
  },
];

const questions = [
  {
    question: 'Posso usar o WhatsApp da minha empresa?',
    answer: 'Sim. Você pode conectar seu número por QR Code ou pela API oficial da Meta, conforme o plano. Sua equipe atende pela mesma caixa de entrada e acompanha o histórico de cada cliente.',
  },
  {
    question: 'Como a IA aprende sobre o meu negócio?',
    answer: 'Você fornece materiais como catálogos, preços, políticas e perguntas frequentes. Também pode definir o tom das respostas, as informações que a IA deve coletar e quando chamar uma pessoa.',
  },
  {
    question: 'E se o cliente quiser falar com uma pessoa?',
    answer: 'Você configura regras para encaminhar a conversa à equipe certa. O atendente recebe o histórico e um resumo do que já foi combinado, para que o cliente possa continuar de onde parou.',
  },
  {
    question: 'Preciso saber programar?',
    answer: 'Não. Você monta os fluxos de atendimento conectando blocos em um editor visual. Para integrações personalizadas com outros sistemas, a Dialogy também oferece API e webhooks.',
  },
  {
    question: 'Quanto custa incluir mais atendentes?',
    answer: 'Os planos têm usuários ilimitados. A mensalidade depende do volume de conversas e dos recursos escolhidos. O consumo de créditos de IA e as tarifas da Meta são cobrados à parte.',
  },
  {
    question: 'Como funciona o teste grátis?',
    answer: `Você cria sua conta e escolhe um plano de contratação online. São ${DEFAULT_TRIAL_DAYS} dias para conectar seus canais e experimentar os recursos do plano antes da primeira cobrança.`,
  },
];

function Hero() {
  return (
    <div className={s.hero}>
      <Landscape>
        <div className={s.incoming}>
          <FaWhatsapp />
          {customerMessage}
        </div>
        <div className={s.outgoing}>
          {assistantReply}
          <CheckCheck aria-hidden="true" />
        </div>
      </Landscape>
      <div className={s.heroContent}>
        <Header home />
        <div className={`${s.pitch} ${s.container}`} id="conteudo">
          <Link className={s.badge} href="/previa/ia">
            <Sparkles size={16} aria-hidden="true" />
            Atendimento com IA
          </Link>
          <h1>Conversa boa<br />vira <em>venda.</em></h1>
          <p>
            Reúna WhatsApp, Instagram e outros canais em uma só tela.
            A IA responde na hora e sua equipe entra para fechar a venda.
          </p>
          <div className={s.actions}>
            <Link href="/previa/register" className={s.button}>
              Testar grátis por {DEFAULT_TRIAL_DAYS} dias <ArrowUpRight size={20} />
            </Link>
            <a className={s.watch} href="#plataforma">
              <Play size={15} fill="currentColor" aria-hidden="true" />
              Ver na prática
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Conversa() {
  return (
    <>
      <Hero />
      <main>
        <ul className={s.channels} aria-label="Canais de atendimento">
          {channels.map(({ name, Icon }) => (
            <li key={name}><Icon aria-hidden="true" />{name}</li>
          ))}
        </ul>
        <div className={s.container}>
          <Demo question={customerMessage} reply={assistantReply} />
          <ul className={s.resources} aria-label="Mais recursos da Dialogy">
            {resources.map(({ title, text, Icon }) => (
              <li key={title}>
                <Icon size={27} strokeWidth={1.8} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
          <section className={s.invite} aria-labelledby="titulo-convite">
            <Image src={headset} alt="" unoptimized />
            <div>
              <h2>Seu time inteiro<br /><em>na conversa.</em></h2>
              <p>Inclua quantas pessoas quiser. Escolha seu plano pelo volume de conversas e pelos recursos que sua equipe usa.</p>
              <div className={s.actions}>
                <Link href="/previa/pricing" className={s.button}>
                  Ver planos <ArrowUpRight size={18} />
                </Link>
                <a className={s.textLink} href={sales} target="_blank" rel="noopener noreferrer">
                  <FaWhatsapp size={19} /> Falar com vendas
                </a>
              </div>
            </div>
          </section>
          <Questions questions={questions} />
        </div>
      </main>
      <Footer />
    </>
  );
}
