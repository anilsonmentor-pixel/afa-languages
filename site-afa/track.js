// Registo anónimo de visitas do site (sem cookies, sem dados pessoais).
// Cada browser recebe um identificador aleatório guardado localmente; quando a pessoa
// preenche um formulário, a ficha (lead) fica associada a esse identificador.
// Respeita "Não rastrear" (Do Not Track) e o Global Privacy Control.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../app/config.js';

const KEY = 'afa_visitor';
const SKEY = 'afa_session';
const optedOut = () => navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;

const uuid = () =>
  crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });

function stored(storage, key) {
  try {
    let v = storage.getItem(key);
    if (!/^[0-9a-f-]{36}$/.test(v || '')) {
      v = uuid();
      storage.setItem(key, v);
    }
    return v;
  } catch {
    return null;
  }
}

export function visitorId() {
  return optedOut() ? null : stored(localStorage, KEY);
}

const device = () => {
  const w = Math.min(screen.width || innerWidth, innerWidth);
  return w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
};

export function track(event, extra = {}) {
  if (optedOut()) return;
  const v = visitorId();
  if (!v) return;
  const q = new URLSearchParams(location.search);
  let ref = document.referrer || '';
  try { if (ref && new URL(ref).host === location.host) ref = ''; } catch { ref = ''; }
  const body = {
    p_visitor: v,
    p_session: stored(sessionStorage, SKEY),
    p_event: event,
    p_path: (extra.path || location.pathname).slice(0, 200),
    p_referrer: ref.slice(0, 200) || null,
    p_utm_source: q.get('utm_source'),
    p_utm_medium: q.get('utm_medium'),
    p_utm_campaign: q.get('utm_campaign'),
    p_device: device(),
  };
  fetch(`${SUPABASE_URL}/rest/v1/rpc/track_visit`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {});
}

track('page');

document.addEventListener('click', (ev) => {
  const a = ev.target.closest?.('a[href]');
  if (!a) return;
  const href = a.getAttribute('href') || '';
  if (/wa\.me|whatsapp/i.test(href)) track('whatsapp');
  else if (/inscricao\.html|login\.html/i.test(href) && a.classList.contains('btn')) track('cta', { path: `${location.pathname}#${href.split('/').pop()}`.slice(0, 200) });
}, { capture: true });

const started = new WeakSet();
document.addEventListener('focusin', (ev) => {
  const f = ev.target.closest?.('form');
  if (!f || started.has(f) || !f.id || f.id === 'portal-form') return;
  started.add(f);
  track('form_start');
});
