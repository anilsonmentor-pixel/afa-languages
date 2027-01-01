import { html, raw } from './html.js';
import { parseCount } from './fx.js';

// Ícones de traço (viewBox 24). Só caminhos fixos definidos aqui; nomes desconhecidos não geram HTML.
const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  users: 'M16 8a4 4 0 11-8 0 4 4 0 018 0zM4 21c0-4 3.5-6 8-6s8 2 8 6',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13',
  clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  check: 'M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6',
  chart: 'M4 20V11M10 20V4M16 20v-7M2 20h20',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  folder: 'M3 6h6l2 2h10v11H3z',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12h.01',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  'eye-off': 'M3 3l18 18M10.6 6.2A9.8 9.8 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.7M6.6 7.6A16.5 16.5 0 002 12s4 7 10 7a9.6 9.6 0 004.4-1',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 13A9 9 0 1111 3a7 7 0 0010 10z',
  cloud: 'M7 18a5 5 0 01-.9-9.9A6 6 0 0117.7 9 4.5 4.5 0 0117.5 18zM12 11v6M9.5 13.5L12 11l2.5 2.5',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  clip: 'M20 11.5l-8.2 8.2a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.4 8.4a1.7 1.7 0 01-2.4-2.4l7.7-7.7',
  send: 'M4 12l16-8-6 16-3-7zM11 13l9-9',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  game: 'M6 8h12a3 3 0 013 3v4a3 3 0 01-5 2l-1-1H9l-1 1a3 3 0 01-5-2v-4a3 3 0 013-3zM8 10v4M6 12h4M16 11h.01M18 13h.01',
  bag: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2',
  rocket: 'M5 19c0-3 1-4 3-5M14 4c4 0 6 2 6 6-2 4-5 6-8 7l-5-5c1-3 3-6 7-8zM9 15l-3 3M15 9h.01',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  cog: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 1a7 7 0 00-2-1l-.5-2h-5L9 7a7 7 0 00-2 1L5 7l-2 4 2 1a7 7 0 000 2l-2 1 2 4 2-1a7 7 0 002 1l.5 2h5l.5-2a7 7 0 002-1l2 1 2-4-2-1a7 7 0 000-2z',
  refresh: 'M20 12a8 8 0 11-2.3-5.7M20 4v5h-5',
};

export const hasIcon = (name) => typeof name === 'string' && Object.prototype.hasOwnProperty.call(ICONS, name);

export const icon = (name) =>
  hasIcon(name)
    ? html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONS[name]}"/></svg>`
    : raw('');

// Aviso temporário. Clicar fecha-o; a barra inferior mostra o tempo restante.
export function toast(message, kind = 'info') {
  const box = document.getElementById('toast');
  if (!box) return;
  const ms = kind === 'error' ? 7000 : 4000;
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = message; // textContent: nunca interpreta HTML
  const bar = document.createElement('span');
  bar.className = 'toast-bar';
  bar.style.animationDuration = `${ms}ms`;
  el.appendChild(bar);
  box.appendChild(el);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
  };
  el.addEventListener('click', close);
  setTimeout(close, ms);
}

export const loading = () =>
  html`<div class="skeleton" role="status"><span class="sr-only">A carregar…</span><span class="sk sk-title"></span><span class="sk sk-line w80"></span><span class="sk sk-line w60"></span><span class="sk sk-block"></span></div>`;
export const empty = (text) => html`<p class="state state-empty">${text}</p>`;
export const errorBox = (text) => html`<p class="state state-error" role="alert">${text}</p>`;

// Cartão de indicador. Valores numéricos (12, 85%) ganham contagem animada (ver fx.animateCounts).
// Com href, o cartão inteiro é uma ligação para a página correspondente.
export function tile(value, label, iconName, href) {
  const c = parseCount(value);
  const attrs = c ? raw(` data-count="${c.to}" data-decimals="${c.decimals}" data-suffix="${c.suffix}"`) : '';
  const ico = hasIcon(iconName) ? html`<span class="tile-ico">${icon(iconName)}</span>` : '';
  const body = html`${ico}<span class="tile-value"${attrs}>${value}</span><span class="tile-label">${label}</span>`;
  return href ? html`<a class="tile tile-link" href="${href}">${body}</a>` : html`<div class="tile">${body}</div>`;
}
export const pill = (kind, text) => html`<span class="pill pill-${kind}">${text}</span>`;
