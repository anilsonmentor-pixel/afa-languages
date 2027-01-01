// GESTÃO DO SITE → ÁREAS: editor das áreas Sala de Jogos, AFA Connect, Saber Digital e Dreams2Reality.
// O formulário é gerado a partir de assets/cms-areas.js. O conteúdo fica em site_settings (chave area_<nome>, JSON)
// e as imagens no bucket afa-site-public. Quem pode escrever é decidido pela RLS (só administradores).
import { supabase } from './supabase.js';
import { toast } from './ui.js';
import { friendlyError } from './format.js';
import { must, uploadPublic, confirmBox } from './business.js';
import { BUCKET, SUPABASE_PUBLIC_BUCKET_URL } from '../../assets/cms-core.js';
import { AREA_SCHEMAS } from '../../assets/cms-areas.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const MAX_VALUE = 60000; // limite da coluna site_settings.value
const LANGS = [['en', 'Inglês'], ['fr', 'Francês'], ['es', 'Espanhol'], ['pt', 'Português']];
const LINK_OK = /^(https:\/\/\S+|mailto:\S+|tel:\S+|\.{1,2}\/\S*|\/\S*|#\S*|[a-z0-9_-]+\.html\S*)$/i;

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

let uid = 0;
const nextId = () => `ac${++uid}`;
const bucketPath = (url) => {
  const p = `${SUPABASE_PUBLIC_BUCKET_URL}/${BUCKET}/`;
  return typeof url === 'string' && url.startsWith(p) ? decodeURIComponent(url.slice(p.length)) : '';
};
const publicUrl = (path) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

// ---------- conversões texto ⇄ listas ----------
const rowsToText = (rows) => rows.map((r) => r.join(' ; ')).join('\n');
function parseRows(text, cols, label) {
  const rows = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(/\s*[;\t]\s*/).map((x) => x.trim());
    if (parts.length !== cols || parts.some((x) => !x)) throw new Error(`${label}: a linha ${i + 1} tem de ter ${cols} partes separadas por ";" e nenhuma vazia.`);
    rows.push(parts);
  }
  return rows;
}
const sentencesToText = (list) => list.map((q) => `${q.s} ; ${q.a} ; ${q.o.join(' | ')}`).join('\n');
function parseSentences(text, label) {
  const out = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(/\s*;\s*/);
    if (parts.length < 3) throw new Error(`${label}: a linha ${i + 1} tem de ser "frase com ___ ; resposta ; opção 1 | opção 2 | opção 3".`);
    const o = parts.pop().split('|').map((x) => x.trim()).filter(Boolean);
    const a = parts.pop().trim();
    const s = parts.join(' ; ').trim();
    if (!s.includes('___')) throw new Error(`${label}: a linha ${i + 1} não tem ___ no lugar a completar.`);
    if (o.length < 2 || !o.includes(a)) throw new Error(`${label}: na linha ${i + 1}, a resposta "${a}" tem de estar entre as opções.`);
    out.push({ s, a, o });
  }
  return out;
}

// ---------- campos ----------
function fieldBox(label, control, hint, id) {
  return h('div', { class: 'field' }, h('label', { for: id }, label), control, hint ? h('small', { class: 'hint' }, hint) : null);
}

function simpleField(f, get, set) {
  const id = nextId();
  if (f.type === 'toggle') {
    const box = h('input', { type: 'checkbox', id, onchange: (e) => set(e.target.checked) });
    box.checked = get() !== false;
    return h('label', { class: 'check', for: id }, box, ' ', f.label);
  }
  const cur = get() ?? '';
  let control;
  if (f.type === 'textarea') control = h('textarea', { id, rows: f.rows || 3, maxlength: f.max || 600, oninput: (e) => set(e.target.value) }, cur);
  else if (f.type === 'number') control = h('input', { id, type: 'number', min: f.min, max: f.max, value: cur, oninput: (e) => set(e.target.value === '' ? '' : Number(e.target.value)) });
  else control = h('input', { id, type: 'text', maxlength: f.max || 160, value: cur, placeholder: f.type === 'link' ? 'https://… ou nome.html' : null, oninput: (e) => set(e.target.value) });
  return fieldBox(f.label, control, f.hint, id);
}

