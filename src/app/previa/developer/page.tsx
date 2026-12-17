import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, BookOpen, Braces, CheckCheck, FileCode2, KeyRound, MessagesSquare,
  Package, Share2, Terminal,
} from 'lucide-react';
import { CodeBlock } from '@/components/developer/docs/docs-ui';
import s from '@/components/landing/conversa/developer/portal.module.css';

export const metadata = { title: 'Portal de desenvolvedores' };

const example = `const url = 'https://dialogy.klyraai.com.br/api/agent/messages';
const token = process.env.DIALOGY_AGENT_TOKEN;

const response = await fetch(url, {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${token}\`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    phoneNumber: '5511999998888',
    instance: 'zap7',
    content: 'Seu pedido já saiu para entrega!'
  })
});`;

const resources = [
  { title: 'Primeiros passos', text: 'Crie um agente de sistema e envie sua primeira mensagem.', path: 'docs#primeiros-passos', Icon: BookOpen },
  { title: 'Referência da API', text: 'Consulte as rotas, os parâmetros e os exemplos de resposta.', path: 'api', Icon: Braces },
  { title: 'SDKs e bibliotecas', text: 'Encontre o comando de instalação para a linguagem do seu projeto.', path: 'sdks', Icon: Package },
];

const topics = [
  { title: 'Autenticação', anchor: 'autenticacao', Icon: KeyRound },
  { title: 'Webhooks', anchor: 'webhooks-saida', Icon: Share2 },
  { title: 'Mensagens e templates', anchor: 'api-mensagens', Icon: MessagesSquare },
  { title: 'Códigos HTTP e limites', anchor: 'codigos-de-erro', Icon: FileCode2 },
];

export default function Developers() {
  return (
    <main id="conteudo">
      <section className={s.hero}>
        <div>
          <p className={s.tag}><Terminal size={16} /> Para desenvolvedores</p>
          <h1>Do código à<br /><em>conversa.</em></h1>
          <p className={s.lead}>Conecte seu sistema à Dialogy. Envie mensagens pelo WhatsApp, receba eventos e atualize seu CRM pela API.</p>
          <div className={s.actions}>
            <Link className={s.button} href="/previa/developer/docs">Ler documentação <ArrowUpRight size={18} /></Link>
            <Link className={s.link} href="/previa/developer/docs#autenticacao">Obter chave de API <ArrowRight size={17} /></Link>
          </div>
        </div>
        <div className={s.example}>
          <CodeBlock code={example} label="enviar-mensagem.js" />
          <span aria-hidden="true">Seu pedido já saiu para entrega! <CheckCheck size={21} /></span>
        </div>
      </section>

      <section className={s.resources} aria-label="Recursos da plataforma">
        {resources.map(({ title, text, path, Icon }) => (
          <Link href={`/previa/developer/${path}`} key={title}>
            <span><Icon size={24} /></span>
            <h2>{title} <ArrowUpRight size={21} /></h2>
            <p>{text}</p>
          </Link>
        ))}
      </section>

      <section className={s.topics}>
        <h2>Tópicos <em>populares.</em></h2>
        <div>
          {topics.map(({ title, anchor, Icon }) => (
            <Link href={`/previa/developer/docs#${anchor}`} key={anchor}>
              <Icon size={22} /> {title} <ArrowUpRight size={21} />
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
