// Estrutura editável de cada área (Sala de Jogos, AFA Connect, Saber Digital e Dreams2Reality).
// Usada só pelo painel (Gestão do site). Cada campo tem o valor original (def): o site fica igual ao atual
// até o administrador mudar alguma coisa, e só o que for diferente do original é guardado.
// O conteúdo de cada área fica em site_settings, na chave area_<nome>, como JSON.
import { JOGOS_DEFAULTS as J } from './cms-areas-data.js';

const text = (key, label, def, extra = {}) => ({ key, label, type: 'text', def, max: 120, ...extra });
const area = (key, label, def, extra = {}) => ({ key, label, type: 'textarea', def, max: 600, ...extra });
const toggle = (key, label) => ({ key, label, type: 'toggle', def: true });
const image = (key, label, extra = {}) => ({ key, label, type: 'image', def: '', ...extra });
const link = (key, label, def = '', extra = {}) => ({ key, label, type: 'link', def, max: 300, ...extra });

export const AREA_SCHEMAS = {
  // ------------------------------------------------------------------ SALA DE JOGOS
  jogos: {
    title: 'Sala de Jogos',
    page: 'jogos/index.html',
    url: '../jogos/',
    intro: 'Textos, jogos, medalhas, níveis e as palavras e frases usadas nos jogos. O que não mudar fica como está.',
    sections: [
      {
        title: 'Topo da página',
        fields: [
          text('eyebrow', 'Etiqueta pequena', 'Sala de jogos · Learn · Play · Grow'),
          text('hero_title_1', 'Título — linha 1', 'Aprender idiomas', { max: 80 }),
          text('hero_title_2', 'Título — linha 2 (a cores)', 'pode ser um jogo.', { max: 80 }),
          area('hero_text', 'Texto de apresentação', '10 jogos para praticar vocabulário, gramática, escrita e pronúncia. Ganha XP, sobe de nível e conquista medalhas.'),
          image('hero_bg', 'Imagem de fundo do topo (opcional)'),
          text('lang_en', 'Botão do idioma: Inglês', 'Inglês', { max: 30 }),
          text('lang_fr', 'Botão do idioma: Francês', 'Francês', { max: 30 }),
          text('lang_es', 'Botão do idioma: Espanhol', 'Espanhol', { max: 30 }),
          text('lang_pt', 'Botão do idioma: Português', 'Português', { max: 30 }),
          toggle('show_profile', 'Mostrar o painel de progresso (XP, nível e série)'),
          text('progress_label', 'Título do painel de progresso', 'O TEU PROGRESSO', { max: 40 }),
        ],
      },
      {
        title: 'Desafio do dia',
        fields: [
          toggle('show_daily', 'Mostrar a faixa do desafio do dia'),
          text('daily_kicker', 'Etiqueta', 'Desafio do dia', { max: 40 }),
          text('daily_title', 'Título', '10 perguntas, iguais para todos, +50 XP.'),
          text('daily_text', 'Texto', 'Um desafio novo todos os dias no idioma que escolheres.', { max: 200 }),
          text('daily_btn', 'Botão', 'Jogar desafio do dia', { max: 40 }),
          text('daily_done', 'Botão depois de jogar', 'Concluído hoje ✔', { max: 40 }),
        ],
      },
      {
        title: 'Lista de jogos',
        hint: 'Mude o nome, o ícone, a etiqueta e a descrição de cada jogo, esconda os que não quer mostrar e escolha a ordem. Os jogos em si (regras) fazem parte do programa e não se criam aqui.',
        fields: [
          text('games_kicker', 'Etiqueta da secção', 'Escolhe um jogo', { max: 40 }),
          text('games_title', 'Título da secção', '10 formas de praticar.'),
          text('games_text', 'Texto da secção', 'Todos os jogos funcionam no telemóvel. O progresso fica guardado neste dispositivo.', { max: 200 }),
          {
            key: 'games', type: 'cards', label: 'Jogos', def: J.games.map(({ id, name, icon, tag, desc, on }) => ({ id, name, icon, tag, desc, on })), fixed: true,
            itemTitle: 'name',
            fields: [text('name', 'Nome', '', { max: 60 }), text('icon', 'Ícone (emoji ou símbolo)', '', { max: 8 }), text('tag', 'Etiqueta (ex.: Mais jogado; vazio = sem etiqueta)', '', { max: 30 }), text('desc', 'Descrição', '', { max: 160 }), toggle('on', 'Mostrar este jogo')],
          },
        ],
      },
      {
        title: 'Medalhas',
        fields: [
          toggle('show_badges', 'Mostrar a secção de medalhas'),
          text('badges_kicker', 'Etiqueta da secção', 'Medalhas', { max: 40 }),
          text('badges_title', 'Título da secção', 'Conquistas.'),
          text('badges_text', 'Texto da secção', 'Joga todos os dias para manter a série e desbloquear medalhas.', { max: 200 }),
          {
            key: 'badges', type: 'cards', label: 'Medalhas', def: J.badges.map((b) => ({ ...b })), fixed: true, itemTitle: 'name',
            fields: [text('name', 'Nome', '', { max: 50 }), text('icon', 'Ícone (emoji)', '', { max: 8 }), text('desc', 'Como se conquista', '', { max: 120 })],
          },
        ],
      },
      {
        title: 'Níveis e pontos',
        fields: [
          { key: 'level_names', type: 'names', label: 'Nomes dos níveis (um por linha, do mais baixo ao mais alto)', def: J.level_names, min: 1, max: 12, hint: 'A cada 2 níveis muda para o nome seguinte.' },
          { key: 'xp_per_level', type: 'number', label: 'XP necessários para subir de nível', def: 120, min: 20, max: 5000 },
        ],
      },
      {
        title: 'Textos de botões e do resultado',
        fields: [
          text('lbl_level', 'Palavra "Nível"', 'Nível', { max: 20 }),
          text('lbl_next', 'Texto "XP para o nível"', 'XP para o nível', { max: 40 }),
          text('lbl_record', 'Palavra "Recorde"', 'Recorde', { max: 20 }),
          text('lbl_no_record', 'Texto sem recorde', 'Ainda sem recorde', { max: 40 }),
          text('lbl_play', 'Botão de cada jogo', 'Jogar →', { max: 30 }),
          text('result_good', 'Resultado bom', 'Excelente trabalho!', { max: 50 }),
          text('result_ok', 'Resultado fraco', 'Boa tentativa!', { max: 50 }),
          text('btn_again', 'Botão "Jogar outra vez"', 'Jogar outra vez', { max: 40 }),
          text('btn_back', 'Botão "Voltar aos jogos"', 'Voltar aos jogos', { max: 40 }),
        ],
      },
      {
        title: 'Palavras, frases e verbos dos jogos',
        hint: 'Estas listas alimentam os jogos. Escreva uma linha por item. Se uma lista ficar com poucos itens, o site usa a original.',
        fields: [
          { key: 'vocab', type: 'rows', label: 'Vocabulário: português ; inglês ; francês ; espanhol', def: J.vocab, cols: 4, min: 12, hint: 'Exemplo: maçã ; apple ; pomme ; manzana. Mínimo 12 linhas.' },
          { key: 'sentences', type: 'sentences', label: 'Frases para completar (por idioma)', def: J.sentences, min: 4, hint: 'Exemplo: She ___ to school every day. ; goes ; go | goes | going. Use ___ no lugar a completar; a resposta tem de estar nas opções.' },
          { key: 'irregular', type: 'rows', label: 'Verbos irregulares (inglês): base ; passado ; particípio', def: J.irregular, cols: 3, min: 6, hint: 'Exemplo: go ; went ; gone. Mínimo 6 linhas.' },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ AFA CONNECT
  connect: {
    title: 'AFA Connect',
    page: 'connect/index.html',
    url: '../connect/',
    intro: 'Textos, cartões e botões da página AFA Connect. Pode acrescentar, apagar e reordenar cartões.',
    sections: [
      {
        title: 'Topo da página',
        fields: [
          text('eyebrow', 'Etiqueta pequena', 'AFA Connect · em preparação'),
          text('hero_title_1', 'Título — linha 1', 'Conectar talento.', { max: 80 }),
          text('hero_title_2', 'Título — linha 2 (a cores)', 'Capitalizar ideias.', { max: 80 }),
          area('hero_text', 'Texto de apresentação', 'O AFA Connect vai aproximar jovens com sonhos, empreendedores e investidores numa só experiência de aprendizagem, oportunidades e conversas. Esta página mostra o que já existe e o que está a ser construído.'),
          image('hero_bg', 'Imagem de fundo do topo (opcional)'),
        ],
      },
      {
        title: 'O que já pode usar',
        fields: [
          toggle('show_available', 'Mostrar esta secção'),
          text('sec1_kicker', 'Etiqueta da secção', 'O que já pode usar', { max: 60 }),
          text('sec1_title', 'Título da secção', 'Comunidade e sala online, hoje.'),
          area('sec1_text', 'Texto da secção', 'A ponte entre pessoas já funciona na área Dreams2Reality da Academia.', { max: 300 }),
          text('go_label', 'Texto da ligação em cada cartão', 'Abrir →', { max: 30 }),
          {
            key: 'available', type: 'cards', label: 'Cartões', max: 12, addLabel: 'Novo cartão', itemTitle: 'title',
            def: [
              { title: 'Conversas', text: 'Canais para toda a comunidade, empreendedores e investidores, com mensagens em tempo real.', badge: 'Disponível', link: '../d2r/#/messages' },
              { title: 'Sala de eventos online', text: 'Eventos com inscrição, contagem decrescente e videoconferência integrada.', badge: 'Disponível', link: '../d2r/#/events' },
              { title: 'Atendimento direto', text: 'Fale com a Academia sobre cursos, serviços e parcerias.', badge: 'Disponível', link: '../atendimento.html' },
            ],
            fields: [text('title', 'Título', '', { max: 80 }), area('text', 'Texto', '', { max: 300, rows: 2 }), text('badge', 'Etiqueta (ex.: Disponível)', '', { max: 30 }), link('link', 'Ligação (https://… ou nome.html)')],
          },
        ],
      },
      {
        title: 'Em preparação',
        fields: [
          toggle('show_upcoming', 'Mostrar esta secção'),
          text('sec2_kicker', 'Etiqueta da secção', 'Em preparação', { max: 60 }),
          text('sec2_title', 'Título da secção', 'O que vem a seguir.'),
          area('sec2_text', 'Texto da secção', 'Já existe um protótipo da aplicação móvel. Estas funções precisam de ligação a serviços reais antes de serem abertas ao público.', { max: 300 }),
          {
            key: 'upcoming', type: 'cards', label: 'Cartões', max: 12, addLabel: 'Novo cartão', itemTitle: 'title',
            def: [
              { title: 'Alcance e campanhas', text: 'Preparar campanhas por público e canal, com convite para aderir aos serviços da Academia. Exige consentimento e opt-out dos destinatários.', badge: 'Em preparação', link: '' },
              { title: 'Sala de reuniões', text: 'Encontros ao vivo entre jovens, mentores e empreendedores, com agenda e participantes.', badge: 'Em preparação', link: '' },
              { title: 'Investidores e capital', text: 'Visibilidade para projetos e acompanhamento do contacto com investidores. Sujeito a enquadramento jurídico antes de qualquer captação.', badge: 'Em preparação', link: '' },
              { title: 'Aplicação móvel', text: 'Versão para telemóvel (iOS e Android) com notificações. O protótipo está nos ficheiros do projeto.', badge: 'Em preparação', link: '' },
            ],
            fields: [text('title', 'Título', '', { max: 80 }), area('text', 'Texto', '', { max: 300, rows: 2 }), text('badge', 'Etiqueta', '', { max: 30 }), link('link', 'Ligação (opcional)')],
          },
        ],
      },
      {
        title: 'Chamada final',
        fields: [
          toggle('show_cta', 'Mostrar esta secção'),
          text('cta_kicker', 'Etiqueta', 'Quer participar?', { max: 60 }),
          text('cta_title', 'Título', 'Entre na comunidade.'),
          area('cta_text', 'Texto', 'Crie a sua conta na área Dreams2Reality ou fale com a equipa da Academia.', { max: 300 }),
          text('cta_label', 'Texto do botão', 'Criar conta', { max: 40 }),
          link('cta_link', 'Ligação do botão', '../d2r/#/sign-up'),
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ SABER DIGITAL (LOJA)
  loja: {
    title: 'Saber Digital',
    page: 'loja/index.html',
    url: '../loja/',
    intro: 'Página inicial da loja Saber Digital. Os produtos, as categorias e as encomendas continuam em "Gestão da loja".',
    sections: [
      {
        title: 'Definições da loja',
        hint: 'Estas são as mesmas definições que existem em "Gestão da loja → Definições".',
        fields: [
          { key: 'store_name', source: 'shop_settings', type: 'text', label: 'Nome da loja', required: true, max: 120 },
          { key: 'tagline', source: 'shop_settings', type: 'text', label: 'Frase curta (rodapé)', max: 160 },
          { key: 'hero_title', source: 'shop_settings', type: 'text', label: 'Título principal da página inicial', max: 160 },
          { key: 'hero_text', source: 'shop_settings', type: 'textarea', label: 'Texto de apresentação', max: 600 },
          { key: 'whatsapp', source: 'shop_settings', type: 'text', label: 'WhatsApp da loja (só números, com indicativo)', max: 30 },
          { key: 'pay_instructions', source: 'shop_settings', type: 'textarea', label: 'Instruções de pagamento (aparecem na encomenda)', max: 1500, rows: 6 },
        ],
      },
      {
        title: 'Topo da página inicial',
        fields: [
          text('eyebrow_a', 'Etiqueta — parte 1', 'ACADEMY DIGITAL STORE', { max: 50 }),
          text('eyebrow_b', 'Etiqueta — parte 2', 'APRENDER • EVOLUIR', { max: 50 }),
          text('hero_cta', 'Texto do botão principal', 'Explorar a loja', { max: 40 }),
          text('hero_note', 'Nota ao lado do botão', 'Acesso digital após confirmação', { max: 80 }),
          image('hero_bg', 'Imagem de fundo do topo (opcional)'),
        ],
      },
      {
        title: 'Pesquisa e categorias',
        fields: [
          toggle('show_search', 'Mostrar a caixa de pesquisa'),
          text('search_label', 'Pergunta da pesquisa', 'O que precisas de estudar?', { max: 80 }),
          text('search_placeholder', 'Texto de exemplo no campo', 'Ex.: gramática, verbos, worksheets', { max: 80 }),
          text('search_btn', 'Botão de pesquisa', 'Procurar', { max: 30 }),
          toggle('show_chips', 'Mostrar a lista de categorias'),
        ],
      },
      {
        title: 'Painel de objetivos',
        fields: [
          toggle('show_discovery', 'Mostrar esta secção'),
          text('discovery_eyebrow', 'Etiqueta', 'RECOMENDAÇÃO INTELIGENTE', { max: 50 }),
          text('discovery_title', 'Título', 'O que queres conquistar hoje?'),
          area('discovery_text', 'Texto', 'Escolhe o teu objetivo e encontra materiais que combinam com ele.', { max: 300 }),
          {
            key: 'goals', type: 'cards', label: 'Objetivos (cartões)', max: 6, addLabel: 'Novo objetivo', itemTitle: 'title',
            def: [
              { icon: 'Aa', title: 'Melhorar o inglês', sub: 'Vocabulário e gramática', q: 'inglês' },
              { icon: '▤', title: 'Preparar aulas', sub: 'Fichas e recursos práticos', q: 'worksheet' },
              { icon: '⌁', title: 'Começar do zero', sub: 'Aprende passo a passo', q: 'beginner' },
            ],
            fields: [text('icon', 'Ícone (símbolo curto)', '', { max: 6 }), text('title', 'Título', '', { max: 60 }), text('sub', 'Subtítulo', '', { max: 80 }), text('q', 'O que procurar ao clicar', '', { max: 60 })],
          },
        ],
      },
      {
        title: 'Produtos em destaque',
        fields: [
          toggle('show_featured', 'Mostrar a secção de produtos'),
          text('featured_title', 'Título (quando há produtos em destaque)', 'Em destaque', { max: 60 }),
          text('all_title', 'Título (sem produtos em destaque)', 'Descobre os materiais', { max: 60 }),
          text('see_all', 'Ligação "Ver tudo"', 'Ver tudo', { max: 30 }),
        ],
      },
      {
        title: 'Como comprar',
        fields: [
          toggle('show_steps', 'Mostrar esta secção'),
          text('how_title', 'Título', 'Como comprar', { max: 60 }),
          {
            key: 'steps', type: 'cards', label: 'Passos', max: 6, addLabel: 'Novo passo', itemTitle: 'title',
            def: [
              { title: 'Escolhe', text: 'Adiciona ao carrinho o que precisas. Não é preciso criar conta.' },
              { title: 'Paga', text: 'Faz o pagamento com os dados que vês na tua encomenda e envia o comprovativo.' },
              { title: 'Descarrega', text: 'Assim que confirmarmos o pagamento, o download fica disponível na tua encomenda.' },
            ],
            fields: [text('title', 'Título do passo', '', { max: 50 }), area('text', 'Texto', '', { max: 240, rows: 2 })],
          },
        ],
      },
      {
        title: 'Menu e rodapé',
        fields: [
          text('nav_academy', 'Menu: Academia', 'Academia', { max: 30 }),
          text('nav_games', 'Menu: Jogos', 'Jogos', { max: 30 }),
          text('nav_areas', 'Menu: Áreas', 'Áreas', { max: 30 }),
          text('nav_shop', 'Menu: Loja', 'Loja', { max: 30 }),
          text('nav_orders', 'Menu: As minhas compras', 'As minhas compras', { max: 30 }),
          text('nav_cart', 'Menu: Carrinho', 'Carrinho', { max: 30 }),
          text('foot_wa', 'Rodapé: WhatsApp', 'Falar por WhatsApp', { max: 40 }),
          text('foot_areas', 'Rodapé: Todas as áreas', 'Todas as áreas', { max: 40 }),
          toggle('show_foot_admin', 'Mostrar a ligação "Área de gestão" no rodapé'),
          text('foot_admin', 'Rodapé: Área de gestão', 'Área de gestão', { max: 40 }),
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ DREAMS2REALITY
  d2r: {
    title: 'Dreams2Reality (D2R)',
    page: 'd2r/index.html',
    url: '../d2r/',
    intro: 'A D2R tem contas e dados próprios. Aqui muda o logótipo, o ícone e qualquer texto que a plataforma mostra. A estrutura e as cores fazem parte do programa compilado e não se mudam aqui.',
    sections: [
      {
        title: 'Marca',
        fields: [
          image('logo', 'Logótipo da D2R (cabeçalho e ecrãs de entrada)', { hint: 'Substitui o logótipo atual. PNG, JPG ou WebP.' }),
          image('favicon', 'Ícone do separador do navegador', { hint: 'Imagem pequena e quadrada (PNG).' }),
        ],
      },
      {
        title: 'Textos da plataforma',
        hint: 'Para mudar qualquer texto que a D2R mostre: escreva o texto atual exatamente como aparece no ecrã e o novo texto. A troca vale para toda a plataforma D2R (títulos, botões, avisos, menus).',
        fields: [
          {
            key: 'texts', type: 'cards', label: 'Textos a mudar', max: 60, addLabel: 'Novo texto', itemTitle: 'from', def: [],
            fields: [text('from', 'Texto atual (como aparece no ecrã)', '', { max: 200 }), area('to', 'Novo texto', '', { max: 400, rows: 2 })],
          },
        ],
      },
    ],
  },
};

export const AREA_KEYS = Object.keys(AREA_SCHEMAS);
