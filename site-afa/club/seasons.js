// AFA ENGLISH CLUB — motor de estações / temas.
// TUDO o que muda o visual (cores, textos, fundo, efeitos, guirlanda, datas automáticas) vive aqui ou na
// definição guardada pelo administrador (painel > AFA English Club > Aparência → site_settings.club_theme).
// Para ADICIONAR uma estação nova sem programar: painel > Aparência > "Nova estação".
// Para mudar uma estação existente: painel > Aparência > escolher a estação > editar > Guardar.

const SUPABASE_URL = 'https://mnskaezqmergkvzemkdg.supabase.co';
const KEY = 'sb_publishable_SwGLDTloUjN0NauHBWjM-Q_AAyEZu1L';
export const SETTING_KEY = 'club_theme';
const LS_CSS = 'afa-club-theme-css';
const LS_CFG = 'afa-club-theme-cfg';

export const FX_TYPES = {
  none: 'Nenhum', snow: 'Neve ❄️', sparkle: 'Estrelas a brilhar ✨', confetti: 'Confetis 🎉', fireworks: 'Fogo de artifício 🎆',
  leaves: 'Folhas a cair 🍂', petals: 'Pétalas 🌸', rain: 'Chuva 🌧️', hearts: 'Corações 💖', bubbles: 'Bolhas / calor ☀️', emoji: 'Emojis a cair (à escolha)',
};
export const ARTS = { tree: 'Árvore de Natal 🎄', fireworks: 'Fogo de artifício 🎆', sun: 'Sol ☀️', egg: 'Ovos de Páscoa 🥚', heart: 'Corações 💖', cloud: 'Nuvem de chuva 🌧️', leaves: 'Folhas 🍂', burst: 'Explosão de cor 🎉', none: 'Sem ilustração' };
export const PATTERNS = { none: 'Liso', snow: 'Flocos de neve', stars: 'Estrelas', dots: 'Pontos', hearts: 'Corações', waves: 'Ondas', leaves: 'Folhas' };