// Lista de cartões (jogos, medalhas, cartões do Connect, objetivos e passos da loja).
function cardsField(f, st) {
  const wrap = h('div', { class: 'ac-cards' });
  const box = h('div');
  const titleOf = (it) => String(it[f.itemTitle] || '').trim() || '(sem título)';
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= st.value.length) return; [st.value[i], st.value[j]] = [st.value[j], st.value[i]]; draw(); };
  function draw() {
    box.replaceChildren(...st.value.map((it, i) => {
      const title = h('strong', {}, titleOf(it));
      const bar = h('div', { class: 'actions', style: 'margin:0;gap:6px' },
        h('button', { type: 'button', class: 'btn btn-small', 'aria-label': 'Mover para cima', onclick: () => move(i, -1) }, '↑'),
        h('button', { type: 'button', class: 'btn btn-small', 'aria-label': 'Mover para baixo', onclick: () => move(i, 1) }, '↓'),
        f.fixed ? null : h('button', { type: 'button', class: 'btn btn-small btn-danger', onclick: () => { st.value.splice(i, 1); draw(); } }, 'Apagar'));
      const body = f.fields.map((sub) => simpleField(sub, () => it[sub.key], (v) => { it[sub.key] = v; if (sub.key === f.itemTitle) title.textContent = titleOf(it); }));
      const off = f.fixed && it.on === false;
      return h('div', { class: 'card', style: `margin:.6rem 0;${off ? 'opacity:.7' : ''}` }, h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap' }, title, bar), ...body);
    }));
    if (!f.fixed) {
      const full = st.value.length >= (f.max || 12);
      add.disabled = full;
      add.textContent = full ? `Máximo de ${f.max || 12} atingido` : `+ ${f.addLabel || 'Adicionar'}`;
    }
  }
  const add = h('button', { type: 'button', class: 'btn btn-small', onclick: () => { st.value.push(Object.fromEntries(f.fields.map((x) => [x.key, x.type === 'toggle' ? true : '']))); draw(); } }, '');
  const reset = h('button', { type: 'button', class: 'btn btn-small', onclick: () => { st.value = clone(f.def); draw(); } }, 'Repor original');
  wrap.append(h('label', { class: 'ac-label' }, h('b', {}, f.label)), box, h('div', { class: 'actions' }, f.fixed ? null : add, reset));
  draw();
  return { el: wrap };
}

// Imagem: carregar nova, esconder ou repor a original. O ficheiro só é enviado ao guardar.
function imageField(f, st) {
  const id = nextId();
  const prev = h('img', { alt: '', width: 120, height: 90, style: 'object-fit:cover;border-radius:10px;background:#eef3ff' });
  const note = h('small', { class: 'hint' });
  const file = h('input', { type: 'file', id, accept: 'image/jpeg,image/png,image/webp', 'aria-label': `Carregar imagem: ${f.label}` });
  const paint = () => {
    const src = st.file ? URL.createObjectURL(st.file) : /^https:\/\//.test(st.value) ? st.value : '';
    if (src) prev.setAttribute('src', src); else prev.removeAttribute('src');
    prev.hidden = !src;
    note.textContent = st.file ? 'Nova imagem escolhida (guarde para publicar).' : st.value === '__none' ? 'Imagem escondida no site.' : st.value ? 'Imagem personalizada.' : 'A usar a imagem original do site.';
  };
  file.addEventListener('change', () => {
    const fl = file.files[0];
    if (!fl) return;
    if (!/^image\/(jpeg|png|webp)$/.test(fl.type) || fl.size > 10 * 1048576) { toast('Use uma imagem JPG, PNG ou WebP até 10 MB.', 'error'); file.value = ''; return; }
    st.file = fl;
    paint();
  });
  const clear = (v) => { st.file = null; file.value = ''; st.value = v; paint(); };
  const el = h('div', { class: 'field' }, h('label', { for: id }, f.label),
    h('div', { class: 'img-edit' }, prev, h('div', {}, file,
      h('div', { class: 'actions', style: 'margin-top:8px' },
        h('button', { type: 'button', class: 'btn btn-small', onclick: () => clear('') }, 'Repor original'),
        f.canHide === false ? null : h('button', { type: 'button', class: 'btn btn-small btn-danger', onclick: () => clear('__none') }, 'Esconder imagem')),
      note)),
    f.hint ? h('small', { class: 'hint' }, f.hint) : null);
  paint();
  return { el };
}

