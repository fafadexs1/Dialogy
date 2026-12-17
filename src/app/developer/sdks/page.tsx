import Link from 'next/link';
import { ArrowUpRight, Package } from 'lucide-react';
import { FaGem, FaGolang, FaJava, FaNodeJs, FaPhp, FaPython } from 'react-icons/fa6';
import { CodeBlock } from '@/components/developer/docs/docs-ui';
import s from '@/components/landing/conversa/developer/portal.module.css';
import { baseUrl } from '@/components/landing/conversa/developer/catalog';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/sdks' });
}

const endpoint = `${baseUrl}/api/agent/templates`;

const libraries = [
  {
    name: 'Node.js', Icon: FaNodeJs, client: 'fetch',
    code: `const token = process.env.DIALOGY_AGENT_TOKEN;
const response = await fetch(
  '${endpoint}',
  { headers: { Authorization: \`Bearer \${token}\` } }
);
console.log(await response.json());`,
  },
  {
    name: 'Python', Icon: FaPython, client: 'urllib',
    code: `import os
from urllib.request import Request, urlopen

token = os.environ['DIALOGY_AGENT_TOKEN']
req = Request('${endpoint}')
req.add_header('Authorization', f'Bearer {token}')
with urlopen(req) as response:
    print(response.read().decode())`,
  },
  {
    name: 'Go', Icon: FaGolang, client: 'net/http',
    code: `package main

import ("io"; "net/http"; "os")

func main() {
  url := "${endpoint}"
  req, err := http.NewRequest("GET", url, nil)
  if err != nil { panic(err) }
  token := os.Getenv("DIALOGY_AGENT_TOKEN")
  req.Header.Set("Authorization", "Bearer " + token)
  res, err := http.DefaultClient.Do(req)
  if err != nil { panic(err) }
  defer res.Body.Close()
  io.Copy(os.Stdout, res.Body)
}`,
  },
  {
    name: 'PHP', Icon: FaPhp, client: 'cURL',
    code: `<?php
$token = getenv('DIALOGY_AGENT_TOKEN');
$ch = curl_init('${endpoint}');
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Authorization: Bearer $token"
]);
curl_exec($ch);
curl_close($ch);`,
  },
  {
    name: 'Java', Icon: FaJava, client: 'HttpClient',
    code: `import java.net.URI;
import java.net.http.*;

class Dialogy {
  public static void main(String[] args) throws Exception {
    var token = System.getenv("DIALOGY_AGENT_TOKEN");
    var uri = URI.create("${endpoint}");
    var req = HttpRequest.newBuilder(uri)
        .header("Authorization", "Bearer " + token)
        .GET().build();
    var response = HttpClient.newHttpClient().send(
        req, HttpResponse.BodyHandlers.ofString());
    System.out.println(response.body());
  }
}`,
  },
  {
    name: 'Ruby', Icon: FaGem, client: 'Net::HTTP',
    code: `require 'net/http'

token = ENV.fetch('DIALOGY_AGENT_TOKEN')
uri = URI('${endpoint}')
headers = { 'Authorization' => "Bearer #{token}" }
puts Net::HTTP.get(uri, headers)`,
  },
];

export default function Sdks() {
  return (
    <main id="conteudo">
      <StoredSeoJsonLd pathname="/developer/sdks" />
      <div className={s.center}>
        <p className={s.tag}><Package size={16} /> SDKs e bibliotecas</p>
        <h1>Integre na sua <em>linguagem.</em></h1>
        <p className={s.lead}>Defina DIALOGY_AGENT_TOKEN no ambiente do servidor e use um dos exemplos para listar os templates do WhatsApp.</p>
      </div>
      <div className={s.libraries}>
        {libraries.map(({ name, Icon, client, code }) => (
          <section key={name}>
            <h2><Icon size={28} /> {name} <small>{client}</small></h2>
            <CodeBlock code={code} label={name} />
          </section>
        ))}
      </div>
      <section className={s.banner}>
        <div>
          <h2>Usa outra <em>linguagem?</em></h2>
          <p>Qualquer cliente HTTP pode se conectar à API REST da Dialogy.</p>
        </div>
        <Link className={s.button} href="/developer/api">Consultar a API <ArrowUpRight size={18} /></Link>
      </section>
    </main>
  );
}
