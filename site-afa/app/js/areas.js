import { html, mount } from './html.js';
import { icon } from './ui.js';
import { stagger } from './fx.js';

// Áreas da Academia abertas dentro do software, depois do login.
// `url` é relativo à pasta /app/. O parâmetro embed=1 diz à área para esconder o cabeçalho
// e o rodapé do site (o menu e o cabeçalho do software passam a ser os únicos).
export const AREAS = [
  {
    path: 'jogos',
    icon: 'game',
    title: 'Sala de Jogos',
    url: '../jogos/',
    badge: 'Novo',
    text: '10 jogos para praticar vocabulário, gramática e pronúncia em 4 idiomas.',
    points: ['XP, níveis e medalhas', 'Desafio diário', 'Funciona no telemóvel'],
    roles: ['admin', 'teacher', 'student'],
  },
  {
    path: 'loja',
    icon: 'bag',
    title: 'Loja Saber Digital',
    url: '../loja/',
    badge: 'Disponível',
    text: 'E-books, worksheets e planos de aula em formato digital, com descarga segura.',
    points: ['Compra e descarga online', 'As minhas compras', 'Mesma conta da Academia'],
    roles: ['admin', 'teacher', 'student'],
  },
  {
    path: 'gestao-loja',
    icon: 'cog',
    title: 'Gestão da loja',
    url: '../loja/admin/',
    badge: 'Administração',
    text: 'Produtos, encomendas e definições da loja.',
    points: ['Produtos e preços', 'Encomendas e pagamentos'],
    roles: ['admin'],
    secondary: true,
  },
  {
    path: 'd2r',
    icon: 'rocket',
    title: 'Dreams2Reality',
    url: '../d2r/',
    badge: 'Disponível',
    text: 'Comunidade de empreendedores: conversas por canais, eventos online com sala de vídeo e painel pessoal.',
    points: ['Conversas em tempo real', 'Sala de eventos online', 'Notificações e painel interativo'],
    roles: ['admin', 'teacher', 'student'],
    note: 'O Dreams2Reality tem contas próprias: na primeira vez, crie ou inicie sessão na comunidade.',
  },
  {
    path: 'connect',
    icon: 'link',
    title: 'AFA Connect',
    url: '../connect/',
    badge: 'Em preparação',
    soon: true,
    text: 'Ponte entre jovens com sonhos, empreendedores e investidores, com alcance e sala de reuniões.',
    points: ['Protótipo móvel criado', 'Backend e campanhas em preparação'],
    roles: ['admin', 'teacher', 'student'],
  },
];

export const areasFor = (role) => AREAS.filter((a) => a.roles.includes(role));

export const embedUrl = (area) => `${area.url}?embed=1`;

// ---------- página "Áreas" (visão geral) ----------
export async function areasPage(el, ctx) {
  const list = areasFor(ctx.role).filter((a) => !a.secondary);
  mount(
    el,
    html`<section class="hero-band">
  <div class="hero-band-text"><p class="hero-date">Ecossistema Anilson Fluent Academy</p><h1 id="page-title" tabindex="-1">Tudo da Academia, num só lugar</h1><p>Jogos, loja, comunidade e conexões, sem sair do software. Entra numa área pelo menu ou pelos cartões abaixo.</p></div>
  <span class="hero-glow" aria-hidden="true"></span>
</section>
<div class="area-grid">${list.map(
      (a, i) => html`<a class="area-card" href="#/${a.path}">
  <span class="area-num">${String(i + 1).padStart(2, '0')}</span>
  <span class="area-ico">${icon(a.icon)}</span>
  <h2>${a.title}</h2>
  <p>${a.text}</p>
  <ul>${a.points.map((p) => html`<li>${p}</li>`)}</ul>
  <span class="area-foot"><span class="area-badge${a.soon ? ' soon' : ''}">${a.badge}</span><span class="area-go">Abrir →</span></span>
</a>`
    )}</div>
${ctx.role === 'admin' ? html`<p class="area-admin"><a class="btn btn-small" href="#/gestao-loja">${icon('cog')}<span>Gestão da loja</span></a></p>` : ''}`
  );
  stagger(el, '.area-card');
}

// ---------- uma área aberta dentro do software ----------
export function areaFrame(area) {
  return async function render(el) {
    const src = embedUrl(area);
    mount(
      el,
      html`<div class="frame-head">
  <h1 id="page-title" tabindex="-1">${area.title}</h1>
  <span class="frame-actions"><button type="button" class="btn btn-small" data-reload>${icon('refresh')}<span>Recarregar</span></button><a class="btn btn-small" href="${area.url}" target="_blank" rel="noopener">${icon('globe')}<span>Abrir em separado</span></a></span>
</div>
${area.note ? html`<p class="frame-note" role="note">${area.note}</p>` : ''}
<div class="frame-box is-loading"><p class="frame-state" role="status">A abrir ${area.title}…</p><iframe class="area-frame" title="${area.title}" src="${src}" allow="camera; microphone; display-capture; fullscreen; clipboard-write" referrerpolicy="same-origin"></iframe></div>`
    );
    const box = el.querySelector('.frame-box');
    const frame = box.querySelector('iframe');
    frame.addEventListener('load', () => box.classList.remove('is-loading'));
    el.querySelector('[data-reload]').addEventListener('click', () => {
      box.classList.add('is-loading');
      frame.src = src;
    });
  };
}

// ---------- faixa de acesso rápido (painel Início) ----------
export function areasStrip(role) {
  const list = areasFor(role).filter((a) => !a.secondary);
  return html`<section class="areas-strip" aria-label="Áreas da Academia">
  <div class="areas-strip-head"><h2>Áreas da Academia</h2><a href="#/areas">Ver todas →</a></div>
  <div class="areas-strip-row">${list.map((a) => html`<a class="strip-card" href="#/${a.path}"><span class="area-ico">${icon(a.icon)}</span><span><strong>${a.title}</strong><small>${a.badge}</small></span></a>`)}</div>
</section>`;
}
