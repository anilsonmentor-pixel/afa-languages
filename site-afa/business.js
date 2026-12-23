// AFA Business Services (site público): AFA Services, WAL, FORM+ e acompanhamento de pedidos.
// Só usa a chave pública (publishable) e as funções seguras já existentes na base de dados
// (afa_submit_service_request, afa_register_wal, afa_submit_formplus, afa_business_track, ...).
// Os dados são sempre inseridos por essas funções; nenhuma tabela privada é lida aqui.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../app/config.js';

const HEADERS = { apikey: SUPABASE_PUBLISHABLE_KEY };
const PUBLIC_BUCKET = 'afa-business-public';
const PRIVATE_BUCKET = 'afa-business-private';
const MAX_FILE = 10 * 1024 * 1024;
const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'video/mp4'];
const WHATSAPP = 'https://wa.me/244972408872';

// ---------- utilitários ----------
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
export const money = (n) => `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(Number(n) || 0)} Kz`;
const when = (iso) => (iso ? new Date(iso).toLocaleString('pt-PT', { dateStyle: 'long', timeStyle: 'short' }) : '');
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-PT', { dateStyle: 'long' }) : '');
export const publicUrl = (path) => (path ? `${SUPABASE_URL}/storage/v1/object/public/${PUBLIC_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}` : '');
const initials = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const slugFile = (name) => {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 8) : '';
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'ficheiro';
  return `${base}${ext}`;
};

async function rest(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function rpc(name, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* resposta não JSON */ }
  if (!res.ok) {
    // As funções devolvem mensagens em português já pensadas para o utilizador (errcode 22023/54000).
    const msg = data && data.message && /^(22023|54000)$/.test(String(data.code)) ? data.message : null;
    const err = new Error(msg || 'Não foi possível concluir o pedido. Tente novamente ou fale connosco pelo WhatsApp.');
    err.userFacing = Boolean(msg);
    throw err;
  }
  return data;
}