// ---------- Predefinições ----------
export const PRESETS = {
  natal: {
    label: 'Natal', emoji: '🎄',
    c: { bg: '#f7efe3', bg2: '#ecdcc3', ink: '#14281d', mut: '#5f6f63', pri: '#0e3b28', pri2: '#1f7048', acc: '#f0b93b', acc2: '#c8202f', card: '#fffdf8' },
    hero: { kicker: '🎄 Feliz Natal', title: 'Feliz Natal,\n*{nome}*!', text: 'Neste Natal, oferece-te o melhor presente: falar inglês com confiança. Entra numa sala, completa um desafio e soma pontos para o certificado.', image: '', art: 'tree' },
    fx: [{ type: 'snow', count: 90, speed: 1, size: 1, wind: 0.3, color: '#ffffff', chars: '' }, { type: 'sparkle', count: 14, speed: 1, size: 1, wind: 0, color: '#f6d776', chars: '' }],
    deco: { garland: true, pattern: 'snow', frost: true, ribbon: '🎁 Presente de Natal: aproveita as Speaking Rooms e os desafios especiais desta época!', ribbonUrl: '' },
  },
  anonovo: {
    label: 'Ano Novo', emoji: '🎆',
    c: { bg: '#0b1030', bg2: '#16134a', ink: '#f4f1ff', mut: '#a9a6d6', pri: '#1a1658', pri2: '#4a35c9', acc: '#ffc83d', acc2: '#ff4f8b', card: '#171a4a' },
    hero: { kicker: '🎆 Feliz Ano Novo', title: 'Novo ano,\n*novo inglês*, {nome}!', text: 'Define a tua meta de inglês para o novo ano. Cada sessão, material e desafio aproxima-te da fluência.', image: '', art: 'fireworks' },
    fx: [{ type: 'fireworks', count: 6, speed: 1, size: 1, wind: 0, color: '', chars: '' }, { type: 'confetti', count: 40, speed: 1, size: 1, wind: 0.2, color: '', chars: '' }],
    deco: { garland: false, pattern: 'stars', frost: false, ribbon: '🥂 Feliz Ano Novo! Que este seja o teu ano de fluência.', ribbonUrl: '' },
  },
  amor: {
    label: 'Dia dos Namorados', emoji: '💖',
    c: { bg: '#fff1f3', bg2: '#ffd9e0', ink: '#3a1020', mut: '#8a5a68', pri: '#8f1239', pri2: '#e0245e', acc: '#ffb703', acc2: '#ff5d8f', card: '#ffffff' },
    hero: { kicker: '💖 Dia dos Namorados', title: 'Aprende com\n*amor*, {nome}', text: 'Pratica inglês com quem gostas: convida um amigo para o Club e subam juntos no ranking.', image: '', art: 'heart' },
    fx: [{ type: 'hearts', count: 28, speed: 1, size: 1, wind: 0.1, color: '#ff5d8f', chars: '' }],
    deco: { garland: false, pattern: 'hearts', frost: false, ribbon: '', ribbonUrl: '' },
  },
  pascoa: {
    label: 'Páscoa', emoji: '🐣',
    c: { bg: '#f6f3ff', bg2: '#e4f6e8', ink: '#2a2147', mut: '#6e668f', pri: '#4b3a9a', pri2: '#7b61d9', acc: '#ffc94d', acc2: '#5cc98a', card: '#ffffff' },
    hero: { kicker: '🐣 Feliz Páscoa', title: 'Feliz Páscoa,\n*{nome}*!', text: 'Uma época de renovação: renova também o teu inglês com novos desafios e materiais.', image: '', art: 'egg' },
    fx: [{ type: 'petals', count: 30, speed: 1, size: 1, wind: 0.2, color: '#ffb3d1', chars: '' }],
    deco: { garland: false, pattern: 'dots', frost: false, ribbon: '', ribbonUrl: '' },
  },
  independencia: {
    label: 'Independência de Angola', emoji: '🇦🇴',
    c: { bg: '#fff6e8', bg2: '#f7dcc0', ink: '#1a0d0d', mut: '#6d5757', pri: '#16110f', pri2: '#c4121f', acc: '#f7c600', acc2: '#c4121f', card: '#fffdf9' },
    hero: { kicker: '🇦🇴 11 de Novembro', title: 'Orgulho de ser\n*angolano*, {nome}!', text: 'Celebramos Angola com inglês: aprende, pratica e abre portas ao mundo.', image: '', art: 'burst' },
    fx: [{ type: 'confetti', count: 60, speed: 1, size: 1, wind: 0.2, color: '', chars: '' }],
    deco: { garland: false, pattern: 'stars', frost: false, ribbon: '', ribbonUrl: '' },
  },
  chuvas: {
    label: 'Época das chuvas', emoji: '🌧️',
    c: { bg: '#eaf2f6', bg2: '#d3e3ec', ink: '#10283a', mut: '#5b7385', pri: '#0f3a55', pri2: '#2a7aa8', acc: '#ffd166', acc2: '#3fb6a8', card: '#ffffff' },
    hero: { kicker: '🌧️ Dias de estudo', title: 'Chove lá fora,\n*estuda cá dentro*, {nome}', text: 'O melhor dia para praticar inglês é hoje. Escolhe um material e soma pontos.', image: '', art: 'cloud' },
    fx: [{ type: 'rain', count: 110, speed: 1, size: 1, wind: 0.4, color: '#9fc7e0', chars: '' }],
    deco: { garland: false, pattern: 'dots', frost: false, ribbon: '', ribbonUrl: '' },
  },
  cacimbo: {
    label: 'Cacimbo (outono)', emoji: '🍂',
    c: { bg: '#f8efe2', bg2: '#ecd6b8', ink: '#2c1d10', mut: '#7c6650', pri: '#5a2d0c', pri2: '#b3541e', acc: '#f2a93b', acc2: '#d9622b', card: '#fffaf2' },
    hero: { kicker: '🍂 Tempo de cacimbo', title: 'Bom dia,\n*{nome}*', text: 'Dias frescos, mente focada: aproveita para avançar nos teus materiais e desafios.', image: '', art: 'leaves' },
    fx: [{ type: 'leaves', count: 24, speed: 1, size: 1, wind: 0.5, color: '', chars: '🍂🍁' }],
    deco: { garland: false, pattern: 'leaves', frost: false, ribbon: '', ribbonUrl: '' },
  },
  verao: {
    label: 'Verão / calor', emoji: '☀️',
    c: { bg: '#fff8e6', bg2: '#ffe3b0', ink: '#2a1a05', mut: '#7a6540', pri: '#0b5d73', pri2: '#13a3b5', acc: '#ff9f1c', acc2: '#ff5a5f', card: '#fffdf6' },
    hero: { kicker: '☀️ Energia de verão', title: 'Dias de sol,\n*inglês em alta*, {nome}', text: 'Aproveita a energia da estação: junta-te a uma sala de conversação e pratica ao ar livre da mente.', image: '', art: 'sun' },
    fx: [{ type: 'bubbles', count: 22, speed: 1, size: 1, wind: 0.1, color: '#ffffff', chars: '' }, { type: 'sparkle', count: 10, speed: 1, size: 1, wind: 0, color: '#ffd166', chars: '' }],
    deco: { garland: false, pattern: 'waves', frost: false, ribbon: '', ribbonUrl: '' },
  },
  padrao: {
    label: 'Padrão (sem estação)', emoji: '🇬🇧',
    c: { bg: '#eef1f8', bg2: '#dfe6f6', ink: '#0d1a44', mut: '#6a7596', pri: '#061546', pri2: '#1f5fe6', acc: '#f2b705', acc2: '#e3121f', card: '#ffffff' },
    hero: { kicker: '🇬🇧 AFA English Club', title: 'Olá,\n*{nome}*!', text: 'Continua a praticar: cada sessão, material e desafio soma pontos.', image: '', art: 'burst' },
    fx: [],
    deco: { garland: false, pattern: 'dots', frost: false, ribbon: '', ribbonUrl: '' },
  },
};

