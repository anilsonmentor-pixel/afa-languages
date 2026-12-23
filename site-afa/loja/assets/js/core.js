import { createClient } from './vendor/supabase.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, DEFAULT_STORE_NAME } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

// ---------- templates HTML com escape automático ----------
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => (v === null || v === undefined || v === false ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]));
class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(String(s));
const render = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(render).join('') : esc(v));
export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < values.length) out += render(values[i]); });
  return new Raw(out);
}
export const mount = (el, frag) => { el.innerHTML = frag instanceof Raw ? frag.s : esc(frag); };

// ---------- formatação ----------
const nf = new Intl.NumberFormat('pt-AO', { maximumFractionDigits: 0 });
export const money = (n) => (Number(n) === 0 ? 'Grátis' : `${nf.format(Number(n))} Kz`);
export const dateTime = (d) => (d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '');
export const dateOnly = (d) => (d ? new Date(d).toLocaleDateString('pt-PT') : '');

export const STATUS = {
  pendente: 'À espera de pagamento',
  comprovativo_enviado: 'Pagamento a confirmar',
  pago: 'Pago',
  cancelado: 'Cancelada',
};
export const METHODS = {
  transferencia: 'Transferência bancária',
  multicaixa_express: 'Multicaixa Express',
  referencia: 'Pagamento por referência',
  outro: 'Outro (combinar por WhatsApp)',
};
export const KINDS = { ebook: 'E-book', worksheet: 'Worksheet', plano_aula: 'Plano de aula', pack: 'Pack', outro: 'Material' };
export const kindLabel = (k) => KINDS[k] || 'Material';

export function slugify(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'produto';
}
const COVER_COLORS = ['#0a2463', '#c4161f', '#1f5fe6', '#061546', '#0f3fa0', '#a50f1a'];
export function coverColor(s) {
  let h = 0;
  for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return COVER_COLORS[h % COVER_COLORS.length];
}
export const digits = (s) => String(s || '').replace(/\D/g, '');
export function waLink(number, text) {
  const d = digits(number);
  if (!d) return '';
  return `https://wa.me/${d}?text=${encodeURIComponent(text || '')}`;
}

export function friendlyError(e) {
  const m = String(e?.message || e || '');
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem ligação à internet. Verifique a ligação e tente de novo.';
  if (/Invalid login/i.test(m)) return 'Email ou palavra-passe incorretos.';
  if (/row-level security|permission denied/i.test(m)) return 'Sem permissão para esta ação.';
  return m || 'Ocorreu um erro. Tente de novo.';
}

// botões "Tentar de novo" (sem onclick inline, por causa da política CSP)
export function bindReload(root) {
  root.querySelectorAll('[data-reload]').forEach((b) => b.addEventListener('click', () => location.reload()));
}

// ---------- toasts ----------
export function toast(msg, kind = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = `toast toast-${kind}`;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

// ---------- armazenamento local seguro ----------
export function lsGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
export function lsSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* modo privado */ }
}

// ---------- definições da loja ----------
let settingsCache = null;
export async function getSettings(force = false) {
  if (settingsCache && !force) return settingsCache;
  const { data } = await supabase.from('shop_settings').select('key,value');
  const s = { store_name: DEFAULT_STORE_NAME, tagline: '', hero_title: '', hero_text: '', whatsapp: '', pay_instructions: '' };
  (data || []).forEach((r) => { s[r.key] = r.value; });
  settingsCache = s;
  return s;
}