async function upload(path, file) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${PRIVATE_BUCKET}/${path}`, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' },
    body: file,
  });
  if (!res.ok) throw new Error(`Falha ao enviar "${file.name}".`);
  return path;
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

function fileProblem(file) {
  if (file.size > MAX_FILE) return `"${file.name}" excede 10 MB.`;
  if (!FILE_TYPES.includes(file.type)) return `"${file.name}": formato não permitido (use imagem, PDF, Word ou MP4).`;
  return null;
}

// ---------- estados da interface ----------
const skeleton = (n = 3) => Array.from({ length: n }, () => '<div class="biz-skeleton"></div>').join('');
const emptyBox = (title, text) => `<div class="biz-empty"><b>${esc(title)}</b>${esc(text)}</div>`;
const loadError = () => `<div class="biz-alert err" role="alert">Não foi possível carregar esta informação agora. Atualize a página ou contacte-nos pelo <a href="${WHATSAPP}"><u>WhatsApp</u></a>.</div>`;

function setAlert(form, kind, text) {
  let el = $('.biz-alert', form);
  if (!el) { el = document.createElement('div'); el.setAttribute('role', kind === 'err' ? 'alert' : 'status'); form.appendChild(el); }
  el.className = `biz-alert ${kind}`;
  el.textContent = text;
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// Validação simples e acessível: marca o campo e devolve o primeiro erro.
function validate(form, rules) {
  let first = null;
  form.querySelectorAll('.biz-field').forEach((f) => { f.classList.remove('invalid'); const e = $('.biz-err', f); if (e) e.textContent = ''; });
  for (const [name, test] of Object.entries(rules)) {
    const input = form.elements[name];
    if (!input) continue;
    const msg = test(String(input.value || '').trim(), form);
    if (msg) {
      const wrap = input.closest('.biz-field');
      wrap?.classList.add('invalid');
      const e = $('.biz-err', wrap);
      if (e) e.textContent = msg;
      input.setAttribute('aria-invalid', 'true');
      if (!first) first = input;
    } else input.removeAttribute('aria-invalid');
  }
  if (first) first.focus();
  return !first;
}
const R = {
  name: (v) => (v.length < 2 ? 'Indique o nome completo.' : v.length > 120 ? 'Nome demasiado longo.' : ''),
  email: (v) => (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || v.length > 160 ? 'Indique um email válido.' : ''),
  phone: (v) => { const d = v.replace(/\D/g, ''); return d.length < 7 || d.length > 15 ? 'Indique um telefone/WhatsApp válido.' : ''; },
  req: (msg) => (v) => (v ? '' : msg),
  desc: (min) => (v) => (v.length < min ? `Descreva com pelo menos ${min} caracteres.` : v.length > 3000 ? 'Máximo de 3000 caracteres.' : ''),
  money: (v) => (v === '' || (Number(v) >= 0 && Number(v) < 1e10) ? '' : 'Valor inválido.'),
};

// Campo escondido contra robôs (a função na base de dados descarta pedidos com este campo preenchido).
function addHoneypot(form) {
  const w = document.createElement('div');
  w.className = 'hp-field';
  w.setAttribute('aria-hidden', 'true');
  w.innerHTML = '<label>Deixe vazio<input type="text" name="empresa_site" tabindex="-1" autocomplete="off"></label>';
  form.appendChild(w);
  return () => w.querySelector('input').value;
}

// Envia o formulário uma única vez de cada vez (bloqueia cliques repetidos) e mostra carregamento.
function wireSubmit(form, handler) {
  let busy = false;
  const btn = $('[type="submit"]', form);
  const label = btn.textContent;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (busy) return;
    busy = true;
    btn.disabled = true;
    btn.innerHTML = '<span class="biz-spin" aria-hidden="true"></span>A enviar…';
    try {
      await handler();
    } catch (e) {
      setAlert(form, 'err', e.userFacing || /Falha ao enviar/.test(e.message) ? e.message : 'Não foi possível enviar agora. Verifique a ligação e tente novamente, ou fale connosco pelo WhatsApp.');
    } finally {
      busy = false;
      btn.disabled = false;
      btn.textContent = label;
    }
  });
}

function showSuccess(card, { title, code, text, extra = '' }) {
  card.innerHTML = `<div class="biz-success" role="status"><div class="biz-ico" style="margin:0 auto 12px">✓</div><h2 style="font-size:30px">${esc(title)}</h2><p>${esc(text)}</p><div class="biz-code" aria-label="Código de referência">${esc(code)}</div><p class="biz-hint">Guarde este código. Com ele e o seu email pode <a href="acompanhar.html?codigo=${encodeURIComponent(code)}"><u>acompanhar o pedido</u></a>.</p>${extra}<div class="biz-actions" style="justify-content:center"><a class="btn btn-primary" href="acompanhar.html?codigo=${encodeURIComponent(code)}">Acompanhar pedido →</a><a class="btn btn-light" href="business.html">Voltar</a></div></div>`;
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  card.querySelector('h2')?.setAttribute('tabindex', '-1');
  card.querySelector('h2')?.focus({ preventScroll: true });
}

// ---------- galeria (portefólio / eventos) ----------
function mediaItem(m) {
  const cap = `<figcaption><b>${esc(m.title)}</b>${esc(m.description || '')}</figcaption>`;
  const url = m.file_path ? publicUrl(m.file_path) : m.external_url;
  let inner;
  if (m.kind === 'video') {
    const yt = /^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/.exec(m.external_url || '');
    if (yt) inner = `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="${esc(m.title)}" loading="lazy" allowfullscreen></iframe>`;
    else if (m.file_path) inner = `<video src="${esc(url)}" controls preload="metadata"></video>`;
    else inner = `<a href="${esc(url)}" target="_blank" rel="noopener" style="display:grid;place-items:center;aspect-ratio:4/3;background:#0b1e4f;color:#fff;font-weight:800">▶ Ver vídeo</a>`;
  } else inner = `<img src="${esc(url)}" alt="${esc(m.title)}" loading="lazy" decoding="async">`;
  return `<figure class="biz-shot">${inner}${cap}</figure>`;
}
async function renderGallery(el, unit) {
  if (!el) return;
  el.innerHTML = skeleton(3);
  try {
    const rows = await rest(`afa_business_media?select=*&unit=eq.${unit}&active=eq.true&order=sort_order.asc,created_at.desc&limit=60`);
    el.innerHTML = rows.length ? rows.map(mediaItem).join('') : emptyBox('Galeria em preparação', 'Em breve publicaremos aqui imagens e vídeos dos nossos trabalhos.');
    if (!rows.length) el.style.display = 'block';
  } catch { el.innerHTML = loadError(); el.style.display = 'block'; }
}

// ---------- AFA Services ----------
async function pageServices() {
  const grid = $('#svc-grid');
  const select = $('#svc-select');
  let services = [];
  grid.innerHTML = skeleton(6);
  try {
    services = await rest('afa_service_catalog?select=id,slug,name,description,icon,base_price,price_note,image_path&active=eq.true&order=sort_order.asc');
  } catch { grid.innerHTML = loadError(); }
  if (services.length) {
    grid.innerHTML = services.map((s) => `<article class="biz-card reveal show">${s.image_path ? `<img class="biz-card-img" src="${esc(publicUrl(s.image_path))}" alt="${esc(s.name)}" loading="lazy" decoding="async">` : ''}<div class="biz-ico" aria-hidden="true">${esc(s.icon || s.name[0])}</div><h3>${esc(s.name)}</h3><p>${esc(s.description || '')}</p><div class="biz-price">${s.base_price != null ? `A partir de ${money(s.base_price)}` : 'Preço sob orçamento'}${s.price_note ? `<small>${esc(s.price_note)}</small>` : ''}</div><a class="btn btn-light" href="?servico=${esc(s.slug)}#pedido" data-pick="${esc(s.id)}">Solicitar orçamento</a></article>`).join('');
    select.innerHTML = '<option value="">Escolha o serviço</option>' + services.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    const want = new URLSearchParams(location.search).get('servico');
    const hit = services.find((s) => s.slug === want);
    if (hit) select.value = hit.id;
    grid.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-pick]');
      if (!a) return;
      ev.preventDefault();
      select.value = a.dataset.pick;
      $('#pedido').scrollIntoView({ behavior: 'smooth' });
      select.focus({ preventScroll: true });
    });
  } else if (!grid.querySelector('.biz-alert')) {
    grid.innerHTML = emptyBox('Catálogo em atualização', 'Ainda não há serviços publicados. Contacte-nos pelo WhatsApp para pedir um orçamento.');
    select.innerHTML = '<option value="">Sem serviços disponíveis</option>';
  }
  renderGallery($('#svc-gallery'), 'services');

  const form = $('#svc-form');
  const hp = addHoneypot(form);
  const files = [];
  const list = $('#svc-files');
  const drawFiles = () => { list.innerHTML = files.map((f, i) => `<li><span>${esc(f.name)}</span><button type="button" data-rm="${i}" aria-label="Remover ${esc(f.name)}">✕</button></li>`).join(''); };
  $('#svc-file-input').addEventListener('change', (ev) => {
    for (const f of ev.target.files) {
      const p = fileProblem(f);
      if (p) { setAlert(form, 'err', p); continue; }
      if (files.length >= 5) { setAlert(form, 'err', 'Máximo de 5 ficheiros.'); break; }
      files.push(f);
    }
    ev.target.value = '';
    drawFiles();
  });
  list.addEventListener('click', (ev) => { const b = ev.target.closest('[data-rm]'); if (b) { files.splice(Number(b.dataset.rm), 1); drawFiles(); } });
  const today = new Date().toISOString().slice(0, 10);
  form.elements.date.min = today;

  wireSubmit(form, async () => {
    const ok = validate(form, {
      name: R.name, email: R.email, phone: R.phone, service: R.req('Escolha o serviço pretendido.'), description: R.desc(10), budget: R.money,
      date: (v) => (v && v < today ? 'A data não pode estar no passado.' : ''),
    });
    if (!ok) return;
    const batch = uuid();
    const uploaded = [];
    for (const f of files) {
      const path = `requests/${batch}/${slugFile(f.name)}`;
      await upload(path, f);
      uploaded.push({ path, name: f.name, size: f.size });
    }
    const v = (n) => form.elements[n].value.trim();
    const res = await rpc('afa_submit_service_request', {
      p_name: v('name'), p_company: v('company') || null, p_email: v('email'), p_phone: v('phone'), p_service: v('service'),
      p_description: v('description'), p_location: v('location') || null, p_date: v('date') || null,
      p_budget: v('budget') === '' ? null : Number(v('budget')), p_files: uploaded, p_hp: hp(),
    });
    showSuccess($('#svc-card'), { title: 'Pedido recebido!', code: res.code, text: 'A equipa AFA Services vai analisar o seu pedido e contactá-lo com o orçamento. Enviámos também uma confirmação por email.' });
  });
}

// ---------- WAL ----------
const KIND = { workshop: 'Workshop', palestra: 'Palestra', seminario: 'Seminário', conferencia: 'Conferência', formacao_empresarial: 'Formação empresarial' };
const MODAL = { presencial: 'Presencial', online: 'Online', hibrido: 'Híbrido' };

async function pageWal() {
  const upEl = $('#wal-upcoming');
  const pastEl = $('#wal-past');
  upEl.innerHTML = skeleton(3);
  let events = [], cats = [], seats = new Map(), speakers = [];
  try {
    const [e, c, s, sp] = await Promise.all([
      rest('wal_events?select=id,slug,title,description,kind,category_slug,poster_path,starts_at,ends_at,modality,location,capacity,price,registration_open,status,certificate_enabled,speaker_ids&order=starts_at.asc&limit=200'),
      rest('afa_business_categories?select=slug,name&unit=eq.wal&active=eq.true&order=sort_order.asc'),
      rpc('afa_wal_seats', {}),
      rest('wal_speakers?select=id,name,role_title,bio,photo_path&active=eq.true&order=sort_order.asc'),
    ]);
    events = e; cats = c; speakers = sp;
    seats = new Map((s || []).map((r) => [r.event_id, Number(r.taken)]));
  } catch { upEl.innerHTML = loadError(); pastEl.innerHTML = ''; renderGallery($('#wal-gallery'), 'wal'); return; }

  const catName = new Map(cats.map((c) => [c.slug, c.name]));
  const now = Date.now();
  const isPast = (e) => e.status === 'concluido' || new Date(e.ends_at || e.starts_at).getTime() < now;
  const upcoming = events.filter((e) => e.status === 'publicado' && !isPast(e));
  const past = events.filter(isPast).reverse();
  let filter = '';

  const left = (e) => (e.capacity ? Math.max(0, e.capacity - (seats.get(e.id) || 0)) : null);
  const card = (e, canJoin) => {
    const l = left(e);
    const full = l === 0;
    const price = Number(e.price) > 0 ? money(e.price) : 'Gratuito';
    const poster = e.poster_path ? `<img src="${esc(publicUrl(e.poster_path))}" alt="Cartaz: ${esc(e.title)}" loading="lazy" decoding="async">` : esc(KIND[e.kind] || 'WAL');
    return `<article class="biz-event"><div class="biz-poster">${poster}</div><div class="biz-event-body"><div><span class="biz-badge">${esc(KIND[e.kind] || e.kind)}</span> ${e.category_slug ? `<span class="biz-badge red">${esc(catName.get(e.category_slug) || '')}</span>` : ''}</div><h3>${esc(e.title)}</h3><p style="color:var(--muted);font-size:14px">${esc((e.description || '').slice(0, 160))}${(e.description || '').length > 160 ? '…' : ''}</p><div class="biz-meta"><span>📅 ${esc(when(e.starts_at))}</span><span>📍 ${esc(MODAL[e.modality])}${e.location ? ` · ${esc(e.location)}` : ''}</span>${l !== null && canJoin ? `<span>${full ? 'Esgotado (lista de espera)' : `${l} vagas`}</span>` : ''}</div><div class="biz-event-foot"><b>${price}</b>${canJoin && e.registration_open ? `<button class="btn btn-primary" type="button" data-join="${esc(e.id)}">${full ? 'Lista de espera' : 'Inscrever-me'}</button>` : `<span class="biz-badge ${canJoin ? 'red' : 'green'}">${canJoin ? 'Inscrições encerradas' : 'Realizado'}</span>`}</div></div></article>`;
  };
  const draw = () => {
    const up = upcoming.filter((e) => !filter || e.category_slug === filter);
    upEl.innerHTML = up.length ? up.map((e) => card(e, true)).join('') : emptyBox(filter ? 'Sem eventos nesta categoria' : 'Sem eventos agendados', filter ? 'Experimente outra categoria.' : 'Estamos a preparar novos workshops e palestras. Volte em breve ou sugira um tema na FORM+.');
    const pp = past.filter((e) => !filter || e.category_slug === filter);
    pastEl.innerHTML = pp.length ? pp.map((e) => card(e, false)).join('') : emptyBox('Ainda sem eventos anteriores', 'Os eventos realizados ficarão listados aqui.');
  };
  $('#wal-chips').innerHTML = `<button class="biz-chip" aria-pressed="true" data-cat="">Todas</button>` + cats.map((c) => `<button class="biz-chip" aria-pressed="false" data-cat="${esc(c.slug)}">${esc(c.name)}</button>`).join('');
  $('#wal-chips').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-cat]');
    if (!b) return;
    filter = b.dataset.cat;
    document.querySelectorAll('#wal-chips .biz-chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  });
  draw();

  const spEl = $('#wal-speakers');
  spEl.innerHTML = speakers.length ? speakers.map((s) => `<div class="biz-speaker"><div class="biz-avatar">${s.photo_path ? `<img src="${esc(publicUrl(s.photo_path))}" alt="${esc(s.name)}" loading="lazy">` : esc(initials(s.name))}</div><b>${esc(s.name)}</b><div class="biz-hint">${esc(s.role_title || '')}</div><p style="font-size:13px;color:var(--muted);margin-top:6px">${esc((s.bio || '').slice(0, 140))}</p></div>`).join('') : emptyBox('Oradores em breve', 'Os oradores e facilitadores serão apresentados aqui.');
  if (!speakers.length) spEl.style.display = 'block';
  renderGallery($('#wal-gallery'), 'wal');

  // formulário de inscrição
  const form = $('#wal-form');
  const sel = form.elements.event;
  const mode = form.elements.mode;
  const proofBox = $('#wal-proof-box');
  const hp = addHoneypot(form);
  sel.innerHTML = '<option value="">Escolha o evento</option>' + upcoming.filter((e) => e.registration_open).map((e) => `<option value="${esc(e.id)}">${esc(e.title)} — ${esc(day(e.starts_at))}</option>`).join('');
  if (!sel.querySelector('option[value]:not([value=""])')) { sel.innerHTML = '<option value="">Sem eventos com inscrições abertas</option>'; }
  const evOf = () => upcoming.find((e) => e.id === sel.value);
  const sync = () => {
    const e = evOf();
    const opts = !e ? [] : e.modality === 'hibrido' ? ['presencial', 'online'] : [e.modality];
    mode.innerHTML = '<option value="">Escolha a modalidade</option>' + opts.map((m) => `<option value="${m}">${MODAL[m]}</option>`).join('');
    if (opts.length === 1) mode.value = opts[0];
    const paid = e && Number(e.price) > 0;
    proofBox.hidden = !paid;
    $('#wal-price').textContent = e ? (paid ? `Valor da inscrição: ${money(e.price)}. Pode anexar o comprovativo agora ou depois, em "Acompanhar pedido".` : 'Participação gratuita.') : '';
  };
  sel.addEventListener('change', sync);
  upEl.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-join]');
    if (!b) return;
    sel.value = b.dataset.join;
    sync();
    $('#inscricao').scrollIntoView({ behavior: 'smooth' });
    form.elements.name.focus({ preventScroll: true });
  });
  const pre = new URLSearchParams(location.search).get('evento');
  const preEv = upcoming.find((e) => e.slug === pre);
  if (preEv) sel.value = preEv.id;
  sync();

  wireSubmit(form, async () => {
    const ok = validate(form, { name: R.name, email: R.email, phone: R.phone, event: R.req('Escolha o evento.'), mode: R.req('Escolha a modalidade de participação.') });
    if (!ok) return;
    const proof = form.elements.proof.files[0];
    let proofPath = null;
    if (proof && !proofBox.hidden) {
      const p = fileProblem(proof);
      if (p) throw Object.assign(new Error(p), { userFacing: true });
      proofPath = await upload(`proofs/${uuid()}/${slugFile(proof.name)}`, proof);
    }
    const v = (n) => form.elements[n].value.trim();
    const res = await rpc('afa_register_wal', { p_event: v('event'), p_name: v('name'), p_email: v('email'), p_phone: v('phone'), p_mode: v('mode'), p_proof: proofPath, p_hp: hp() });
    const msgs = { confirmada: 'A sua inscrição está confirmada. Enviámos os detalhes por email.', pendente: 'Inscrição registada. Será confirmada depois de validarmos o pagamento.', lista_espera: 'O evento está cheio: ficou em lista de espera e avisamos se surgir vaga.' };
    showSuccess($('#wal-card'), { title: 'Inscrição registada!', code: res.code, text: msgs[res.status] || 'Inscrição registada.' });
  });
}

// ---------- FORM+ ----------
async function pageFormplus() {
  const form = $('#fp-form');
  const catSel = form.elements.category;
  try {
    const cats = await rest('afa_business_categories?select=slug,name&unit=eq.formplus&active=eq.true&order=sort_order.asc');
    catSel.innerHTML = '<option value="">Escolha a área</option>' + cats.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join('') + '<option value="__outro">Outro (não está na lista)</option>';
  } catch { catSel.innerHTML = '<option value="">Não foi possível carregar as áreas</option>'; setAlert(form, 'err', 'Não foi possível carregar as áreas de formação. Atualize a página.'); }
  const other = $('#fp-other');
  const sync = () => {
    const o = catSel.value === '__outro' || catSel.value === 'outras-areas';
    other.hidden = !o;
  };
  catSel.addEventListener('change', sync);
  const kind = form.elements.format;
  const part = form.elements.participants;
  kind.addEventListener('change', () => { if (kind.value === 'individual') part.value = 1; });
  const hp = addHoneypot(form);
  wireSubmit(form, async () => {
    const ok = validate(form, {
      name: R.name, email: R.email, phone: R.phone, course: (v) => (v.length < 3 ? 'Indique o curso pretendido.' : ''), category: R.req('Escolha a área de formação.'),
      description: R.desc(10), modality: R.req('Escolha a modalidade.'), format: R.req('Escolha individual ou coletiva.'),
      participants: (v) => (Number(v) >= 1 && Number(v) <= 10000 ? '' : 'Indique um número entre 1 e 10000.'), budget: R.money,
      category_other: (v, f) => (f.elements.category.value === '__outro' && v.length < 2 ? 'Diga qual é a área pretendida.' : ''),
    });
    if (!ok) return;
    const v = (n) => form.elements[n].value.trim();
    const isOther = catSel.value === '__outro';
    const res = await rpc('afa_submit_formplus', {
      p_name: v('name'), p_email: v('email'), p_phone: v('phone'), p_company: v('company') || null, p_course: v('course'),
      p_category: isOther ? 'outras-areas' : v('category'), p_category_other: v('category_other') || null, p_description: v('description'),
      p_current_level: v('current_level') || null, p_desired_level: v('desired_level') || null, p_modality: v('modality'), p_format: v('format'),
      p_participants: Number(v('participants') || 1), p_availability: v('availability') || null, p_duration: v('duration') || null,
      p_budget: v('budget') === '' ? null : Number(v('budget')), p_hp: hp(),
    });
    showSuccess($('#fp-card'), { title: 'Pedido de curso enviado!', code: res.code, text: 'A nossa equipa vai analisar a viabilidade da sua formação e entrará em contacto com uma proposta.' });
  });
}

// ---------- acompanhar pedido ----------
const lines = (pairs) => pairs.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `<div><span class="biz-hint">${esc(k)}</span><br><b>${esc(v)}</b></div>`).join('');

async function pageTrack() {
  const form = $('#tr-form');
  const out = $('#tr-out');
  const qs = new URLSearchParams(location.search);
  if (qs.get('codigo')) form.elements.code.value = qs.get('codigo');
  const hp = addHoneypot(form);

  async function load() {
    const code = form.elements.code.value.trim().toUpperCase();
    const email = form.elements.email.value.trim().toLowerCase();
    out.innerHTML = skeleton(1);
    const data = await rpc('afa_business_track', { p_code: code, p_email: email });
    if (!data) { out.innerHTML = '<div class="biz-alert err" role="alert">Não encontrámos nenhum pedido com esse código e email. Confirme os dados e tente novamente.</div>'; return; }
    render(data, code, email);
  }

  function render(d, code, email) {
    const head = `<div class="biz-form-card biz-track"><div><span class="biz-badge">${d.kind === 'service' ? 'AFA Services' : d.kind === 'wal' ? 'WAL' : 'FORM+'}</span><h2 style="font-size:28px;margin:8px 0">${esc(d.title)}</h2><span class="biz-status">${esc(d.status_label)}</span></div>`;
    let body = '';
    if (d.kind === 'service') {
      body += `<div class="biz-contact-row" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${lines([['Código', d.code], ['Cliente', d.name], ['Submetido em', day(d.created_at)]])}</div>`;
      for (const q of d.quotes || []) {
        const open = q.status === 'enviado';
        body += `<div class="biz-quote"><b>Orçamento: ${money(q.amount)}</b> <span class="biz-badge ${q.status === 'aprovado' ? 'green' : q.status === 'rejeitado' ? 'red' : ''}">${esc({ enviado: 'Aguarda a sua resposta', aprovado: 'Aprovado', rejeitado: 'Recusado' }[q.status] || q.status)}</span>${q.valid_until ? `<div class="biz-hint">Válido até ${esc(day(q.valid_until))}</div>` : ''}${q.description ? `<p style="margin-top:8px">${esc(q.description)}</p>` : ''}${open ? `<div class="biz-actions"><button class="btn btn-primary" data-q="${esc(q.id)}" data-ok="1">Aprovar orçamento</button><button class="btn btn-light" data-q="${esc(q.id)}" data-ok="0">Recusar</button></div>` : ''}</div>`;
      }
      if (!(d.quotes || []).length) body += '<div class="biz-alert info">Ainda não há orçamento. Será notificado por email quando estiver disponível.</div>';
    } else if (d.kind === 'wal') {
      body += `<div class="biz-contact-row" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${lines([['Código', d.code], ['Participante', d.name], ['Data', when(d.starts_at)], ['Modalidade', MODAL[d.mode] || d.mode], ['Local', d.mode === 'presencial' ? d.location : null], ['Pagamento', { nao_aplicavel: 'Não aplicável', pendente: 'Pendente', comprovativo_enviado: 'Comprovativo enviado', confirmado: 'Confirmado', rejeitado: 'Rejeitado' }[d.payment_status]]])}</div>`;
      if (d.online_url) body += `<div class="biz-alert ok">Ligação para participar online: <a href="${esc(d.online_url)}" target="_blank" rel="noopener"><u>${esc(d.online_url)}</u></a></div>`;
      if (['pendente', 'lista_espera'].includes(d.status) && ['pendente', 'rejeitado', 'comprovativo_enviado'].includes(d.payment_status) && Number(d.price) > 0) {
        body += `<div class="biz-quote"><b>Enviar comprovativo de pagamento</b><p class="biz-hint">Valor: ${money(d.price)} · PDF ou imagem até 10 MB.</p><input type="file" id="tr-proof" accept="image/*,application/pdf" aria-label="Comprovativo"><div class="biz-actions"><button class="btn btn-primary" id="tr-proof-btn">Enviar comprovativo</button></div></div>`;
      }
      if (d.certificate) body += `<div class="biz-actions"><button class="btn btn-primary" id="tr-cert">Ver certificado</button></div><div class="biz-cert" id="cert"><img src="assets/logo.png" alt="" style="width:70px;margin:0 auto 10px"><h2>Certificado de participação</h2><p>A Anilson Fluent Academy certifica que</p><div class="who">${esc(d.name)}</div><p>participou em <b>${esc(d.title)}</b>, realizado em ${esc(day(d.starts_at))}.</p><p class="biz-hint" style="margin-top:16px">Emitido em ${esc(day(d.certificate_date))} · Ref. ${esc(d.code)}</p></div>`;
      else if (d.attended) body += '<div class="biz-alert info">Presença registada. O certificado será disponibilizado nesta página quando for emitido.</div>';
    } else {
      body += `<div class="biz-contact-row" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${lines([['Código', d.code], ['Solicitante', d.name], ['Submetido em', day(d.created_at)]])}</div>`;
      if (d.info_request) body += `<div class="biz-alert info"><b>A equipa precisa de mais informações:</b><br>${esc(d.info_request)}<br><a href="${WHATSAPP}"><u>Responder pelo WhatsApp</u></a></div>`;
      if (d.proposal) body += `<div class="biz-quote"><b>Proposta da AFA</b><div class="biz-contact-row" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-top:8px">${lines([['Preço', d.proposal.price != null ? money(d.proposal.price) : null], ['Duração', d.proposal.duration], ['Modalidade', MODAL[d.proposal.modality] || d.proposal.modality], ['Calendário', d.proposal.schedule]])}</div>${d.proposal.text ? `<p style="margin-top:8px">${esc(d.proposal.text)}</p>` : ''}<div class="biz-actions"><a class="btn btn-primary" href="${WHATSAPP}?text=${encodeURIComponent(`Olá, sobre a proposta ${d.code}…`)}">Falar com a AFA sobre a proposta</a></div></div>`;
    }
    out.innerHTML = `${head}${body}<div id="tr-msg" role="status"></div></div>`;
    const msg = (kind, t) => { const m = $('#tr-msg'); m.className = `biz-alert ${kind}`; m.textContent = t; };
    out.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', async () => {
      out.querySelectorAll('[data-q]').forEach((x) => (x.disabled = true));
      try {
        const done = await rpc('afa_business_respond_quote', { p_code: code, p_email: email, p_quote: b.dataset.q, p_approve: b.dataset.ok === '1' });
        if (!done) { msg('err', 'Não foi possível registar a resposta (orçamento expirado ou já respondido).'); }
        await load();
      } catch (e) { msg('err', e.message); out.querySelectorAll('[data-q]').forEach((x) => (x.disabled = false)); }
    }));
    $('#tr-proof-btn')?.addEventListener('click', async (ev) => {
      const f = $('#tr-proof').files[0];
      if (!f) return msg('err', 'Escolha primeiro o ficheiro do comprovativo.');
      const p = fileProblem(f);
      if (p) return msg('err', p);
      ev.target.disabled = true;
      try {
        const path = await upload(`proofs/${uuid()}/${slugFile(f.name)}`, f);
        await rpc('afa_wal_submit_proof', { p_code: code, p_email: email, p_path: path });
        await load();
        msg('ok', 'Comprovativo enviado. Vamos validá-lo e confirmar a sua inscrição.');
      } catch (e) { msg('err', e.userFacing ? e.message : 'Não foi possível enviar o comprovativo.'); ev.target.disabled = false; }
    });
    $('#tr-cert')?.addEventListener('click', () => { $('#cert').classList.toggle('show'); if ($('#cert').classList.contains('show')) setTimeout(() => window.print(), 150); });
  }

  wireSubmit(form, async () => {
    if (hp()) return;
    if (!validate(form, { code: R.req('Indique o código (ex.: SRV-26-000123).'), email: R.email })) return;
    await load();
  });
  if (qs.get('codigo') && qs.get('email')) { form.elements.email.value = qs.get('email'); }
}

const page = document.body.dataset.biz;
const runners = { services: pageServices, wal: pageWal, formplus: pageFormplus, track: pageTrack };
if (runners[page]) runners[page]().catch(() => { document.querySelector('main')?.insertAdjacentHTML('afterbegin', loadError()); });