// Calendário automático (MM-DD). A primeira linha que apanhar a data de hoje ganha. Editável no painel.
export const DEFAULT_SCHEDULE = [
  { theme: 'natal', from: '12-01', to: '12-26' }, { theme: 'anonovo', from: '12-27', to: '01-06' },
  { theme: 'chuvas', from: '01-07', to: '02-07' }, { theme: 'amor', from: '02-08', to: '02-15' },
  { theme: 'chuvas', from: '02-16', to: '03-24' }, { theme: 'pascoa', from: '03-25', to: '04-25' },
  { theme: 'cacimbo', from: '06-01', to: '08-31' }, { theme: 'verao', from: '09-15', to: '11-04' },
  { theme: 'independencia', from: '11-05', to: '11-12' },
];
// mode 'auto' = segue o calendário; 'manual' = usa sempre `active`.
// scope: onde a estação se aplica (o Club aplica-se sempre). colors: além dos efeitos, muda as cores do site/painel/loja.
export const DEFAULT_CFG = { mode: 'auto', active: 'natal', fxOn: true, scope: { site: true, app: true, shop: true, colors: true }, schedule: DEFAULT_SCHEDULE, themes: {}, custom: {} };

// ---------- Utilitários ----------
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function merge(a, b) {
  if (!isObj(a) || !isObj(b)) return b === undefined ? a : b;
  const o = { ...a };
  for (const k of Object.keys(b)) o[k] = isObj(a[k]) && isObj(b[k]) ? merge(a[k], b[k]) : b[k];
  return o;
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d);
export const normalizeCfg = (raw) => {
  const c = merge(clone(DEFAULT_CFG), isObj(raw) ? raw : {});
  if (!Array.isArray(c.schedule)) c.schedule = clone(DEFAULT_SCHEDULE);
  return c;
};
export const allThemes = (cfg) => {
  const out = {};
  for (const [id, p] of Object.entries(PRESETS)) out[id] = merge(clone(p), cfg.themes?.[id] || {});
  for (const [id, t] of Object.entries(cfg.custom || {})) out[id] = merge(clone(PRESETS.padrao), t || {});
  return out;
};
const md = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inRange = (t, from, to) => (from <= to ? t >= from && t <= to : t >= from || t <= to);
export function pickId(cfg, date = new Date()) {
  const themes = allThemes(cfg);
  if (cfg.mode === 'manual') return themes[cfg.active] ? cfg.active : 'padrao';
  const t = md(date);
  const hit = (cfg.schedule || []).find((r) => themes[r.theme] && /^\d\d-\d\d$/.test(r.from) && /^\d\d-\d\d$/.test(r.to) && inRange(t, r.from, r.to));
  return hit ? hit.theme : 'padrao';
}
export const resolve = (cfg, date) => { const id = pickId(cfg, date); return { id, ...allThemes(cfg)[id] }; };

