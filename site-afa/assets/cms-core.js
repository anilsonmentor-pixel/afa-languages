// Gestão visual do site público: partes partilhadas entre o site (cms.js) e o painel (app/js/site.js).
// Só usa a chave pública; quem escreve é o administrador, protegido pela RLS (private.is_admin()).
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../app/config.js';

export const BUCKET = 'afa-site-public';
export const SUPABASE_PUBLIC_BUCKET_URL = `${SUPABASE_URL}/storage/v1/object/public`;
export const WHATSAPP = 'https://wa.me/244972408872';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const storageUrl = (path) => (path ? `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${String(path).split('/').map(encodeURIComponent).join('/')}` : '');

// Imagem de um curso: ficheiro carregado tem prioridade sobre o endereço externo.
export const imageOf = (c) => (c.image_path ? storageUrl(c.image_path) : c.image_url || '');

// Só aceita ligações relativas ao site (nome.html) ou https.
export const safeLink = (u) => (u && /^(https:\/\/|[a-z0-9-]+\.html)/i.test(String(u).trim()) ? String(u).trim() : '');
export const courseHref = (c) => safeLink(c.link_url) || `curso.html?c=${encodeURIComponent(c.slug)}`;

// Valores seguros para usar dentro de url(...) num atributo style.
export const cssUrl = (u) => encodeURI(String(u)).replace(/['"()]/g, (ch) => `%${ch.charCodeAt(0).toString(16)}`);

export const TINTS = {
  blue: 'rgba(4,20,107,.18),rgba(10,77,255,.5)',
  red: 'rgba(4,20,107,.18),rgba(74,0,255,.42)',
  light: 'rgba(4,20,107,.18),rgba(24,180,255,.38)',
  dark: 'rgba(4,20,107,.65),rgba(10,77,255,.38)',
};
export const TINT_LABELS = { blue: 'Azul', red: 'Vermelho', light: 'Azul claro', dark: 'Azul escuro' };

export const bgStyle = (c) => {
  const img = imageOf(c);
  const g = `linear-gradient(135deg,${TINTS[c.tint] || TINTS.blue})`;
  return img ? `background-image:${g},url('${cssUrl(img)}')` : `background-image:${g}`;
};

// Textos e imagens editáveis da página inicial (valores por omissão = o que o site já mostra).
export const DEFAULTS = {
  announcement_text: '',
  announcement_url: '',
  hero_title_1: 'Idiomas que abrem',
  hero_title_2: 'novas oportunidades.',
  hero_text: 'Aprende idiomas e desenvolve competências digitais e comerciais com uma abordagem prática, progressiva e orientada para oportunidades reais.',
  hero_cta_label: 'Quero inscrever-me →',
  hero_image: '',
  story_image: '',
};

// Secções da página inicial que o administrador pode mostrar/esconder (chave = data-cms-section no HTML).
export const SECTIONS = [
  { key: 'client-hub', label: 'Atalhos rápidos (Ver preços / Inscrição…)' },
  { key: 'trust', label: 'Faixa de números (especialidade, modalidades…)' },
  { key: 'languages', label: 'Idiomas (cartões dos 4 idiomas)' },
  { key: 'services', label: 'Prestação de serviços (AFA Services, WAL, FORM+…)' },
  { key: 'levels', label: 'Percurso de inglês por níveis' },
  { key: 'pricing', label: 'Modalidades e preços' },
  { key: 'featured', label: 'Serviços e eventos em destaque' },
  { key: 'courses', label: 'Novas formações (cursos na página inicial)' },
  { key: 'features', label: 'Destaques (Aprende a comunicar…)' },
  { key: 'story', label: 'A nossa visão (fundador)' },
  { key: 'process', label: 'Como começar (4 passos)' },
  { key: 'cta', label: 'Chamada final (Build your future)' },
];

const HEADERS = { apikey: SUPABASE_PUBLISHABLE_KEY };
export async function rest(path, ms = 5000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: HEADERS, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(t); }
}

export const settingsMap = (rows) => Object.fromEntries((rows || []).map((r) => [r.key, r.value ?? '']));

// ---------------- Tema (cores) ----------------
export const THEME_DEFAULTS = { theme_primary: '#0a4dff', theme_navy: '#04146b', theme_accent: '#4a00ff', theme_bg: '#f7faff' };
export const THEME_LABELS = { theme_primary: 'Cor principal (azul)', theme_navy: 'Azul escuro (fundos e cabeçalho)', theme_accent: 'Cor de destaque (vermelho / botões)', theme_bg: 'Fundo das páginas' };
const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(String(v || '').trim());
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (a) => `#${a.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const dark = (h, t) => mix(h, '#000000', t);
const alpha = (h, a) => `rgba(${rgb(h).join(',')},${a})`;

// Gera CSS por cima dos estilos existentes. ctx: 'site' (páginas públicas), 'app' (painel) ou 'sub' (loja/jogos).
// Valores iguais aos originais não geram nada, para o site ficar exatamente como está até o administrador mudar.
export function themeCss(s, ctx = 'site') {
  const v = (k) => (hexOk(s?.[k]) ? String(s[k]).trim().toLowerCase() : THEME_DEFAULTS[k]);
  const P = v('theme_primary'), N = v('theme_navy'), A = v('theme_accent'), B = v('theme_bg');
  const changed = (k) => v(k) !== THEME_DEFAULTS[k];
  const any = Object.keys(THEME_DEFAULTS).some(changed);
  const font = (s?.theme_font || '').trim();
  const fontCss = /^[A-Za-z0-9 ]{2,40}$/.test(font) ? `@import url('https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;600;700;800&display=swap');` : '';
  if (!any && !fontCss) return '';
  const N2 = mix(N, P, 0.18), D = dark(N, 0.5), AD = dark(A, 0.22);
  let css = fontCss;
  const f = fontCss ? `font-family:'${font}',system-ui,sans-serif!important;` : '';
  if (ctx === 'app') {
    const X = `--blue:${N2};--blue-dark:${N};--red:${A};--bar:${N2};--btn-hover:${dark(N2, 0.2)};--blue-soft:${mix('#ffffff', P, 0.1)};--red-soft:${mix('#ffffff', A, 0.1)};--bg:${B};`;
    css += `@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){${X}}}:root[data-theme="light"]{${X}}`;
    if (f) css += `body,button,input,select,textarea{${f}}`;
  } else if (ctx === 'sub') {
    css += `:root{--ink:${N2};--ink-2:${N};--margin:${A};}`;
    if (f) css += `body,button,input,select,textarea{${f}}`;
  } else {
    css += `:root{--navy:${N};--navy2:${N2};--blue:${P};--cyan:${mix(P, '#ffffff', 0.3)};--red:${A};}`;
    css += `body{background:${B}}.topbar{background:${D}}`;
    css += `.nav-cta,.btn-primary{background:linear-gradient(135deg,${A},${AD})!important;box-shadow:0 14px 32px ${alpha(A, 0.28)}!important}.kicker{color:${AD}}`;
    css += `.hero{background:var(--hero-art) right bottom/cover no-repeat,radial-gradient(ellipse at 78% 50%,${mix(N, P, 0.45)} 0%,${N2} 38%,${N} 70%,${D} 100%)!important}`;
    if (f) css += `body,button,input,select,textarea{${f}}`;
  }
  return css;
}
