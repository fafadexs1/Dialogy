type Document = {
  date: string;
  intro: string;
  sections: { title: string; body: string; items?: string[] }[];
};

export const legal: Record<'privacy' | 'terms', Document> = {
  privacy: {
    date: '20/03/2026',
    intro: 'A privacidade dos usuários da Dialogy é importante. Esta política explica como coletamos, usamos, armazenamos e protegemos informações relacionadas ao uso da plataforma.',
    sections: [
      {
        title: 'Informações que coletamos',
        body: 'Podemos coletar dados necessários para operar o serviço, incluindo:',
        items: [
          'Informações de conta, como nome, email, telefone e credenciais protegidas.',
          'Dados de uso, como acessos, logs e interações com a plataforma.',
          'Dados de mensagens, contatos e arquivos trafegados pelos canais integrados.'
        ]
      },
      {
        title: 'Como usamos os dados',
        body: 'Usamos os dados para operar, manter, melhorar e proteger a plataforma, incluindo:',
        items: [
          'entrega dos recursos contratados;',
          'suporte técnico e atendimento ao cliente;',
          'segurança, auditoria e prevenção de abuso;',
          'melhoria do produto, analytics e comunicações operacionais.'
        ]
      },
      {
        title: 'Compartilhamento de dados',
        body: 'A Dialogy não vende dados pessoais. O compartilhamento ocorre apenas quando necessário para prestar o serviço, cumprir obrigações legais ou operar integrações com terceiros, como Meta e outros provedores de comunicação.'
      },
      {
        title: 'Direitos do titular',
        body: 'Em linha com a LGPD, o titular pode solicitar, quando aplicável:',
        items: [
          'confirmação e acesso aos dados;',
          'correção de dados incompletos ou desatualizados;',
          'anonimização, bloqueio ou eliminação de dados desnecessários;',
          'portabilidade, informações sobre compartilhamento e revogação de consentimento.'
        ]
      },
      {
        title: 'Segurança',
        body: 'Empregamos medidas técnicas e organizacionais razoáveis para proteger as informações processadas. Ainda assim, nenhum método de transmissão ou armazenamento eletrônico é completamente infalível.'
      },
      {
        title: 'Retenção e alterações',
        body: 'Os dados são mantidos pelo tempo necessário para cumprir finalidades operacionais, contratuais e legais. Esta política pode ser atualizada periodicamente, e a versão vigente será publicada nesta página.'
      },
      {
        title: 'Contato',
        body: 'Em caso de dúvidas sobre esta política ou sobre o tratamento de dados, entre em contato com a equipe responsável pelos canais oficiais de suporte da Dialogy.'
      }
    ]
  },
  terms: {
    date: '20/03/2026',
    intro: 'Estes Termos de Uso regulam o acesso e a utilização da plataforma Dialogy. Ao usar o serviço, o usuário declara que leu e concorda com as regras aqui descritas.',
    sections: [
      {
        title: 'Licença de uso',
        body: 'A Dialogy concede uma licença limitada, não exclusiva, intransferível e revogável para uso da plataforma conforme os planos contratados e as políticas aplicáveis.'
      },
      {
        title: 'Uso aceitável',
        body: 'Ao utilizar a plataforma, o usuário se compromete a não:',
        items: [
          'enviar spam, mensagens em massa não solicitadas ou conteúdo ilegal;',
          'violar políticas de terceiros integrados, como Meta e provedores de comunicação;',
          'tentar acessar áreas, dados ou recursos sem autorização;',
          'usar a plataforma para distribuir malware, fraudes ou abuso operacional.'
        ]
      },
      {
        title: 'Contas e segurança',
        body: 'O usuário é responsável pelas credenciais de acesso e por todas as atividades realizadas em sua conta. Qualquer uso indevido ou suspeita de comprometimento deve ser comunicado imediatamente.'
      },
      {
        title: 'Integrações e terceiros',
        body: 'A Dialogy depende de integrações com terceiros para parte da operação. A disponibilidade, limites e políticas desses terceiros podem impactar o serviço, sem que isso represente violação contratual automática pela plataforma.'
      },
      {
        title: 'Isenção e limitação de responsabilidade',
        body: 'O serviço é fornecido conforme disponibilidade e escopo contratado. Na extensão máxima permitida pela legislação aplicável, a Dialogy não será responsável por danos indiretos, lucros cessantes ou perdas decorrentes de uso indevido, indisponibilidade de terceiros ou descumprimento das regras aqui previstas.'
      },
      {
        title: 'Alterações e encerramento',
        body: 'A Dialogy pode atualizar estes termos, funcionalidades e regras operacionais sempre que necessário. O uso continuado da plataforma após a publicação de nova versão representa aceite das alterações.'
      },
      {
        title: 'Lei aplicável',
        body: 'Estes termos são regidos pelas leis brasileiras. Eventuais disputas serão tratadas no foro competente, observadas as disposições legais aplicáveis.'
      }
    ]
  }
};