// Lista em linhas de texto (vocabulário, verbos, nomes dos níveis).
function linesField(f, st, mode) {
  const id = nextId();
  const area = h('textarea', { id, rows: mode === 'names' ? 7 : 12, spellcheck: 'false', oninput: (e) => { st.text = e.target.value; count(); } });
  const info = h('small', { class: 'hint' });
  const count = () => { info.textContent = `${st.text.split('\n').filter((l) => l.trim()).length} linhas`; };
  area.value = st.text;
  count();
  const reset = h('button', { type: 'button', class: 'btn btn-small', onclick: () => { st.text = mode === 'names' ? f.def.join('\n') : rowsToText(f.def); area.value = st.text; count(); } }, 'Repor original');
  return { el: h('div', { class: 'field' }, h('label', { for: id }, f.label), area, info, f.hint ? h('small', { class: 'hint' }, ` ${f.hint}`) : null, h('div', { class: 'actions' }, reset)) };
}

function sentencesField(f, st) {
  const id = nextId();
  let lang = 'en';
  const area = h('textarea', { id, rows: 10, spellcheck: 'false', oninput: (e) => { st.texts[lang] = e.target.value; } });
  const tabs = h('div', { class: 'actions', style: 'margin:.2rem 0' }, ...LANGS.map(([k, n]) => h('button', { type: 'button', class: 'btn btn-small', 'data-l': k, onclick: () => { lang = k; area.value = st.texts[k]; mark(); } }, n)));
  const mark = () => tabs.querySelectorAll('button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.l === lang)); b.classList.toggle('btn-primary', b.dataset.l === lang); });
  area.value = st.texts[lang];
  mark();
  const reset = h('button', { type: 'button', class: 'btn btn-small', onclick: () => { for (const [k] of LANGS) st.texts[k] = sentencesToText(f.def[k] || []); area.value = st.texts[lang]; } }, 'Repor original (todos os idiomas)');
  return { el: h('div', { class: 'field' }, h('label', { for: id }, f.label), tabs, area, f.hint ? h('small', { class: 'hint' }, f.hint) : null, h('div', { class: 'actions' }, reset)) };
}

// ---------- editor completo de uma área ----------
export async function areaTab(host, name, renderTexts) {
  const S = AREA_SCHEMAS[name];
  const KEY = `area_${name}`;
  const rows = await must(supabase.from('site_settings').select('key,value').eq('key', KEY));
  let stored = {};
  try { stored = rows[0]?.value ? JSON.parse(rows[0].value) : {}; } catch { stored = {}; }
  const hasShop = S.sections.some((s) => s.fields.some((f) => f.source === 'shop_settings'));
  const shop = hasShop ? Object.fromEntries((await must(supabase.from('shop_settings').select('key,value'))).map((r) => [r.key, r.value ?? ''])) : {};

  // estado de cada campo
  const st = {};
  const fields = S.sections.flatMap((s) => s.fields);
  for (const f of fields) {
    if (f.source === 'shop_settings') { st[f.key] = { value: shop[f.key] ?? '', initial: shop[f.key] ?? '' }; continue; }
    const v = stored[f.key] !== undefined ? clone(stored[f.key]) : clone(f.def);
    if (f.type === 'image') st[f.key] = { value: typeof v === 'string' ? v : '', file: null, initial: typeof v === 'string' ? v : '' };
    else if (f.type === 'rows') st[f.key] = { text: rowsToText(v), value: v };
    else if (f.type === 'names') st[f.key] = { text: (Array.isArray(v) ? v : f.def).join('\n') };
    else if (f.type === 'sentences') st[f.key] = { texts: Object.fromEntries(LANGS.map(([k]) => [k, sentencesToText((v && v[k]) || f.def[k] || [])])) };
    else st[f.key] = { value: v };
  }

  const err = h('p', { class: 'form-error', role: 'alert' });
  const render = (f) => {
    const s = st[f.key];
    if (f.type === 'image') return imageField(f, s).el;
    if (f.type === 'cards') return cardsField(f, s).el;
    if (f.type === 'rows') return linesField(f, s, 'rows').el;
    if (f.type === 'names') return linesField(f, s, 'names').el;
    if (f.type === 'sentences') return sentencesField(f, s).el;
    return simpleField(f, () => s.value, (v) => { s.value = v; });
  };

  const form = h('form', { novalidate: true },
    h('p', { class: 'hint' }, S.intro, ' Se apagar um texto, volta ao original. Veja o resultado em ', h('a', { href: S.url, target: '_blank', rel: 'noopener' }, 'abrir a página ↗'), '.'),
    ...S.sections.map((sec) => h('section', { class: 'card' }, h('h2', {}, sec.title), sec.hint ? h('p', { class: 'hint' }, sec.hint) : null, ...sec.fields.map(render))),
    err,
    h('div', { class: 'actions' },
      h('button', { class: 'btn btn-primary', type: 'submit' }, 'Guardar alterações'),
      h('a', { class: 'btn', href: S.url, target: '_blank', rel: 'noopener' }, 'Ver a página ↗'),
      h('button', { class: 'btn btn-danger', type: 'button', id: `reset-${name}` }, 'Repor tudo ao original')));

  // validar e montar o objeto a guardar (só o que difere do original)
  function collect() {
    const out = {};
    const shopOut = [];
    for (const f of fields) {
      const s = st[f.key];
      if (f.source === 'shop_settings') {
        const v = String(s.value ?? '').trim();
        if (f.required && !v) throw new Error(`${f.label}: não pode ficar vazio.`);
        if (v !== s.initial) shopOut.push({ key: f.key, value: v });
        continue;
      }
      let v;
      if (f.type === 'toggle') { if (s.value === false) out[f.key] = false; continue; }
      if (f.type === 'image') { v = s.value; if (v) out[f.key] = v; continue; }
      if (f.type === 'text' || f.type === 'textarea' || f.type === 'link') {
        v = String(s.value ?? '').trim();
        if (f.type === 'link' && v && !LINK_OK.test(v)) throw new Error(`${f.label}: ligação inválida (use https://…, nome.html ou ../pasta/).`);
        if (v && v !== f.def) out[f.key] = v;
        continue;
      }
      if (f.type === 'number') {
        if (s.value === '' || s.value == null) continue;
        v = Number(s.value);
        if (!Number.isFinite(v) || v < f.min || v > f.max) throw new Error(`${f.label}: use um valor entre ${f.min} e ${f.max}.`);
        if (v !== f.def) out[f.key] = Math.round(v);
        continue;
      }
      if (f.type === 'names') {
        v = s.text.split('\n').map((x) => x.trim()).filter(Boolean);
        if (v.length < f.min || v.length > f.max) throw new Error(`${f.label}: escreva entre ${f.min} e ${f.max} nomes.`);
        if (!same(v, f.def)) out[f.key] = v;
        continue;
      }
      if (f.type === 'rows') {
        v = parseRows(s.text, f.cols, f.label.split(':')[0]);
        if (v.length < f.min) throw new Error(`${f.label.split(':')[0]}: precisa de pelo menos ${f.min} linhas (tem ${v.length}).`);
        if (!same(v, f.def)) out[f.key] = v;
        continue;
      }
      if (f.type === 'sentences') {
        const all = {};
        for (const [k, n] of LANGS) {
          const list = parseSentences(s.texts[k], `Frases (${n})`);
          if (list.length < f.min) throw new Error(`Frases (${n}): precisa de pelo menos ${f.min} linhas (tem ${list.length}).`);
          if (!same(list, f.def[k])) all[k] = list;
        }
        if (Object.keys(all).length) out[f.key] = all;
        continue;
      }
      if (f.type === 'cards') {
        v = s.value.map((it) => Object.fromEntries(f.fields.map((sub) => [sub.key, sub.type === 'toggle' ? it[sub.key] !== false : String(it[sub.key] ?? '').trim()])));
        for (const it of v) {
          for (const sub of f.fields) if (sub.type === 'link' && it[sub.key] && !LINK_OK.test(it[sub.key])) throw new Error(`${f.label}: ligação inválida em "${it[f.itemTitle] || 'cartão sem título'}".`);
          if (!f.fixed && !String(it[f.itemTitle] || '').trim()) throw new Error(`${f.label}: todos os cartões precisam de ${f.fields.find((x) => x.key === f.itemTitle).label.toLowerCase()}.`);
        }
        // mesma ordem de chaves do original (para comparar) e, nas listas fixas (jogos/medalhas), o id é mantido
        const keys = f.def[0] ? Object.keys(f.def[0]) : ['id', ...f.fields.map((x) => x.key)];
        v = v.map((it, i) => Object.fromEntries(keys.map((k) => [k, k === 'id' ? s.value[i].id : it[k]])));
        if (!same(v, f.def)) out[f.key] = v;
      }
    }
    return { out, shopOut };
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    err.textContent = '';
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    const uploaded = [];
    try {
      // 1) validar tudo antes de enviar ficheiros
      let { out, shopOut } = collect();
      // 2) enviar imagens novas
      for (const f of fields.filter((x) => x.type === 'image')) {
        const s = st[f.key];
        if (s.file) { const path = await uploadPublic(s.file, `areas/${name}`, BUCKET); uploaded.push(path); s.value = publicUrl(path); }
      }
      ({ out } = collect());
      const json = JSON.stringify(out);
      if (json.length > MAX_VALUE) throw new Error('Há conteúdo a mais para guardar. Reduza as listas de palavras ou frases.');
      // 3) gravar
      if (Object.keys(out).length) await must(supabase.from('site_settings').upsert([{ key: KEY, value: json }], { onConflict: 'key' }).select('key'));
      else await must(supabase.from('site_settings').delete().eq('key', KEY).select('key'));
      if (shopOut.length) await must(supabase.from('shop_settings').upsert(shopOut, { onConflict: 'key' }).select('key'));
      // 4) limpar imagens que já não são usadas
      const stale = fields.filter((x) => x.type === 'image').map((x) => bucketPath(st[x.key].initial)).filter((p, i, a) => p && !fields.some((x) => x.type === 'image' && bucketPath(st[x.key].value) === p) && a.indexOf(p) === i);
      if (stale.length) { try { await supabase.storage.from(BUCKET).remove(stale); } catch { /* ficheiro órfão não é crítico */ } }
      for (const f of fields) { const s = st[f.key]; if (f.type === 'image') { s.initial = s.value; s.file = null; } if (f.source === 'shop_settings') s.initial = String(s.value ?? '').trim(); }
      try { if (Object.keys(out).length) localStorage.setItem(`afa-area-${name}`, json); else localStorage.removeItem(`afa-area-${name}`); } catch { /* sem armazenamento */ }
      toast('Alterações guardadas. Já estão visíveis no site.', 'success');
    } catch (e) {
      if (uploaded.length) { try { await supabase.storage.from(BUCKET).remove(uploaded); } catch { /* ignora */ } }
      err.textContent = e?.message && !e.code ? e.message : friendlyError(e);
    } finally {
      btn.disabled = false;
    }
  });

  form.querySelector(`#reset-${name}`).addEventListener('click', async () => {
    if (!(await confirmBox(`Repor tudo o que mudou em "${S.title}" ao original? As imagens carregadas aqui deixam de ser usadas.`, 'Repor tudo'))) return;
    try {
      const paths = fields.filter((x) => x.type === 'image').map((x) => bucketPath(st[x.key].initial)).filter(Boolean);
      await must(supabase.from('site_settings').delete().eq('key', KEY).select('key'));
      if (paths.length) { try { await supabase.storage.from(BUCKET).remove(paths); } catch { /* ignora */ } }
      try { localStorage.removeItem(`afa-area-${name}`); } catch { /* sem armazenamento */ }
      toast('Conteúdo original reposto.', 'success');
      await areaTab(host, name, renderTexts);
    } catch (e) { toast(friendlyError(e), 'error'); }
  });

  const textsHost = h('div');
  host.replaceChildren(form);
  try { await renderTexts(textsHost, { pages: [S.page], title: S.title }); } catch { /* sem texto genérico */ }
  if (textsHost.childNodes.length) host.append(h('h2', { style: 'margin:1.4rem 0 .4rem' }, 'Outros textos e imagens desta área'), h('p', { class: 'hint' }, 'Qualquer texto que a página mostre pode ser mudado aqui, mesmo os que não aparecem acima. Procure pelo texto atual, escreva o novo e guarde.'), textsHost);
}