// ---------- Fundo (padrões SVG) ----------
function patternUri(kind, c) {
  const col = encodeURIComponent(c.pri2);
  const g = {
    snow: `<g fill='none' stroke='${col}' stroke-width='1.4' stroke-linecap='round' opacity='.16'><path d='M30 14v32M16 30h28M20 20l20 20M40 20L20 40'/></g><circle cx='86' cy='86' r='2.4' fill='${col}' opacity='.16'/>`,
    stars: `<path d='M30 12l3.6 10.4 11 .2-8.8 6.6 3.2 10.6L30 33l-9 6.8 3.2-10.6-8.8-6.6 11-.2z' fill='${col}' opacity='.12'/><circle cx='88' cy='90' r='2' fill='${col}' opacity='.18'/>`,
    dots: `<circle cx='20' cy='20' r='2.4' fill='${col}' opacity='.14'/><circle cx='80' cy='70' r='2.4' fill='${col}' opacity='.14'/>`,
    hearts: `<path d='M30 44c-14-9-18-17-12-23 4-4 10-3 12 2 2-5 8-6 12-2 6 6 2 14-12 23z' fill='${col}' opacity='.11'/>`,
    waves: `<path d='M0 40q15-14 30 0t30 0 30 0' fill='none' stroke='${col}' stroke-width='2' opacity='.13'/>`,
    leaves: `<path d='M30 46c-16-4-20-22-4-32 16 6 18 24 4 32z' fill='${col}' opacity='.11'/>`,
  }[kind];
  if (!g) return 'none';
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='110' height='110'%3E${g.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/#/g, '%23').replace(/"/g, "'")}%3C/svg%3E")`;
}

// ---------- CSS ----------
export function themeCss(t) {
  const c = { ...PRESETS.padrao.c, ...(t.c || {}) };
  for (const k of Object.keys(c)) c[k] = hex(c[k], PRESETS.padrao.c[k]);
  const dark = lum(c.card) < 0.25;
  return `:root{--bg:${c.bg};--bg2:${c.bg2};--ink:${c.ink};--mut:${c.mut};--pri:${c.pri};--pri2:${c.pri2};--acc:${c.acc};--acc2:${c.acc2};--card:${c.card};--line:${dark ? 'rgba(255,255,255,.12)' : 'rgba(20,30,40,.09)'};--soft:${dark ? 'rgba(255,255,255,.06)' : 'rgba(20,30,40,.045)'};--on-pri:#fff;--on-acc:${lum(c.acc) > 0.45 ? '#241a00' : '#fff'};--pattern:${patternUri((t.deco || {}).pattern, c)};--scheme:${dark ? 'dark' : 'light'}}`;
}
function lum(h) { const n = parseInt(h.slice(1), 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); }

// ---------- Ilustrações do herói (cores vêm das variáveis CSS) ----------
const S = (v) => `style="fill:var(${v})"`;
export const ART_SVG = {
  tree: `<svg viewBox="0 0 400 360" aria-hidden="true"><ellipse cx="200" cy="334" rx="190" ry="26" fill="#fff" opacity=".9"/><rect x="186" y="286" width="28" height="42" rx="4" fill="#6b3f1d"/><path d="M200 170 92 292h216z" fill="#14573a"/><path d="M200 118 110 226h180z" fill="#1c7a50"/><path d="M200 66 126 160h148z" fill="#26a068"/><path d="M200 38l8 18 20 2-15 13 5 19-18-10-18 10 5-19-15-13 20-2z" ${S('--acc')}/><circle cx="170" cy="140" r="8" ${S('--acc2')}/><circle cx="226" cy="118" r="7" ${S('--acc')}/><circle cx="190" cy="206" r="9" ${S('--acc')}/><circle cx="240" cy="214" r="8" ${S('--acc2')}/><circle cx="150" cy="262" r="9" ${S('--acc2')}/><circle cx="214" cy="270" r="9" ${S('--acc')}/><circle cx="262" cy="278" r="7" ${S('--acc2')}/><path d="M104 224q50 14 96-4t90 4" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity=".8"/><rect x="40" y="290" width="52" height="42" rx="6" ${S('--acc2')}/><rect x="40" y="290" width="52" height="11" ${S('--acc')}/><rect x="62" y="290" width="8" height="42" ${S('--acc')}/><rect x="300" y="300" width="46" height="34" rx="6" ${S('--acc')}/><rect x="319" y="300" width="8" height="34" ${S('--acc2')}/><path d="M60 290q-16-22 2-26 6 10 0 26zM72 290q16-22-2-26-6 10 0 26z" ${S('--acc')}/></svg>`,
  fireworks: `<svg viewBox="0 0 400 360" aria-hidden="true"><g stroke-linecap="round" stroke-width="5" fill="none"><g stroke="var(--acc)" transform="translate(150 130)"><path d="M0-60v-30M0 60v30M-60 0h-30M60 0h30M-42-42l-22-22M42-42l22-22M-42 42l-22 22M42 42l22 22"/></g><g stroke="var(--acc2)" transform="translate(280 90) scale(.7)"><path d="M0-60v-30M0 60v30M-60 0h-30M60 0h30M-42-42l-22-22M42-42l22-22M-42 42l-22 22M42 42l22 22"/></g><g stroke="#fff" transform="translate(250 230) scale(.85)"><path d="M0-60v-30M0 60v30M-60 0h-30M60 0h30M-42-42l-22-22M42-42l22-22M-42 42l-22 22M42 42l22 22"/></g></g><circle cx="150" cy="130" r="9" ${S('--acc')}/><circle cx="280" cy="90" r="7" ${S('--acc2')}/><circle cx="250" cy="230" r="8" fill="#fff"/></svg>`,
  sun: `<svg viewBox="0 0 400 360" aria-hidden="true"><g stroke-linecap="round" stroke-width="10" stroke="var(--acc)"><path d="M200 40v40M200 280v40M60 180h40M300 180h40M101 81l28 28M271 251l28 28M299 81l-28 28M129 251l-28 28"/></g><circle cx="200" cy="180" r="72" ${S('--acc')}/><circle cx="200" cy="180" r="52" fill="#fff" opacity=".35"/><path d="M0 330q50-24 100 0t100 0 100 0 100 0v30H0z" ${S('--pri2')} opacity=".85"/></svg>`,
  egg: `<svg viewBox="0 0 400 360" aria-hidden="true"><g><path d="M130 300c-52 0-62-60-40-110 14-30 66-30 80 0 22 50 12 110-40 110z" ${S('--acc2')}/><path d="M92 220q38 20 76 0M96 258q34 18 68 0" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g><g><path d="M270 310c-58 0-70-68-44-124 16-34 74-34 88 0 26 56 14 124-44 124z" ${S('--acc')}/><circle cx="244" cy="230" r="9" fill="#fff"/><circle cx="290" cy="218" r="9" fill="#fff"/><circle cx="270" cy="270" r="9" fill="#fff"/></g><g><path d="M200 130c-30 0-36-34-22-60 8-16 36-16 44 0 14 26 8 60-22 60z" ${S('--pri2')}/><path d="M184 98l32 6" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g></svg>`,
  heart: `<svg viewBox="0 0 400 360" aria-hidden="true"><path d="M200 320C90 240 60 170 100 120c28-34 76-24 100 18 24-42 72-52 100-18 40 50 10 120-100 200z" ${S('--acc2')}/><path d="M120 130c14-16 38-12 50 6" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".7"/><path d="M330 90c-30-18-40-36-26-48 10-8 22-4 26 6 4-10 16-14 26-6 14 12 4 30-26 48z" ${S('--acc')}/><path d="M60 250c-22-14-30-28-20-37 8-6 17-3 20 5 3-8 12-11 20-5 10 9 2 23-20 37z" ${S('--acc')}/></svg>`,
  cloud: `<svg viewBox="0 0 400 360" aria-hidden="true"><path d="M110 200a60 60 0 0 1 8-120 80 80 0 0 1 150-8 64 64 0 0 1 20 128z" fill="#fff"/><g stroke-linecap="round" stroke-width="8" stroke="var(--pri2)"><path d="M130 230l-14 40M180 240l-14 40M230 230l-14 40M280 240l-14 40"/></g><g stroke-linecap="round" stroke-width="8" stroke="var(--acc)"><path d="M155 280l-10 28M205 290l-10 28M255 280l-10 28"/></g></svg>`,
  leaves: `<svg viewBox="0 0 400 360" aria-hidden="true"><path d="M200 320V170" stroke="#6b3f1d" stroke-width="9" stroke-linecap="round"/><path d="M200 190C120 190 90 120 120 64c70 8 100 60 80 126z" ${S('--acc2')}/><path d="M200 220c70 0 108-54 84-110-62 6-98 50-84 110z" ${S('--acc')}/><path d="M200 270c-62 0-92-40-76-86 54 2 86 36 76 86z" ${S('--pri2')}/></svg>`,
  burst: `<svg viewBox="0 0 400 360" aria-hidden="true"><circle cx="200" cy="180" r="120" ${S('--acc')} opacity=".95"/><circle cx="200" cy="180" r="84" ${S('--acc2')}/><circle cx="200" cy="180" r="44" fill="#fff"/><g fill="#fff"><circle cx="70" cy="80" r="9"/><circle cx="340" cy="110" r="7"/><circle cx="320" cy="290" r="10"/><circle cx="80" cy="280" r="6"/></g><path d="M200 30l10 22h24l-19 15 7 24-22-14-22 14 7-24-19-15h24z" ${S('--acc')}/></svg>`,
  none: '',
};

// ---------- Aplicação ----------
let current = null;
let cfgNow = null;
export const currentTheme = () => current || { id: 'padrao', ...PRESETS.padrao };
export const currentCfg = () => cfgNow || normalizeCfg(null);

function styleEl() { let s = document.getElementById('club-theme'); if (!s) { s = document.createElement('style'); s.id = 'club-theme'; document.head.appendChild(s); } return s; }
export function applyTheme(t, { fx = true, cfg } = {}) {
  current = t;
  const css = themeCss(t);
  styleEl().textContent = css;
  try { localStorage.setItem(LS_CSS, css); } catch { /* sem armazenamento */ }
  const b = document.body; if (!b) return;
  b.dataset.season = t.id; b.dataset.frost = (t.deco || {}).frost ? '1' : '0';
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = hex(t.c?.pri, '#061546');
  decorate(t);
  const on = fx && (cfg ? cfg.fxOn !== false : true);
  startFx(on ? t.fx || [] : []);
  window.dispatchEvent(new CustomEvent('club-theme', { detail: t }));
}

// Guirlanda de luzes + faixa de aviso
function decorate(t) {
  const d = t.deco || {};
  let g = document.getElementById('club-garland');
  if (d.garland) {
    if (!g) { g = document.createElement('div'); g.id = 'club-garland'; g.setAttribute('aria-hidden', 'true'); document.body.prepend(g); }
    const n = Math.ceil(innerWidth / 58) + 1;
    const cols = ['var(--acc2)', 'var(--acc)', '#42c27d', '#4fa3ff'];
    const wire = Array.from({ length: n }, (_, i) => `${i ? '' : 'M0 6 '}Q${i * 58 + 29} 38 ${(i + 1) * 58} 6`).join(' ');
    g.innerHTML = `<svg viewBox="0 0 ${n * 58} 40" width="${n * 58}" height="40"><path d="${wire}" fill="none" stroke="#2b2b2b" stroke-width="2"/></svg>` +
      Array.from({ length: n }, (_, i) => `<i style="left:${i * 58 + 29}px;top:17px;--c:${cols[i % cols.length]};animation-delay:${(i % 5) * 0.35}s"></i>`).join('');
  } else if (g) g.remove();
}
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => current && (current.deco || {}).garland && decorate(current), 250); });

