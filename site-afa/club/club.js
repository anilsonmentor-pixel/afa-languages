// AFA ENGLISH CLUB — área dos membros. A segurança vive na base de dados (RLS): esta página só mostra o que a base permite.
import { createClient } from '../loja/assets/js/vendor/supabase.js';
import { initTheme, currentTheme, ART_SVG } from './seasons.js';

const sb = createClient('https://mnskaezqmergkvzemkdg.supabase.co', 'sb_publishable_SwGLDTloUjN0NauHBWjM-Q_AAyEZu1L', { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LEVELS = { beginner: 'Iniciante (A1)', elementary: 'Elementar (A2)', intermediate: 'Intermédio (B1)', upper_intermediate: 'Intermédio alto (B2)', advanced: 'Avançado (C1+)' };
const CATS = { grammar: 'Gramática', vocabulary: 'Vocabulário', listening: 'Compreensão oral', speaking: 'Conversação', reading: 'Leitura', writing: 'Escrita', pronunciation: 'Pronúncia', business: 'Inglês de negócios' };
const KINDS = { video: '🎬 Vídeo', document: '📄 Documento', ebook: '📚 E-book', exercise: '✏️ Exercício', article: '📰 Artigo' };
const EV = { speaking_session: 'Sessão de conversação', webinar: 'Webinar', workshop: 'Workshop', debate: 'Debate', competition: 'Competição', english_day: 'English Day', networking: 'Networking' };
const CHK = { speaking: 'Conversação', vocabulary: 'Vocabulário', grammar: 'Gramática', pronunciation: 'Pronúncia', daily: 'Diário', fluency: 'Fluência', other: 'Outro' };
const fdt = (v) => (v ? new Date(v).toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const opt = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
const main = $('#main');
let me = null; let prof = null; let mem = null; let plan = null; let premium = false; let plans = [];
let routeTok = 0;

function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = `toast on${bad ? ' bad' : ''}`; clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = 'toast'; }, 3800); }
const fail = (e) => toast((e && e.message) || 'Ocorreu um erro. Tente novamente.', true);
async function q(p) { const r = await p; if (r.error) throw r.error; return r.data; }
const badge = (a) => (a === 'premium' ? '<span class="pill prem">Premium</span>' : '<span class="pill">Free</span>');
const canAccess = (a) => a !== 'premium' || premium;
const lockNote = '<p class="mut">🔒 Exclusivo Premium. <a href="#/plano">Ver planos</a></p>';

// Botão com proteção contra duplo clique.
function act(btn, fn) {
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try { await fn(); } catch (e) { fail(e); btn.disabled = false; }
  });
}
function modal(inner) {
  const d = document.createElement('dialog');
  d.innerHTML = `${inner}<p class="row" style="justify-content:flex-end"><button class="btn btn-alt" data-x>Fechar</button></p>`;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove());
  d.querySelector('[data-x]').addEventListener('click', () => d.close());
  d.showModal();
  return d;
}

// ---------- ARRANQUE ----------
async function boot() {
  await Promise.race([initTheme().catch(() => null), new Promise((r) => setTimeout(r, 1500))]);
  paintSeason(); window.addEventListener('club-theme', paintSeason);
  const { data } = await sb.auth.getSession();
  me = data.session?.user;
  if (!me) { location.replace('../login.html?next=club/'); return; }
  $('#out').addEventListener('click', async () => { await sb.auth.signOut(); location.replace('../login.html?saiu=1'); });
  try {
    [prof] = await q(sb.from('profiles').select('id,full_name,user_type').eq('id', me.id));
    plans = await q(sb.from('club_plans').select('*').eq('active', true).order('sort_order'));
    await loadMembership();
  } catch (e) { main.innerHTML = `<p class="state err">Não foi possível carregar o Clube (${esc(e.message)}). Atualize a página.</p>`; return; }
  buildNav();
  window.addEventListener('hashchange', route);
  $('#bell').addEventListener('click', toggleNotif);
  loadBell();
  route();
}
async function loadMembership() {
  [mem] = await q(sb.from('club_memberships').select('*').eq('profile_id', me.id));
  plan = mem ? plans.find((p) => p.id === mem.plan_id) || null : null;
  premium = !!(mem && mem.status === 'active' && plan?.is_premium && (!mem.expires_at || new Date(mem.expires_at) > new Date()));
}
const IC = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>', trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.1A8 8 0 1 1 21 12z"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  rank: '<path d="M6 20V10M12 20V4M18 20v-7"/>', chart: '<path d="M3 17l6-6 4 4 8-9"/>', card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const ROUTES = [['', 'Início', 'home'], ['aprender', 'Learning Hub', 'book'], ['salas', 'Speaking Rooms', 'mic'], ['desafios', 'Desafios', 'trophy'], ['comunidade', 'Comunidade', 'chat'], ['eventos', 'Eventos', 'cal'], ['ranking', 'Ranking', 'rank'], ['progresso', 'O meu progresso', 'chart'], ['plano', 'Plano', 'card']];
function buildNav() {
  $('#nav').innerHTML = ROUTES.map(([p, l, i]) => `<a href="#/${p}" data-r="${p}">${ico(i)}<span>${l}</span></a>`).join('');
  const ini = (prof?.full_name || '?').split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const meEl = $('#me'); meEl.textContent = ini; meEl.setAttribute('role', 'button'); meEl.setAttribute('tabindex', '0'); meEl.setAttribute('aria-label', 'Terminar sessão'); meEl.removeAttribute('aria-hidden');
  meEl.style.cursor = 'pointer'; meEl.addEventListener('click', () => { if (confirm('Terminar sessão?')) $('#out').click(); });
  paintSideCard();
}
function paintSideCard() {
  $('#side-card').innerHTML = premium ? `<b>⭐ Premium ativo</b><span>${mem.expires_at ? `Até ${new Date(mem.expires_at).toLocaleDateString('pt-PT')}` : 'Sem data de fim'}</span>` : '<b>Passa a Premium</b><span>Salas e materiais exclusivos.</span><br><a href="#/plano">Ver plano</a>';
}

