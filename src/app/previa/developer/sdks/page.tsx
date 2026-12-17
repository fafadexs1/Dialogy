import Link from 'next/link';
import { ArrowUpRight, Package } from 'lucide-react';
import { FaGem, FaGolang, FaJava, FaNodeJs, FaPhp, FaPython } from 'react-icons/fa6';
import { CodeBlock } from '@/components/developer/docs/docs-ui';
import s from '@/components/landing/conversa/developer/portal.module.css';

export const metadata = { title: 'SDKs e bibliotecas' };

const libraries = [
  { name: 'Node.js', Icon: FaNodeJs, version: '2.4.0', install: 'npm install dialogy-node' },
  { name: 'Python', Icon: FaPython, version: '1.8.2', install: 'pip install dialogy-python' },
  { name: 'Go', Icon: FaGolang, version: '0.9.5', install: 'go get github.com/dialogy/go' },
  { name: 'PHP', Icon: FaPhp, version: '3.1.0', install: 'composer require dialogy/php' },
  { name: 'Java', Icon: FaJava, version: '4.0.1', install: 'mvn install dialogy-java' },
  { name: 'Ruby', Icon: FaGem, version: '2.1.0', install: 'gem install dialogy-ruby' },
];

export default function Sdks() {
  return (
    <main id="conteudo">
      <div className={s.center}>
        <p className={s.tag}><Package size={16} /> SDKs e bibliotecas</p>
        <h1>Integre na sua <em>linguagem.</em></h1>
        <p className={s.lead}>Escolha uma biblioteca e copie o comando de instalação para o terminal do seu projeto.</p>
      </div>
      <div className={s.libraries}>
        {libraries.map(({ name, Icon, version, install }) => (
          <section key={name}>
            <h2><Icon size={28} /> {name} <small>v{version}</small></h2>
            <CodeBlock code={install} label="Terminal" />
          </section>
        ))}
      </div>
      <section className={s.banner}>
        <div>
          <h2>Usa outra <em>linguagem?</em></h2>
          <p>Qualquer cliente HTTP pode se conectar à API REST da Dialogy.</p>
        </div>
        <Link className={s.button} href="/previa/developer/api">Consultar a API <ArrowUpRight size={18} /></Link>
      </section>
    </main>
  );
}