// ---------- Efeitos (canvas) ----------
let cv; let ctx; let raf = 0; let layers = []; let W = 0; let H = 0; let last = 0;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const PALETTE = ['#ff5d8f', '#ffc83d', '#4fa3ff', '#42c27d', '#ffffff', '#b57bff'];
function size() { if (!cv) return; const dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
function spawn(L, first) {
  const s = (L.size || 1); const sp = (L.speed || 1);
  const base = { x: rnd(0, W), y: first ? rnd(0, H) : -20, ph: rnd(0, 6.28), col: L.color || PALETTE[(Math.random() * PALETTE.length) | 0] };
  switch (L.type) {
    case 'snow': { const z = rnd(0.4, 1); return { ...base, r: (1.2 + z * 3.2) * s, vy: (24 + z * 46) * sp, a: 0.45 + z * 0.5, z }; }
    case 'rain': return { ...base, y: first ? rnd(0, H) : -40, len: rnd(10, 22) * s, vy: rnd(520, 760) * sp, a: rnd(0.25, 0.6) };
    case 'confetti': return { ...base, w: rnd(6, 11) * s, h: rnd(3, 6) * s, vy: rnd(50, 110) * sp, rot: rnd(0, 6.28), vr: rnd(-4, 4), col: L.color || PALETTE[(Math.random() * PALETTE.length) | 0] };
    case 'petals': return { ...base, r: rnd(5, 9) * s, vy: rnd(22, 52) * sp, rot: rnd(0, 6.28), vr: rnd(-2, 2), a: 0.85 };
    case 'leaves': case 'emoji': { const ch = [...(L.chars || (L.type === 'leaves' ? '🍂🍁' : '🎁⭐'))].filter((c) => c.trim()); return { ...base, ch: ch[(Math.random() * ch.length) | 0] || '⭐', r: rnd(14, 24) * s, vy: rnd(28, 62) * sp, rot: rnd(0, 6.28), vr: rnd(-2, 2) }; }
    case 'hearts': return { ...base, y: first ? rnd(0, H) : H + 20, r: rnd(8, 18) * s, vy: -rnd(30, 70) * sp, a: rnd(0.35, 0.85) };
    case 'bubbles': return { ...base, y: first ? rnd(0, H) : H + 20, r: rnd(4, 16) * s, vy: -rnd(18, 48) * sp, a: rnd(0.25, 0.6) };
    case 'sparkle': return { ...base, y: rnd(0, H), r: rnd(5, 11) * s, ph: rnd(0, 6.28), sp: rnd(1.2, 2.8) * sp };
    default: return base;
  }
}
function heart(x, y, r) { ctx.beginPath(); ctx.moveTo(x, y + r * 0.35); ctx.bezierCurveTo(x - r, y - r * 0.3, x - r * 0.5, y - r, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.5, y - r, x + r, y - r * 0.3, x, y + r * 0.35); ctx.fill(); }
function star(x, y, r, a) { ctx.globalAlpha = a; ctx.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.22 : r; const an = (i * Math.PI) / 4; ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); }
function step(ts) {
  raf = requestAnimationFrame(step);
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
  ctx.clearRect(0, 0, W, H);
  for (const L of layers) {
    const wind = (L.cfg.wind ?? 0) * 40;
    if (L.cfg.type === 'fireworks') { fire(L, dt); continue; }
    for (let i = 0; i < L.ps.length; i++) {
      const p = L.ps[i]; p.ph += dt * 1.4;
      ctx.globalAlpha = p.a ?? 1; ctx.fillStyle = p.col; ctx.strokeStyle = p.col;
      switch (L.cfg.type) {
        case 'snow': p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 14 + wind * p.z) * dt; ctx.shadowColor = '#fff'; ctx.shadowBlur = 5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0; break;
        case 'rain': p.y += p.vy * dt; p.x += wind * 3 * dt; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + wind * 0.12, p.y + p.len); ctx.stroke(); break;
        case 'confetti': p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 22 + wind) * dt; p.rot += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.cos(p.ph))); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); break;
        case 'petals': p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 26 + wind) * dt; p.rot += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.28); ctx.fill(); ctx.restore(); break;
        case 'leaves': case 'emoji': p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 30 + wind) * dt; p.rot += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(p.rot) * 0.9); ctx.font = `${p.r}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.95; ctx.fillText(p.ch, 0, 0); ctx.restore(); break;
        case 'hearts': p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 18 + wind) * dt; heart(p.x, p.y, p.r); break;
        case 'bubbles': p.y += p.vy * dt; p.x += (Math.sin(p.ph) * 12 + wind) * dt; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.stroke(); ctx.globalAlpha = (p.a || 0.4) * 0.25; ctx.fill(); break;
        case 'sparkle': star(p.x, p.y, p.r * (0.4 + 0.6 * Math.abs(Math.sin(p.ph * p.sp * 0.7))), Math.abs(Math.sin(p.ph * p.sp * 0.7))); break;
        default: break;
      }
      const out = p.y > H + 40 || p.y < -60 || p.x < -60 || p.x > W + 60;
      if (out) L.ps[i] = spawn(L.cfg, false);
    }
  }
  ctx.globalAlpha = 1;
}
function fire(L, dt) {
  L.t = (L.t || 0) - dt;
  if (L.t <= 0 && L.ps.length < L.max * 40) {
    L.t = rnd(0.7, 1.6) / (L.cfg.speed || 1);
    const x = rnd(W * 0.1, W * 0.9); const y = rnd(H * 0.1, H * 0.5); const col = L.cfg.color || PALETTE[(Math.random() * 5) | 0]; const n = 34;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28; const v = rnd(70, 160) * (L.cfg.size || 1); L.ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col }); }
  }
  for (let i = L.ps.length - 1; i >= 0; i--) {
    const p = L.ps[i]; p.life -= dt * 0.7; p.vy += 90 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0) { L.ps.splice(i, 1); continue; }
    ctx.globalAlpha = p.life; ctx.fillStyle = p.col; ctx.shadowColor = p.col; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0;
  }
}
export function startFx(list) {
  cancelAnimationFrame(raf); raf = 0; layers = [];
  const act = (list || []).filter((l) => l && l.type && l.type !== 'none');
  if (!act.length || reduce()) { if (cv) cv.remove(); cv = null; return; }
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'club-fx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); ctx = cv.getContext('2d'); addEventListener('resize', size); }
  size();
  const k = innerWidth < 700 ? 0.55 : 1;
  layers = act.map((cfg) => { const L = { cfg, ps: [], max: Math.max(1, Math.round((cfg.count || 40) * k)) }; if (cfg.type !== 'fireworks') for (let i = 0; i < L.max; i++) L.ps.push(spawn(cfg, true)); return L; });
  last = performance.now(); raf = requestAnimationFrame(step);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (layers.length && !raf) { last = performance.now(); raf = requestAnimationFrame(step); } });

// ---------- Carregar do servidor ----------
export async function loadCfg() {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/site_settings?key=eq.${SETTING_KEY}&select=value`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    if (!r.ok) throw new Error(r.status);
    const rows = await r.json();
    const cfg = normalizeCfg(rows[0] ? JSON.parse(rows[0].value) : null);
    try { localStorage.setItem(LS_CFG, JSON.stringify(cfg)); } catch { /* */ }
    return cfg;
  } catch {
    try { return normalizeCfg(JSON.parse(localStorage.getItem(LS_CFG))); } catch { return normalizeCfg(null); }
  }
}
export async function initTheme() {
  let cfg = null;
  // Pré-visualização vinda do painel (Aparência > Pré-visualizar): só neste browser, nada é publicado.
  if (/[?&]preview=1/.test(location.search)) { try { cfg = normalizeCfg(JSON.parse(localStorage.getItem('afa-club-preview'))); } catch { /* */ } if (cfg) document.title = '[Pré-visualização] AFA English Club'; }
  if (!cfg) cfg = await loadCfg();
  cfgNow = cfg;
  applyTheme(resolve(cfg), { cfg });
  return cfg;
}