async function route() {
  const tok = ++routeTok;
  const seg = location.hash.replace(/^#\/?/, '').split('/')[0] || '';
  document.querySelectorAll('#nav a').forEach((a) => (a.dataset.r === seg ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const cur = ROUTES.find(([p]) => p === seg) || ROUTES[0]; $('#bar-title').textContent = cur[1]; document.title = `${cur[1]} · AFA English Club`;
  const fn = { '': home, aprender: hub, salas: rooms, desafios: challenges, comunidade: community, eventos: events, ranking: leaderboard, progresso: progress, plano: planPage }[seg] || home;
  if (!mem && seg !== 'plano') return joinScreen();
  main.innerHTML = '<p class="state">A carregar…</p>';
  try { const out = await fn(); if (tok === routeTok && typeof out === 'string') main.innerHTML = out; if (tok === routeTok && fn.after) fn.after(); } catch (e) { if (tok === routeTok) main.innerHTML = `<p class="state err">Não foi possível carregar esta secção. ${esc(e.message)}</p>`; }
  main.focus({ preventScroll: true });
}

// ---------- ENTRAR NO CLUBE ----------
function joinScreen() {
  const free = plans.find((p) => !p.is_premium);
  main.innerHTML = `<div class="hero"><h1>Bem-vindo ao AFA English Club 🇬🇧</h1><p>A comunidade digital da ANILSON FLUENT ACADEMY para praticar inglês todos os dias: salas de conversação, materiais, desafios, eventos e muito mais.</p></div>
  <div class="card"><h2>Entrar gratuitamente</h2><p>Como te chamas? <b>${esc(prof?.full_name || '')}</b></p><label for="lv">O teu nível de inglês</label><select id="lv">${opt(LEVELS, 'beginner')}</select><p><button class="btn" id="join" ${free ? '' : 'disabled'}>Entrar no Clube (Free)</button></p>${free ? '' : '<p class="err">Plano gratuito indisponível de momento.</p>'}</div>`;
  const b = $('#join');
  if (b) act(b, async () => {
    await q(sb.from('club_memberships').insert({ profile_id: me.id, plan_id: free.id, status: 'active', level: $('#lv').value }).select());
    await loadMembership(); toast('Bem-vindo ao Clube! 🎉'); location.hash = '#/'; route();
  });
}


// ---------- ESTAÇÃO (tema ativo) ----------
function paintSeason() {
  const t = currentTheme(); const d = t.deco || {};
  const chip = $('#season'); if (chip) { chip.hidden = t.id === 'padrao'; chip.innerHTML = `${esc(t.emoji || '')} <span class="t">${esc(t.label || '')}</span>`; }
  const host = $('#ribbon-host');
  if (host) host.innerHTML = d.ribbon ? `<div class="ribbon"><span>${esc(d.ribbon)}</span>${/^https:\/\//.test(d.ribbonUrl || '') ? `<a href="${esc(d.ribbonUrl)}" target="_blank" rel="noopener">Ver mais</a>` : ''}</div>` : '';
}
// {nome} → nome próprio; *palavra* → destaque; quebra de linha → <br>
const fmtTheme = (txt, first) => esc(String(txt || '').replace(/\{nome\}/g, first)).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
function heroHtml(first, total, r) {
  const t = currentTheme(); const h = t.hero || {};
  const img = /^https:\/\//.test(h.image || '') ? h.image : '';
  const art = !img && ART_SVG[h.art] ? `<div class="hero-art">${ART_SVG[h.art]}</div>` : '';
  return `<section class="hero ${img ? 'has-img' : ''}" ${img ? `style="background-image:url('${esc(encodeURI(img))}')"` : ''}>${art}
    <div class="chip c1"><span class="cic">⭐</span><div><b>${total}</b><span>pontos totais</span></div></div>
    <div class="chip c2"><span class="cic">🏅</span><div><b>${r?.rank ? '#' + r.rank : '—'}</b><span>no ranking</span></div></div>
    <div class="hero-in"><span class="kicker">${esc(h.kicker || '')}</span><h1>${fmtTheme(h.title || 'Olá, {nome}!', first)}</h1><p>${esc(h.text || '')}</p>
    <div class="hero-cta"><a class="btn" href="#/salas">Entrar numa sala <i class="go">→</i></a><a class="btn btn-ghost" href="#/aprender">Learning Hub</a></div>
    <p class="hero-meta">${premium ? '⭐ Membro Premium' : 'Membro Free'} · Nível ${esc(LEVELS[mem.level])}</p></div></section>`;
}

// ---------- INÍCIO ----------
const DAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
async function home() {
  const now = new Date().toISOString();
  const [ann, sess, evs, chs, rank, cat, pts, top, set, done] = await Promise.all([
    q(sb.from('club_announcements').select('*').eq('published', true).order('pinned', { ascending: false }).order('created_at', { ascending: false }).limit(10)),
    q(sb.from('club_sessions').select('*,club_rooms(name,access)').eq('status', 'scheduled').gt('starts_at', now).order('starts_at').limit(4)),
    q(sb.from('club_events').select('*').eq('status', 'published').gt('starts_at', now).order('starts_at').limit(3)),
    q(sb.from('club_challenges').select('*').eq('status', 'published').order('created_at', { ascending: false }).limit(3)),
    q(sb.rpc('club_my_rank', { p_period: 'all' })),
    q(sb.rpc('club_catalog')),
    q(sb.from('club_points').select('points,created_at').eq('profile_id', me.id)),
    q(sb.rpc('club_leaderboard', { p_period: 'week', p_limit: 5 })),
    q(sb.from('club_settings').select('key,value').eq('key', 'cert_completion_min_points')),
    q(sb.from('club_content_progress').select('content_id').eq('profile_id', me.id)),
  ]);
  const anns = ann.filter((a) => !a.expires_at || new Date(a.expires_at) > new Date()).slice(0, 2);
  const rec = cat.filter((c) => c.level === mem.level && canAccess(c.access)).slice(0, 3);
  const r = rank?.[0]; const total = pts.reduce((a, p) => a + p.points, 0);
  // pontos por dia (últimos 7 dias)
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return d; });
  const per = days.map((d) => pts.filter((p) => { const t = new Date(p.created_at); return t >= d && t < new Date(d.getTime() + 864e5); }).reduce((a, p) => a + p.points, 0));
  const max = Math.max(...per, 1); const best = per.indexOf(Math.max(...per));
  const goal = Number(set?.[0]?.value) || 100; const pct = Math.min(100, Math.round((total / goal) * 100));
  const bars = per.map((v, i) => `<i class="${i === best && v > 0 ? 'best' : ''}" title="${v} pontos"><u style="height:${Math.max(3, (v / max) * 100)}%;animation-delay:${i * 70}ms"></u>${DAYS[days[i].getDay()]}</i>`).join('');
  const first = (prof?.full_name || '').split(' ')[0];
  return `<div class="dash"><div class="col">
  ${heroHtml(first, total, r)}
  <div class="tiles">
    <div class="tile"><div class="ic">${ico('chart')}</div><b>${total}</b><span>pontos totais</span></div>
    <div class="tile gold"><div class="ic">${ico('rank')}</div><b>${r?.rank ? '#' + r.rank : '—'}</b><span>no ranking geral</span></div>
    <div class="tile green"><div class="ic">${ico('book')}</div><b>${done.length}</b><span>materiais concluídos</span></div>
    <div class="tile rose"><div class="ic">${ico('trophy')}</div><b>${pts.filter((p) => p.source === 'challenge').length}</b><span>tarefas aprovadas</span></div>
  </div>
  <div class="card"><div class="chart-h"><h2 style="margin:0">Pontos nos últimos 7 dias</h2><span class="pill">${per.reduce((a, b2) => a + b2, 0)} pts</span></div><div class="bars">${bars}</div></div>
  ${anns.length ? anns.map((a) => `<div class="card"><h3>${a.pinned ? '📌 ' : '📣 '}${esc(a.title)}</h3><p>${esc(a.body)}</p></div>`).join('') : ''}
  <div class="card"><div class="chart-h"><h2 style="margin:0">Próximas sessões</h2><a href="#/salas">Ver todas</a></div>${sess.length ? `<ul class="list" style="margin-top:12px">${sess.map((s) => `<li><span class="dot">🎙️</span><span class="grow"><b>${esc(s.title)}</b><span class="mut">${esc(s.club_rooms?.name || '')} · ${fdt(s.starts_at)}</span></span>${badge(s.club_rooms?.access)}</li>`).join('')}</ul>` : '<p class="mut">Ainda não há sessões marcadas.</p>'}</div>
  <div class="card"><div class="chart-h"><h2 style="margin:0">Recomendado para o teu nível</h2><a href="#/aprender">Learning Hub</a></div>${rec.length ? `<ul class="list" style="margin-top:12px">${rec.map((c) => `<li><span class="dot">${(KINDS[c.kind] || '📄').split(' ')[0]}</span><span class="grow"><b>${esc(c.title)}</b><span class="mut">${esc(CATS[c.category])}</span></span>${badge(c.access)}</li>`).join('')}</ul>` : '<p class="mut">Em breve haverá materiais para o teu nível.</p>'}</div>
  </div><div class="col">
  <div class="credit ${premium ? 'prem' : ''}"><div class="chip-card"></div><small>AFA ENGLISH CLUB</small><b>${premium ? 'Premium' : 'Free'} · ${esc(first)}</b><small>${premium ? (mem.expires_at ? `Válido até ${new Date(mem.expires_at).toLocaleDateString('pt-PT')}` : 'Sem data de fim') : 'Desbloqueia salas e materiais exclusivos'}</small>${premium ? '' : '<br><a class="btn btn-gold btn-sm" href="#/plano">Ativar Premium</a>'}</div>
  <div class="card" style="text-align:center"><h2 style="margin:0">Rumo ao certificado</h2><div class="ring" style="--p:${pct}"><span>${pct}%</span></div><p class="mut">${total} de ${goal} pontos para o certificado de conclusão</p></div>
  <div class="card"><div class="chart-h"><h2 style="margin:0">Top da semana</h2><a href="#/ranking">Ranking</a></div>${top.length ? top.map((t) => `<div class="rk ${t.is_me ? 'mine' : ''}"><span class="n">${t.rank}</span><span style="flex:1">${esc(t.full_name)}${t.is_me ? ' (tu)' : ''}</span><b>${t.points}</b></div>`).join('') : '<p class="mut">Ninguém pontuou esta semana. Sê o primeiro!</p>'}</div>
  <div class="card"><h2 style="margin-top:0">Eventos</h2>${evs.length ? `<ul class="list">${evs.map((e) => `<li><span class="dot">📅</span><span class="grow"><b>${esc(e.title)}</b><span class="mut">${esc(EV[e.kind])} · ${fdt(e.starts_at)}</span></span></li>`).join('')}</ul>` : '<p class="mut">Sem eventos marcados.</p>'}</div>
  ${chs.length ? `<div class="card"><h2 style="margin-top:0">Desafios ativos</h2><ul class="list">${chs.map((c) => `<li><span class="dot">🏆</span><span class="grow"><b>${esc(c.title)}</b><span class="mut">${esc(CHK[c.kind])} · ${c.duration_days} dias</span></span></li>`).join('')}</ul></div>` : ''}
  </div></div>`;
}

// ---------- LEARNING HUB ----------
async function hub() {
  const [cat, done] = await Promise.all([q(sb.rpc('club_catalog')), q(sb.from('club_content_progress').select('content_id').eq('profile_id', me.id))]);
  const doneSet = new Set(done.map((d) => d.content_id));
  main.innerHTML = `<h1>📚 Learning Hub</h1><p class="mut">Vídeos, documentos, e-books, exercícios e artigos por nível e categoria. Cada material concluído dá-te pontos.</p>
  <div class="filters"><select id="fl" aria-label="Nível"><option value="">Todos os níveis</option>${opt(LEVELS)}</select><select id="fc" aria-label="Categoria"><option value="">Todas as categorias</option>${opt(CATS)}</select><select id="fk" aria-label="Tipo"><option value="">Todos os tipos</option>${opt(Object.fromEntries(Object.entries(KINDS)))}</select><input id="fs" type="search" placeholder="Pesquisar…" aria-label="Pesquisar"></div><div id="hl" class="grid"></div>`;
  $('#fl').value = mem.level;
  const paint = () => {
    const l = $('#fl').value; const c = $('#fc').value; const k = $('#fk').value; const t = $('#fs').value.trim().toLowerCase();
    const rows = cat.filter((x) => (!l || x.level === l) && (!c || x.category === c) && (!k || x.kind === k) && (!t || `${x.title} ${x.description || ''}`.toLowerCase().includes(t)));
    $('#hl').innerHTML = rows.length ? rows.map((x) => { const ok = canAccess(x.access); return `<div class="card ${ok ? '' : 'lock'}"><div class="row">${badge(x.access)}${doneSet.has(x.id) ? '<span class="pill ok">✓ Concluído</span>' : ''}</div><h3>${esc(x.title)}</h3><p class="mut">${KINDS[x.kind]} · ${esc(CATS[x.category])} · ${esc(LEVELS[x.level])}</p><p>${esc((x.description || '').slice(0, 140))}</p>${ok ? `<button class="btn btn-sm" data-open="${x.id}">Abrir</button>` : lockNote}</div>`; }).join('') : '<p class="state">Nenhum material encontrado com estes filtros.</p>';
    document.querySelectorAll('[data-open]').forEach((b) => act(b, async () => { await openContent(b.dataset.open, doneSet, paint); b.disabled = false; }));
  };
  ['fl', 'fc', 'fk'].forEach((i) => $(`#${i}`).addEventListener('change', paint));
  $('#fs').addEventListener('input', paint);
  paint();
}
async function openContent(id, doneSet, repaint) {
  const [c] = await q(sb.from('club_content').select('*').eq('id', id));
  if (!c) throw new Error('Este material não está disponível para o teu plano.');
  let link = c.url || '';
  if (c.file_path) { const { data, error } = await sb.storage.from('club-files').createSignedUrl(c.file_path, 600); if (error) throw new Error('Não foi possível abrir o ficheiro.'); link = data.signedUrl; }
  const d = modal(`<h2>${esc(c.title)}</h2><p class="mut">${KINDS[c.kind]} · ${esc(CATS[c.category])} · ${esc(LEVELS[c.level])}</p>${c.description ? `<p>${esc(c.description)}</p>` : ''}${c.body ? `<div style="white-space:pre-wrap">${esc(c.body)}</div>` : ''}${link ? `<p><a class="btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${c.file_path ? 'Abrir ficheiro' : 'Abrir ligação'} ↗</a></p>` : ''}<p>${doneSet.has(id) ? '<span class="pill ok">✓ Já concluíste este material</span>' : '<button class="btn btn-gold" data-done>Marcar como concluído (+pontos)</button>'}</p>`);
  const b = d.querySelector('[data-done]');
  if (b) act(b, async () => { await q(sb.from('club_content_progress').insert({ profile_id: me.id, content_id: id }).select()); doneSet.add(id); toast('Concluído! Pontos adicionados 🎉'); d.close(); repaint(); });
}

// ---------- SPEAKING ROOMS ----------
async function rooms() {
  const now = new Date().toISOString();
  const [rs, ss, mine, cnt] = await Promise.all([
    q(sb.from('club_rooms').select('*').eq('active', true).order('name')),
    q(sb.from('club_sessions').select('*').eq('status', 'scheduled').gt('starts_at', now).order('starts_at')),
    q(sb.from('club_session_signups').select('session_id').eq('profile_id', me.id)),
    q(sb.rpc('club_signup_counts')),
  ]);
  const links = Object.fromEntries((await q(sb.from('club_session_links').select('*'))).map((l) => [l.session_id, l.meeting_url]));
  const my = new Set(mine.map((m) => m.session_id));
  const n = Object.fromEntries(cnt.filter((c) => c.kind === 'session').map((c) => [c.ref_id, Number(c.signups)]));
  const html = rs.length ? rs.map((r) => {
    const list = ss.filter((s) => s.room_id === r.id); const ok = canAccess(r.access);
    const mod = r.moderator_name || 'Moderador'; const ini = mod.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
    return `<section class="card room ${ok ? '' : 'lock'}"><div class="room-v"><span class="live">${list.length ? 'PRÓXIMA SESSÃO' : 'SALA'}</span><div><span class="av">${esc(ini)}</span></div><div><h2 style="margin:0;color:#fff">${esc(r.name)}</h2><p style="margin:.2em 0;color:#cfdcff">${esc(r.topic || '')}${r.moderator_name ? ` · ${esc(mod)}` : ''}</p><div class="row">${badge(r.access)}<span class="pill">${r.level === 'all' ? 'Todos os níveis' : esc(LEVELS[r.level])}</span></div></div></div><div class="room-b"><p>${esc(r.description || '')}</p>
    ${!ok ? lockNote : list.length ? list.map((s) => { const full = s.capacity && (n[s.id] || 0) >= s.capacity; const on = my.has(s.id); return `<div class="card" style="margin-top:8px"><b>${esc(s.title)}</b><p class="mut">${fdt(s.starts_at)} → ${fdt(s.ends_at)} · ${n[s.id] || 0}${s.capacity ? `/${s.capacity}` : ''} inscritos</p><div class="row">${on ? `<span class="pill ok">✓ Inscrito</span>${links[s.id] ? `<a class="btn btn-sm" href="${esc(links[s.id])}" target="_blank" rel="noopener noreferrer">Entrar na sala ↗</a>` : ''}<button class="btn btn-sm btn-bad" data-un="${s.id}">Cancelar inscrição</button>` : full ? '<span class="pill bad">Lotada</span>' : `<button class="btn btn-sm" data-su="${s.id}">Inscrever-me</button>`}</div></div>`; }).join('') : '<p class="mut">Sem sessões marcadas por agora.</p>'}</div></section>`;
  }).join('') : '<p class="state">Ainda não há salas de conversação.</p>';
  main.innerHTML = `<h1>🎙️ Speaking Rooms</h1><p class="mut">Salas de conversação moderadas. Inscreve-te numa sessão para receberes a ligação de acesso.</p>${html}`;
  document.querySelectorAll('[data-su]').forEach((b) => act(b, async () => { await q(sb.from('club_session_signups').insert({ session_id: b.dataset.su, profile_id: me.id }).select()); toast('Inscrição feita ✓'); rooms(); }));
  document.querySelectorAll('[data-un]').forEach((b) => act(b, async () => { await q(sb.from('club_session_signups').delete().eq('session_id', b.dataset.un).eq('profile_id', me.id).select()); toast('Inscrição cancelada.'); rooms(); }));
}

// ---------- DESAFIOS ----------
async function challenges() {
  const [chs, joined, tasks, subs] = await Promise.all([
    q(sb.from('club_challenges').select('*').eq('status', 'published').order('created_at', { ascending: false })),
    q(sb.from('club_challenge_members').select('challenge_id').eq('profile_id', me.id)),
    q(sb.from('club_challenge_tasks').select('*').order('day_number')),
    q(sb.from('club_submissions').select('*').eq('profile_id', me.id)),
  ]);
  const J = new Set(joined.map((j) => j.challenge_id)); const S = Object.fromEntries(subs.map((s) => [s.task_id, s]));
  main.innerHTML = `<h1>🏆 Desafios</h1><p class="mut">Entra num desafio, entrega as tarefas e ganha pontos quando forem aprovadas.</p>${chs.length ? chs.map((c) => {
    const ok = canAccess(c.access); const on = J.has(c.id); const ts = tasks.filter((t) => t.challenge_id === c.id);
    return `<section class="card ${ok ? '' : 'lock'}" style="margin-bottom:14px"><div class="row">${badge(c.access)}<span class="pill">${esc(CHK[c.kind])}</span><span class="pill">${c.duration_days} dias</span></div><h2 style="margin-top:6px">${esc(c.title)}</h2><p>${esc(c.description || '')}</p><p class="mut">${c.starts_at ? `${fdt(c.starts_at)} → ${fdt(c.ends_at)}` : ''}</p>
    ${!ok ? lockNote : on ? `${ts.map((t) => { const s = S[t.id]; return `<div class="card" style="margin-top:8px"><b>Dia ${t.day_number}: ${esc(t.title)}</b> <span class="pill">+${t.points} pts</span><p>${esc(t.instructions || '')}</p>${s ? `<p class="mut">A tua resposta: ${esc(s.answer)}</p><p>${s.status === 'approved' ? `<span class="pill ok">✓ Aprovada (+${s.points_awarded})</span>` : s.status === 'rejected' ? '<span class="pill bad">Rejeitada</span>' : '<span class="pill">À espera de correção</span>'}${s.feedback ? ` <i>“${esc(s.feedback)}”</i>` : ''}</p>` : `<textarea id="a-${t.id}" maxlength="4000" placeholder="Escreve a tua resposta…" aria-label="Resposta"></textarea><button class="btn btn-sm" data-sub="${t.id}">Enviar</button>`}</div>`; }).join('') || '<p class="mut">As tarefas serão publicadas em breve.</p>'}<p><button class="btn btn-sm btn-bad" data-leave="${c.id}">Sair do desafio</button></p>` : `<button class="btn" data-join="${c.id}">Participar</button>`}</section>`;
  }).join('') : '<p class="state">Ainda não há desafios publicados.</p>'}`;
  document.querySelectorAll('[data-join]').forEach((b) => act(b, async () => { await q(sb.from('club_challenge_members').insert({ challenge_id: b.dataset.join, profile_id: me.id }).select()); toast('Estás dentro! 💪'); challenges(); }));
  document.querySelectorAll('[data-leave]').forEach((b) => act(b, async () => { await q(sb.from('club_challenge_members').delete().eq('challenge_id', b.dataset.leave).eq('profile_id', me.id).select()); challenges(); }));
  document.querySelectorAll('[data-sub]').forEach((b) => act(b, async () => {
    const a = $(`#a-${b.dataset.sub}`).value.trim(); if (!a) throw new Error('Escreve a tua resposta primeiro.');
    await q(sb.from('club_submissions').insert({ task_id: b.dataset.sub, profile_id: me.id, answer: a }).select()); toast('Resposta enviada ✓'); challenges();
  }));
}

// ---------- COMUNIDADE ----------
async function community() {
  const gid = sessionStorage.getItem('club-group') || '';
  const [groups, myg] = await Promise.all([q(sb.from('club_groups').select('*').eq('active', true).order('name')), q(sb.from('club_group_members').select('group_id').eq('profile_id', me.id))]);
  const G = new Set(myg.map((g) => g.group_id));
  let pq = sb.from('club_posts').select('*').eq('status', 'published').order('created_at', { ascending: false }).limit(40);
  pq = gid ? pq.eq('group_id', gid) : pq.is('group_id', null);
  const posts = await q(pq);
  const ids = posts.map((p) => p.id);
  const [cms, rx] = ids.length ? await Promise.all([q(sb.from('club_comments').select('*').in('post_id', ids).eq('status', 'published').order('created_at')), q(sb.from('club_reactions').select('*').in('post_id', ids))]) : [[], []];
  const canPost = !gid || G.has(gid);
  main.innerHTML = `<h1>💬 Comunidade</h1><div class="filters"><select id="gs" aria-label="Grupo"><option value="">Comunidade geral</option>${groups.map((g) => `<option value="${g.id}" ${g.id === gid ? 'selected' : ''}>${esc(g.name)}${G.has(g.id) ? ' ✓' : ''}</option>`).join('')}</select>${gid ? (G.has(gid) ? '<button class="btn btn-sm btn-bad" id="gl">Sair do grupo</button>' : '<button class="btn btn-sm" id="gj">Entrar no grupo</button>') : ''}</div>
  ${canPost ? `<div class="card"><label for="pb">Partilha algo com o Clube</label><textarea id="pb" maxlength="1500" placeholder="Escreve em inglês! ✍️"></textarea><div class="row"><select id="pk" aria-label="Tipo"><option value="post">Publicação</option><option value="achievement">Conquista 🏅</option><option value="discussion">Discussão 💭</option></select><button class="btn" id="pp">Publicar</button></div><p class="mut">Sê respeitoso(a). Publicações com linguagem imprópria ficam retidas para moderação.</p></div>` : '<p class="mut">Entra no grupo para publicar.</p>'}
  <div style="margin-top:14px">${posts.length ? posts.map((p) => { const c = cms.filter((x) => x.post_id === p.id); const r = rx.filter((x) => x.post_id === p.id); const liked = r.some((x) => x.profile_id === me.id); return `<article class="card post"><div class="meta"><b>${esc(p.author_name || 'Membro')}</b> · ${fdt(p.created_at)}${p.kind === 'achievement' ? ' · 🏅 Conquista' : p.kind === 'discussion' ? ' · 💭 Discussão' : ''}</div><p style="white-space:pre-wrap">${esc(p.body)}</p><div class="row"><button class="btn btn-sm ${liked ? '' : 'btn-alt'}" data-lk="${p.id}" data-on="${liked ? 1 : 0}">👏 ${r.length}</button><button class="btn btn-sm btn-alt" data-rp="${p.id}">Denunciar</button>${p.author_id === me.id ? `<button class="btn btn-sm btn-bad" data-dp="${p.id}">Apagar</button>` : ''}</div>${c.map((x) => `<div class="cm"><b>${esc(x.author_name || 'Membro')}</b>: ${esc(x.body)} ${x.author_id === me.id ? `<button class="btn btn-sm btn-bad" data-dc="${x.id}">×</button>` : `<a href="#" data-rc="${x.id}" class="mut">denunciar</a>`}</div>`).join('')}<div class="row" style="margin-top:8px"><input id="c-${p.id}" maxlength="600" placeholder="Comentar…" aria-label="Comentar" style="flex:1;min-width:160px"><button class="btn btn-sm" data-cm="${p.id}">Enviar</button></div></article>`; }).join('') : '<p class="state">Ainda não há publicações aqui. Sê o primeiro!</p>'}</div>`;
  const again = () => community();
  $('#gs').addEventListener('change', (e) => { sessionStorage.setItem('club-group', e.target.value); again(); });
  const gj = $('#gj'); if (gj) act(gj, async () => { await q(sb.from('club_group_members').insert({ group_id: gid, profile_id: me.id }).select()); again(); });
  const gl = $('#gl'); if (gl) act(gl, async () => { await q(sb.from('club_group_members').delete().eq('group_id', gid).eq('profile_id', me.id).select()); again(); });
  const pp = $('#pp'); if (pp) act(pp, async () => {
    const body = $('#pb').value.trim(); if (!body) throw new Error('Escreve alguma coisa primeiro.');
    const [row] = await q(sb.from('club_posts').insert({ author_id: me.id, body, kind: $('#pk').value, group_id: gid || null }).select());
    toast(row.status === 'pending' ? 'Publicação enviada para moderação.' : 'Publicado ✓'); again();
  });
  document.querySelectorAll('[data-lk]').forEach((b) => act(b, async () => { if (b.dataset.on === '1') await q(sb.from('club_reactions').delete().eq('post_id', b.dataset.lk).eq('profile_id', me.id).select()); else await q(sb.from('club_reactions').insert({ post_id: b.dataset.lk, profile_id: me.id }).select()); again(); }));
  document.querySelectorAll('[data-dp]').forEach((b) => act(b, async () => { if (!confirm('Apagar a tua publicação?')) { b.disabled = false; return; } await q(sb.from('club_posts').delete().eq('id', b.dataset.dp).select()); again(); }));
  document.querySelectorAll('[data-dc]').forEach((b) => act(b, async () => { await q(sb.from('club_comments').delete().eq('id', b.dataset.dc).select()); again(); }));
  document.querySelectorAll('[data-cm]').forEach((b) => act(b, async () => {
    const i = $(`#c-${b.dataset.cm}`); const body = i.value.trim(); if (!body) throw new Error('Escreve o comentário.');
    const [row] = await q(sb.from('club_comments').insert({ post_id: b.dataset.cm, author_id: me.id, body }).select()); toast(row.status === 'pending' ? 'Comentário enviado para moderação.' : 'Comentado ✓'); again();
  }));
  const report = (key, id) => async (ev) => {
    ev?.preventDefault?.();
    const reason = prompt('Porque queres denunciar este conteúdo? (mín. 3 letras)'); if (!reason || reason.trim().length < 3) return;
    try { await q(sb.from('club_reports').insert({ [key]: id, reporter_id: me.id, reason: reason.trim().slice(0, 300) }).select()); toast('Denúncia enviada. Obrigado.'); } catch (e) { fail(e); }
  };
  document.querySelectorAll('[data-rp]').forEach((b) => b.addEventListener('click', report('post_id', b.dataset.rp)));
  document.querySelectorAll('[data-rc]').forEach((a) => a.addEventListener('click', report('comment_id', a.dataset.rc)));
}

// ---------- EVENTOS ----------
async function events() {
  const [evs, mine, cnt, lk] = await Promise.all([
    q(sb.from('club_events').select('*').eq('status', 'published').order('starts_at')),
    q(sb.from('club_event_signups').select('event_id').eq('profile_id', me.id)),
    q(sb.rpc('club_signup_counts')), q(sb.from('club_event_links').select('*')),
  ]);
  const my = new Set(mine.map((m) => m.event_id)); const n = Object.fromEntries(cnt.filter((c) => c.kind === 'event').map((c) => [c.ref_id, Number(c.signups)])); const L = Object.fromEntries(lk.map((l) => [l.event_id, l.url]));
  const now = Date.now();
  const up = evs.filter((e) => new Date(e.ends_at || e.starts_at).getTime() > now); const past = evs.filter((e) => !up.includes(e)).reverse().slice(0, 6);
  const card = (e, isPast) => { const ok = canAccess(e.access); const on = my.has(e.id); const full = e.capacity && (n[e.id] || 0) >= e.capacity; return `<div class="card ${ok ? '' : 'lock'}"><div class="row">${badge(e.access)}<span class="pill">${esc(EV[e.kind])}</span></div><h3 style="margin-top:6px">${esc(e.title)}</h3><p class="mut">${fdt(e.starts_at)}${e.location_text ? ` · ${esc(e.location_text)}` : ''} · ${n[e.id] || 0}${e.capacity ? `/${e.capacity}` : ''} inscritos</p><p>${esc((e.description || '').slice(0, 220))}</p>${isPast ? '<span class="pill">Terminado</span>' : !ok ? lockNote : on ? `<div class="row"><span class="pill ok">✓ Inscrito</span>${L[e.id] ? `<a class="btn btn-sm" href="${esc(L[e.id])}" target="_blank" rel="noopener noreferrer">Ligação ↗</a>` : ''}<button class="btn btn-sm btn-bad" data-eu="${e.id}">Cancelar</button></div>` : full ? '<span class="pill bad">Lotado</span>' : `<button class="btn btn-sm" data-es="${e.id}">Inscrever-me</button>`}</div>`; };
  main.innerHTML = `<h1>📅 Eventos</h1><p class="mut">Webinars, workshops, debates, competições e English Days.</p>${up.length ? `<div class="grid">${up.map((e) => card(e)).join('')}</div>` : '<p class="state">Não há eventos marcados por agora. Volta em breve!</p>'}${past.length ? `<h2>Eventos anteriores</h2><div class="grid">${past.map((e) => card(e, true)).join('')}</div>` : ''}`;
  document.querySelectorAll('[data-es]').forEach((b) => act(b, async () => { await q(sb.from('club_event_signups').insert({ event_id: b.dataset.es, profile_id: me.id }).select()); toast('Inscrição feita ✓'); events(); }));
  document.querySelectorAll('[data-eu]').forEach((b) => act(b, async () => { await q(sb.from('club_event_signups').delete().eq('event_id', b.dataset.eu).eq('profile_id', me.id).select()); toast('Inscrição cancelada.'); events(); }));
}

// ---------- RANKING ----------
async function leaderboard() {
  const per = sessionStorage.getItem('club-period') || 'week';
  const [rows, my] = await Promise.all([q(sb.rpc('club_leaderboard', { p_period: per, p_limit: 50 })), q(sb.rpc('club_my_rank', { p_period: per }))]);
  main.innerHTML = `<h1>🥇 Ranking</h1><div class="filters"><select id="pp" aria-label="Período"><option value="week" ${per === 'week' ? 'selected' : ''}>Esta semana</option><option value="month" ${per === 'month' ? 'selected' : ''}>Este mês</option><option value="all" ${per === 'all' ? 'selected' : ''}>Sempre</option></select></div>
  ${my?.[0]?.rank ? `<p>A tua posição: <b>#${my[0].rank}</b> com <b>${my[0].points}</b> pontos.</p>` : '<p class="mut">Ainda não tens pontos neste período. Conclui materiais, vai a sessões e faz desafios!</p>'}
  ${rows.length ? `<div class="card"><table><thead><tr><th>#</th><th>Membro</th><th>Pontos</th></tr></thead><tbody>${rows.map((r) => `<tr class="${r.is_me ? 'mine' : ''}"><td>${Number(r.rank) === 1 ? '🥇' : Number(r.rank) === 2 ? '🥈' : Number(r.rank) === 3 ? '🥉' : r.rank}</td><td>${esc(r.full_name)}${r.is_me ? ' (tu)' : ''}</td><td>${r.points}</td></tr>`).join('')}</tbody></table></div>` : '<p class="state">Ainda ninguém pontuou neste período.</p>'}`;
  $('#pp').addEventListener('change', (e) => { sessionStorage.setItem('club-period', e.target.value); leaderboard(); });
}

// ---------- PROGRESSO + CERTIFICADOS ----------
async function progress() {
  const [pts, done, certs, el] = await Promise.all([
    q(sb.from('club_points').select('*').eq('profile_id', me.id).order('created_at', { ascending: false })),
    q(sb.from('club_content_progress').select('content_id').eq('profile_id', me.id)),
    q(sb.from('club_certificates').select('*').eq('profile_id', me.id).eq('revoked', false).order('issued_at', { ascending: false })),
    q(sb.rpc('club_certificate_eligibility', { p_profile: me.id })).catch(() => null),
  ]);
  const total = pts.reduce((a, p) => a + p.points, 0);
  const SRC = { challenge: 'Desafio', content: 'Material', session: 'Sessão', event: 'Evento', manual: 'Bónus', community: 'Comunidade' };
  main.innerHTML = `<h1>📈 O meu progresso</h1><div class="grid"><div class="card"><h3>${total}</h3><p class="mut">pontos totais</p></div><div class="card"><h3>${done.length}</h3><p class="mut">materiais concluídos</p></div><div class="card"><h3>${pts.filter((p) => p.source === 'session').length}</h3><p class="mut">sessões presenciadas</p></div><div class="card"><h3>${pts.filter((p) => p.source === 'challenge').length}</h3><p class="mut">tarefas aprovadas</p></div></div>
  <h2>🎓 Certificados</h2>${certs.length ? `<div class="grid">${certs.map((c) => `<div class="card"><h3>${esc(c.title)}</h3><p class="mut">${c.kind === 'completion' ? 'Conclusão' : 'Participação'} · ${new Date(c.issued_at).toLocaleDateString('pt-PT')}<br>Código: ${esc(c.code)}</p><a class="btn btn-sm" href="verify.html?code=${encodeURIComponent(c.code)}" target="_blank" rel="noopener">Ver / imprimir</a></div>`).join('')}</div>` : `<p class="mut">Ainda não tens certificados. Os certificados são emitidos pela equipa da Academia quando cumpres os critérios (participação e/ou pontos mínimos).${el && typeof el === 'object' ? '' : ''}</p>`}
  <h2>Histórico de pontos</h2>${pts.length ? `<div class="card"><table><tbody>${pts.slice(0, 30).map((p) => `<tr><td>${new Date(p.created_at).toLocaleDateString('pt-PT')}</td><td>${esc(SRC[p.source] || p.source)}${p.reason ? ` — ${esc(p.reason)}` : ''}</td><td><b>${p.points > 0 ? '+' : ''}${p.points}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="state">Ainda sem pontos. Começa por abrir um material no Learning Hub!</p>'}`;
}

// ---------- PLANO + PAGAMENTO ----------
const ORD = { pending: ['À espera de confirmação', ''], confirmed: ['Confirmado', 'ok'], rejected: ['Não confirmado', 'bad'] };
async function planPage() {
  const [hist, orders, cfg] = await Promise.all([
    mem ? q(sb.from('club_membership_history').select('*').eq('profile_id', me.id).order('changed_at', { ascending: false }).limit(10)) : [],
    q(sb.from('club_orders').select('*').eq('profile_id', me.id).order('created_at', { ascending: false }).limit(10)),
    q(sb.from('club_settings').select('key,value').in('key', ['pay_instructions', 'pay_whatsapp', 'pay_note'])),
  ]);
  const pay = Object.fromEntries(cfg.map((c) => [c.key, c.value]));
  const hasPending = orders.some((o) => o.status === 'pending');
  const price = (p) => (p.price == null ? 'Preço a anunciar' : Number(p.price) === 0 ? 'Gratuito' : `${Number(p.price).toLocaleString('pt-PT')} ${esc(p.currency)}${{ monthly: '/mês', quarterly: '/trimestre', yearly: '/ano', one_time: ' (único)' }[p.billing] || ''}`);
  main.innerHTML = `${mem ? `<div class="credit ${premium ? 'prem' : ''}" style="max-width:520px;margin-bottom:18px"><div class="chip"></div><small>O TEU PLANO</small><b>${esc(plan?.name || '—')}</b><small>Estado: ${esc({ active: 'ativo', pending: 'pendente', expired: 'expirado', cancelled: 'cancelado' }[mem.status])}${mem.expires_at ? ` · válido até ${new Date(mem.expires_at).toLocaleDateString('pt-PT')}` : ''}${plan?.is_premium && !premium ? ' · Premium inativo (acesso Free)' : ''}</small></div>
  <div class="card" style="max-width:520px"><label for="lv">O meu nível</label><div class="row"><select id="lv">${opt(LEVELS, mem.level)}</select><button class="btn btn-sm" id="lvs">Guardar nível</button></div></div>` : ''}
  ${hasPending ? '<div class="card" style="margin-top:16px;border-left:5px solid var(--gold)"><b>Recebemos o teu comprovativo.</b><p class="mut">A equipa vai confirmar o pagamento e ativar o Premium. Vais receber uma notificação.</p></div>' : ''}
  <div class="grid" style="margin-top:16px">${plans.map((p) => `<div class="card" ${p.id === mem?.plan_id ? 'style="outline:2px solid var(--pri)"' : ''}><div class="row">${p.is_premium ? '<span class="pill prem">Premium</span>' : '<span class="pill">Free</span>'}${p.id === mem?.plan_id ? '<span class="pill ok">O teu plano</span>' : ''}</div><h2 style="margin-top:8px">${esc(p.name)}</h2><p><b style="font-size:1.2rem">${price(p)}</b></p><p>${esc(p.description || '')}</p><ul>${(p.benefits || []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>${p.is_premium ? (premium && p.id === mem?.plan_id ? `<button class="btn btn-gold" data-pay="${p.id}">Renovar Premium</button>` : `<button class="btn btn-gold" data-pay="${p.id}">Pagar e ativar Premium</button>`) : ''}</div>`).join('')}</div>
  ${orders.length ? `<h2>Os meus pagamentos</h2><div class="card"><table><thead><tr><th>Data</th><th>Plano</th><th>Valor</th><th>Estado</th></tr></thead><tbody>${orders.map((o) => `<tr><td>${new Date(o.created_at).toLocaleDateString('pt-PT')}</td><td>${esc(plans.find((p) => p.id === o.plan_id)?.name || '')}</td><td>${o.amount != null ? `${Number(o.amount).toLocaleString('pt-PT')} ${esc(o.currency)}` : '—'}</td><td><span class="pill ${ORD[o.status][1]}">${ORD[o.status][0]}</span>${o.note && o.status === 'rejected' ? `<br><small class="mut">${esc(o.note)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${hist.length ? `<h2>Histórico do plano</h2><div class="card"><table><tbody>${hist.map((h) => `<tr><td>${fdt(h.changed_at)}</td><td>${esc(plans.find((p) => p.id === h.plan_id)?.name || '')} · ${esc(h.status)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  const b = $('#lvs'); if (b) act(b, async () => { await q(sb.from('club_memberships').update({ level: $('#lv').value }).eq('profile_id', me.id).select()); await loadMembership(); toast('Nível guardado ✓'); b.disabled = false; });
  document.querySelectorAll('[data-pay]').forEach((btn) => btn.addEventListener('click', () => payDialog(plans.find((p) => p.id === btn.dataset.pay), pay)));
}
function payDialog(p, pay) {
  const wa = pay.pay_whatsapp ? `https://wa.me/${String(pay.pay_whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent('Olá! Fiz o pagamento do Premium do AFA English Club.')}` : '';
  const d = modal(`<h2 style="margin-top:0">Pagar ${esc(p.name)}</h2><p class="mut">1. Faz o pagamento com os dados abaixo. 2. Envia o comprovativo. 3. A equipa confirma e ativa o Premium.</p>
  <div class="paybox">${esc(pay.pay_instructions || 'Pede os dados de pagamento pelo WhatsApp.')}</div>${pay.pay_note ? `<p class="mut">${esc(pay.pay_note)}</p>` : ''}${wa ? `<p><a class="btn btn-alt btn-sm" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a></p>` : ''}
  <form id="payf"><label for="pm">Como pagaste?</label><select id="pm"><option>Transferência bancária</option><option>Multicaixa Express</option><option>Numerário</option><option>Outro</option></select>
  <label for="pa">Valor pago (${esc(p.currency)})</label><input id="pa" type="number" min="0" step="any" value="${p.price != null ? Number(p.price) : ''}">
  <label for="pr">Referência ou nome do pagador (opcional)</label><input id="pr" maxlength="120">
  <label for="pf">Comprovativo (imagem ou PDF, até 8 MB)</label><input id="pf" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required>
  <p class="err" id="pe" role="alert"></p><button class="btn btn-gold" type="submit">Enviar comprovativo</button></form>`);
  d.querySelector('#payf').addEventListener('submit', async (ev) => {
    ev.preventDefault(); const btn = ev.submitter; const err = d.querySelector('#pe'); err.textContent = '';
    const f = d.querySelector('#pf').files[0];
    if (!f) { err.textContent = 'Seleciona o comprovativo.'; return; }
    if (f.size > 8 * 1048576) { err.textContent = 'O ficheiro excede 8 MB.'; return; }
    btn.disabled = true;
    try {
      const path = `${me.id}/${Date.now()}-${f.name.replace(/[^\w.-]+/g, '_').slice(-60)}`;
      const up = await sb.storage.from('club-proofs').upload(path, f, { contentType: f.type, upsert: false });
      if (up.error) throw up.error;
      const amt = d.querySelector('#pa').value;
      await q(sb.from('club_orders').insert({ profile_id: me.id, plan_id: p.id, amount: amt === '' ? null : Number(amt), currency: p.currency, method: d.querySelector('#pm').value, reference: d.querySelector('#pr').value.trim() || null, proof_path: path }).select());
      d.close(); toast('Comprovativo enviado ✓ Vamos confirmar em breve.'); planPage();
    } catch (e) { err.textContent = e.message || 'Não foi possível enviar. Tenta novamente.'; btn.disabled = false; }
  });
}

// ---------- NOTIFICAÇÕES ----------
async function loadBell() {
  try {
    const rows = await q(sb.from('notifications').select('*').eq('profile_id', me.id).order('created_at', { ascending: false }).limit(20));
    const n = rows.filter((r) => !r.read_at).length;
    const b = $('#bell-n'); b.hidden = !n; b.textContent = n;
    $('#notif').dataset.rows = JSON.stringify(rows);
  } catch { /* sem notificações */ }
}
async function toggleNotif() {
  const box = $('#notif'); const open = box.hidden;
  box.hidden = !open; $('#bell').setAttribute('aria-expanded', String(open));
  if (!open) return;
  const rows = JSON.parse(box.dataset.rows || '[]');
  box.innerHTML = rows.length ? `<ul>${rows.map((r) => `<li><b>${esc(r.title)}</b>${r.body ? `<br><span class="mut">${esc(r.body)}</span>` : ''}<br><small class="mut">${fdt(r.created_at)}</small></li>`).join('')}</ul>` : '<p class="mut">Sem notificações.</p>';
  const unread = rows.filter((r) => !r.read_at).map((r) => r.id);
  if (unread.length) { await sb.from('notifications').update({ read_at: new Date().toISOString() }).in('id', unread); $('#bell-n').hidden = true; }
}

boot();
