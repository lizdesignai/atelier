// src/components/qg/qgConstants.ts

export interface MapaQuestionDef {
  q: string;
  A: string;
  B: string;
  C: string;
}

export const MAPA_QUESTIONS: Record<string, MapaQuestionDef> = {
  Q1: {
    q: 'Quando alguém entra no seu perfil pela primeira vez, quanto tempo leva para entender exatamente o que você vende?',
    A: 'Na mesma hora (Bate o olho e entende)',
    B: 'Precisa ler alguns posts para entender',
    C: 'Geralmente me mandam direct perguntando o que eu faço',
  },
  Q2: {
    q: 'Se retirássemos seu nome e sua foto do perfil, alguém conseguiria reconhecer que aquele conteúdo pertence à sua marca?',
    A: 'Sim, a linguagem e a estética são únicas',
    B: 'Talvez, mas seria difícil ter certeza',
    C: 'Não, pareceria com qualquer outro perfil do meu nicho',
  },
  Q3: {
    q: 'O link na sua bio...',
    A: 'É claro, direto e diz exatamente o que o cliente vai encontrar lá',
    B: 'É um Linktree genérico com vários botões',
    C: 'Eu nem tenho link ou não sei para onde ele vai direito',
  },
  Q4: {
    q: 'Quantas provas sociais (depoimentos, prints, resultados) existem no seu perfil hoje?',
    A: 'Estão espalhadas nos Destaques e no Feed constantemente',
    B: 'Tenho algumas soltas, mas não organizadas',
    C: 'Quase nenhuma, as pessoas precisam confiar na minha palavra',
  },
  Q5: {
    q: 'Quando você fala sobre seus serviços ou produtos...',
    A: 'Eu demonstro como resolvo problemas reais (com bastidores e método)',
    B: 'Eu apenas posto a foto do produto ou digo que a agenda está aberta',
    C: 'Eu tenho vergonha/dificuldade de vender no Instagram',
  },
  Q6: {
    q: 'Você se posiciona de forma a cobrar mais do que a média do seu mercado?',
    A: 'Sim, meu cliente entende por que sou mais caro',
    B: 'Às vezes, mas ainda perco clientes por preço',
    C: 'Não, preciso dar desconto ou cobrar barato para fechar',
  },
  Q7: {
    q: 'Seu Instagram atual parece tão profissional e de alto nível quanto o serviço/produto que você entrega na vida real?',
    A: 'Sim, eles estão perfeitamente alinhados',
    B: 'Meu produto é muito melhor do que meu Instagram mostra',
    C: 'Não, meu Instagram parece amador',
  },
  Q8: {
    q: 'As cores, fontes e estilo visual das suas postagens...',
    A: 'Seguem um manual e um padrão rigoroso que transmitem minha essência',
    B: 'Tento manter um padrão, mas às vezes uso templates variados do Canva',
    C: 'É uma bagunça, cada dia posto de um jeito diferente',
  },
  Q9: {
    q: 'A qualidade das suas fotos/vídeos e do seu design...',
    A: 'É impecável e demonstra cuidado em cada detalhe',
    B: 'É ok, mas não me destaca da concorrência',
    C: 'É amadora, eu faço do jeito que dá',
  },
  Q10: {
    q: 'Se um cliente ideal encontrasse seu perfil hoje e quisesse comprar, o que aconteceria?',
    A: 'Ele saberia exatamente onde clicar e qual passo tomar',
    B: 'Ele teria que me mandar um direct para pedir informações',
    C: 'Ele provavelmente ficaria confuso e desistiria',
  },
  Q11: {
    q: 'Qual a frequência que um post seu se transforma em uma venda real ou pedido de orçamento?',
    A: 'Sempre. Tenho um funil que funciona',
    B: 'De vez em quando, quando eu faço uma oferta direta',
    C: 'Quase nunca. Tenho likes, mas não tenho vendas',
  },
  Q12: {
    q: 'Suas legendas...',
    A: 'Criam desejo, educam e sempre chamam para uma ação clara',
    B: 'São boas, mas esqueço de chamar para a venda',
    C: 'São emojis ou reflexões soltas',
  },
};

export interface AtelierFormLink {
  title: string;
  url: string;
  tag: string;
  detail?: string;
}

export interface AtelierFormsCategory {
  category: string;
  items: AtelierFormLink[];
}

export const ATELIER_FORMS_CATEGORIES: AtelierFormsCategory[] = [
  {
    category: '1. Orçamentos & Inscrições',
    items: [
      { title: 'Cadastro / Orçamento de Identidade Visual', url: 'https://lizdesign.com.br/form-cadastro', tag: 'IDV' },
      { title: 'Orçamento de Gerenciamento de Instagram', url: 'https://lizdesign.com.br/form-socialmedia', tag: 'Social Media' },
      { title: 'Inscrição para Consultoria de Posicionamento', url: 'https://lizdesign.com.br/form-consultoria', tag: 'Consultoria' },
    ],
  },
  {
    category: '2. Briefings, Imersão & Diagnósticos',
    items: [
      { title: 'Formulário de Briefing | Identidade Visual', url: 'https://lizdesign.com.br/form-briefing', tag: 'Briefing', detail: 'Ajuste concorrentes 1 a 4' },
      { title: 'Brand Discovery (Imersão de Marca)', url: 'https://lizdesign.com.br/form-brand-discovery', tag: 'DNA & Imersão' },
      { title: 'Dossiê Estratégico (Onboarding Atelier)', url: 'https://lizdesign.com.br/onboarding', tag: 'Onboarding' },
      { title: 'Raio-X do Instagram (Quiz / Diagnóstico)', url: 'https://lizdesign.com.br/form-raiox', tag: 'Quiz / Diagnóstico' },
    ],
  },
  {
    category: '3. Pesquisas de Satisfação & Reviews',
    items: [
      { title: 'Brand Experience Review', url: 'https://lizdesign.com.br/form-brand-experience', tag: 'Review' },
      { title: 'Pesquisa de Satisfação — Identidade Visual', url: 'https://lizdesign.com.br/form-pesquisa-idv', tag: 'Satisfação IDV' },
      { title: 'Pesquisa de Satisfação — Gerenciamento de Instagram', url: 'https://lizdesign.com.br/form-pesquisa-instagram', tag: 'Satisfação Gestão' },
    ],
  },
];