// ---------- Aplicação ao SITE TODO (páginas públicas, painel, loja, jogos…) ----------
// Chamado por assets/cms-theme.js, que todas as páginas já carregam. Não mexe no Club (tem o seu próprio arranque).
const GLOBAL_CSS = `#club-fx{position:fixed;inset:0;pointer-events:none;z-index:45}
#club-garland{position:absolute;top:0;left:0;right:0;height:34px;z-index:60;pointer-events:none;overflow:hidden}
#club-garland svg{position:absolute;left:0;top:0;opacity:.9}
#club-garland i{position:absolute;width:11px;height:16px;margin-left:-5px;border-radius:50% 50% 55% 55%;background:var(--c);box-shadow:0 0 12px 3px var(--c);animation:afa-blink 1.9s ease-in-out infinite}
@keyframes afa-blink{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.88)}}
.afa-ribbon{position:relative;z-index:59;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;padding:9px 44px 9px 16px;background:linear-gradient(90deg,var(--acc2),color-mix(in srgb,var(--acc2) 60%,var(--pri)));color:#fff;font:700 14px/1.4 system-ui,sans-serif;text-align:center}
.afa-ribbon a{color:#fff;background:rgba(255,255,255,.22);padding:3px 12px;border-radius:999px;text-decoration:none}
.afa-ribbon button{position:absolute;right:10px;top:50%;transform:translateY(-50%);width:28px;height:28px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:16px;line-height:1;cursor:pointer}
@media print{#club-fx,#club-garland,.afa-ribbon{display:none!important}}`;
const clean = () => { for (const id of ['afa-season-css', 'afa-season-base', 'club-garland', 'afa-ribbon']) document.getElementById(id)?.remove(); startFx([]); };
export async function initGlobal() {
  if (document.getElementById('ribbon-host') || !document.body) return;
  const path = location.pathname;
  const area = /\/app(\/|$)/.test(path) ? 'app' : /\/(loja|jogos)(\/|$)/.test(path) ? 'shop' : /\/d2r(\/|$)/.test(path) ? 'd2r' : 'site';
  const ctx = area === 'app' ? 'app' : area === 'shop' ? 'sub' : 'site';
  const cfg = await loadCfg(); cfgNow = cfg;
  const t = resolve(cfg);
  const scopeOn = (cfg.scope || {})[area === 'd2r' ? 'site' : area] !== false;
  const cacheKey = `afa-season-${ctx}`;
  if (!scopeOn || t.id === 'padrao') { try { localStorage.removeItem(cacheKey); } catch { /* */ } clean(); return; }
  current = t;
  // Cores: reutiliza o mapeamento do gestor de cores do site (cms-core), por cima das cores atuais.
  let css = '';
  if ((cfg.scope || {}).colors !== false && area !== 'd2r') {
    try {
      const { themeCss: cmsCss } = await import('../assets/cms-core.js');
      const c = t.c; const darkT = lum(hex(c.card, '#ffffff')) < 0.25;
      css = cmsCss({ theme_primary: hex(c.pri2, '#1f5fe6'), theme_navy: hex(c.pri, '#061546'), theme_accent: hex(c.acc2, '#e3121f'), theme_bg: darkT ? '#f7faff' : hex(c.bg, '#f7faff') }, ctx)
        .replace(/:root/g, 'html:root').replace(/(^|\})body\{/g, '$1html body{');
      css += `html:root{--acc:${hex(c.acc, '#f2b705')};--acc2:${hex(c.acc2, '#e3121f')};--pri:${hex(c.pri, '#061546')}}`;
    } catch { /* sem cores */ }
  }
  try { localStorage.setItem(cacheKey, css); } catch { /* */ }
  let st = document.getElementById('afa-season-css');
  if (!st) { st = document.createElement('style'); st.id = 'afa-season-css'; document.head.appendChild(st); }
  st.textContent = css;
  if (!document.getElementById('afa-season-base')) { const b = document.createElement('style'); b.id = 'afa-season-base'; b.textContent = `:root{--acc:${hex(t.c.acc, '#f2b705')};--acc2:${hex(t.c.acc2, '#e3121f')};--pri:${hex(t.c.pri, '#061546')}}${GLOBAL_CSS}`; document.head.appendChild(b); }
  // Guirlanda e faixa só nas páginas públicas (no painel e na loja só efeitos discretos).
  const pub = area === 'site';
  decorate({ ...t, deco: { ...(t.deco || {}), garland: pub && (t.deco || {}).garland } });
  const rb = (t.deco || {}).ribbon; const rbKey = `afa-ribbon-x:${rb}`;
  let dismissed = false; try { dismissed = !!sessionStorage.getItem(rbKey); } catch { /* */ }
  document.getElementById('afa-ribbon')?.remove();
  if (pub && rb && !dismissed) {
    const r = document.createElement('div'); r.id = 'afa-ribbon'; r.className = 'afa-ribbon'; if ((t.deco || {}).garland) r.style.paddingTop = '40px';
    const sp = document.createElement('span'); sp.textContent = rb; r.appendChild(sp);
    if (/^https:\/\//.test((t.deco || {}).ribbonUrl || '')) { const a = document.createElement('a'); a.href = t.deco.ribbonUrl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Ver mais'; r.appendChild(a); }
    const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Fechar aviso'); x.textContent = '×'; x.onclick = () => { r.remove(); try { sessionStorage.setItem(rbKey, '1'); } catch { /* */ } }; r.appendChild(x);
    document.body.prepend(r);
  }
  const k = area === 'site' ? 1 : 0.6;
  startFx(cfg.fxOn === false ? [] : (t.fx || []).map((l) => ({ ...l, count: Math.max(1, Math.round((l.count || 40) * k)) })));
}
