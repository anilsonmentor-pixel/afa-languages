// Páginas das Fases 4–7: comprovativo de pagamento, AFA Community, Central de Comunicação e Biblioteca (AFA Store).
// Toda a segurança está na base de dados (RLS) e nas Edge Functions; aqui só se apresenta e se pede.
import { supabase } from './supabase.js';
import { html, raw, mount } from './html.js';
import { friendlyError, dateTime, money } from './format.js';
import { toast, loading, empty, errorBox, pill } from './ui.js';
import { call } from './settings.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config.js';

const H1 = (t) => html`<h1 id="page-title" tabindex="-1">${t}</h1>`;
const val = (el, sel) => el.querySelector(sel)?.value ?? '';

// ======================= Fase 4: comprovativo de pagamento (aluno) =======================
export async function proofPage(el) {
  mount(el, html`${H1('Enviar comprovativo')}${loading()}`);
  const { data, error } = await supabase
    .from('enrollments')
    .select('id, status, course:courses!enrollments_course_id_fkey(name, tuition_amount, registration_amount)')
    .in('status', ['pending', 'active'])
    .order('created_at', { ascending: false });
  if (error) return mount(el, html`${H1('Enviar comprovativo')}${errorBox(friendlyError(error))}`);
  if (!data?.length) return mount(el, html`${H1('Enviar comprovativo')}${empty('Não tem inscrições a aguardar pagamento.')}`);
  mount(el, html`${H1('Enviar comprovativo')}
<p class="intro">Faça a transferência ou o pagamento por Multicaixa Express e envie aqui a fotografia ou o PDF do comprovativo. A secretaria confirma e o estado aparece em “Os meus pagamentos”. O valor é o definido pelo curso.</p>
<form id="proof-form" class="card" novalidate>
  <div class="field"><label for="p-enr">Inscrição</label><select id="p-enr">${data.map((e) => {
    const amt = e.status === 'pending' ? e.course?.registration_amount : e.course?.tuition_amount;
    return html`<option value="${e.id}">${e.course?.name || 'Curso'} — ${e.status === 'pending' ? 'taxa de inscrição' : 'propina'} (${money(amt)})</option>`;
  })}</select></div>
  <div class="field"><label for="p-met">Método</label><select id="p-met"><option>Transferência bancária</option><option>Multicaixa Express</option><option>Numerário</option><option>Outro</option></select></div>
  <div class="field"><label for="p-file">Comprovativo (PDF ou imagem, até 20 MB)</label><input id="p-file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp"></div>
  <p class="form-error" id="p-err" role="alert"></p>
  <div class="actions"><button class="btn btn-primary" type="submit">Enviar comprovativo</button></div>
</form>`);
  const form = el.querySelector('#proof-form');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = form.querySelector('#p-err'); err.textContent = '';
    const file = form.querySelector('#p-file').files[0];
    if (!file) { err.textContent = 'Escolha o ficheiro do comprovativo.'; return; }
    if (file.size > 20 * 1048576) { err.textContent = 'O ficheiro excede 20 MB.'; return; }
    const fd = new FormData();
    fd.append('enrollment_id', val(form, '#p-enr')); fd.append('method', val(form, '#p-met')); fd.append('file', file);
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try { await call('proof', 'POST', fd); toast('Comprovativo enviado. Aguarde a confirmação.', 'success'); location.hash = '#/pagamentos'; }
    catch (e) { err.textContent = e.message; btn.disabled = false; }
  });
}

// Abre o comprovativo de um pagamento (administrador).
export async function openProof(paymentId) {
  const r = await call(`proof-url?payment=${encodeURIComponent(paymentId)}`);
  if (r.kind === 'url') { window.open(r.url, '_blank', 'noopener'); return; }
  const { download } = await import('./settings.js');
  await download(r.id, 'comprovativo');
}

// ======================= Fase 6: AFA Community =======================
const TOPICS = { geral: 'Geral', ingles: 'Inglês', frances: 'Francês', espanhol: 'Espanhol', portugues: 'Português', ia: 'IA', duvidas: 'Dúvidas', recursos: 'Recursos' };
const RULES = 'Respeite todos. Sem insultos, publicidade, dados pessoais (telefone, morada) ou conteúdo impróprio. Não há mensagens privadas na comunidade. As publicações de alunos são revistas antes de aparecerem.';

export async function communityPage(el, ctx) {
  const staff = ctx.role === 'admin' || ctx.role === 'teacher';
  let topic = '';
  const draw = async () => {
    mount(el, html`${H1('AFA Community')}${loading()}`);
    let q = supabase.from('community_posts').select('id, author_id, author_name, author_role, topic, body, status, created_at').order('created_at', { ascending: false }).limit(60);
    if (topic) q = q.eq('topic', topic);
    const [posts, mine] = await Promise.all([q, supabase.from('community_reactions').select('post_id')]);
    if (posts.error) return mount(el, html`${H1('AFA Community')}${errorBox(friendlyError(posts.error))}`);
    const ids = (posts.data || []).map((p) => p.id);
    const [cm, rx] = ids.length ? await Promise.all([
      supabase.from('community_comments').select('id, post_id, author_id, author_name, author_role, body, status, created_at').in('post_id', ids).order('created_at'),
      supabase.from('community_reactions').select('post_id, profile_id').in('post_id', ids),
    ]) : [{ data: [] }, { data: [] }];
    const liked = new Set((mine.data || []).map((r) => r.post_id));
    const likes = new Map(); (rx.data || []).forEach((r) => likes.set(r.post_id, (likes.get(r.post_id) || 0) + 1));
    const comments = new Map(); (cm.data || []).forEach((c) => comments.set(c.post_id, [...(comments.get(c.post_id) || []), c]));
    let reports = [];
    if (staff) { const r = await supabase.from('community_reports').select('id, post_id, comment_id, reason, created_at').eq('status', 'open').order('created_at'); reports = r.data || []; }
    const badge = (r) => (r === 'admin' || r === 'teacher' ? html` <span class="pill pill-ok">${r === 'admin' ? 'Equipa' : 'Professor'}</span>` : '');
    mount(el, html`${H1('AFA Community')}
<p class="intro">${RULES}</p>
${staff && reports.length ? html`<section class="card"><h2>Denúncias por tratar (${reports.length})</h2>${reports.map((r) => html`<p><b>${r.post_id ? 'Publicação' : 'Comentário'}</b>: ${r.reason} <button class="btn btn-small" data-resolve="${r.id}">Marcar como tratada</button></p>`)}</section>` : ''}
<form id="new-post" class="card" novalidate>
  <div class="field"><label for="np-topic">Tema</label><select id="np-topic">${Object.entries(TOPICS).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></div>
  <div class="field"><label for="np-body">Partilhe uma dúvida, dica ou recurso</label><textarea id="np-body" rows="3" maxlength="1500"></textarea></div>
  <p class="form-error" id="np-err" role="alert"></p>
  <div class="actions"><button class="btn btn-primary" type="submit">Publicar</button></div>
</form>
<div class="toolbar"><label for="f-topic">Tema</label><select id="f-topic"><option value="">Todos</option>${Object.entries(TOPICS).map(([k, v]) => html`<option value="${k}" ${k === topic ? raw('selected') : ''}>${v}</option>`)}</select></div>
${(posts.data || []).length ? (posts.data || []).map((p) => html`<article class="card post" data-post="${p.id}">
  <header><b>${p.author_name}</b>${badge(p.author_role)} <small class="muted">${dateTime(p.created_at)} · ${TOPICS[p.topic] || p.topic}</small> ${p.status !== 'published' ? pill('muted', p.status === 'pending' ? 'À espera de revisão' : 'Oculta') : ''}</header>
  <p>${p.body}</p>
  <div class="actions">
    <button class="btn btn-small" data-like="${p.id}" aria-pressed="${liked.has(p.id)}">${liked.has(p.id) ? '♥' : '♡'} ${likes.get(p.id) || 0}</button>
    <button class="btn btn-small" data-report-post="${p.id}">Denunciar</button>
    ${staff && p.status !== 'published' ? html`<button class="btn btn-small btn-success" data-mod-post="${p.id}" data-status="published">Aprovar</button>` : ''}
    ${staff && p.status !== 'hidden' ? html`<button class="btn btn-small" data-mod-post="${p.id}" data-status="hidden">Ocultar</button>` : ''}
    ${p.author_id === ctx.user.id || staff ? html`<button class="btn btn-small" data-del-post="${p.id}">Apagar</button>` : ''}
  </div>
  ${(comments.get(p.id) || []).map((c) => html`<p class="comment"><b>${c.author_name}</b>${badge(c.author_role)}: ${c.body} <small class="muted">${dateTime(c.created_at)}</small> <button class="btn btn-small" data-report-comment="${c.id}">Denunciar</button>${c.author_id === ctx.user.id || staff ? html` <button class="btn btn-small" data-del-comment="${c.id}">Apagar</button>` : ''}</p>`)}
  ${p.status === 'published' ? html`<form class="comment-form" data-comment-for="${p.id}"><label class="sr-only" for="c-${p.id}">Comentário</label><input id="c-${p.id}" type="text" maxlength="600" placeholder="Escreva um comentário…"><button class="btn btn-small" type="submit">Comentar</button></form>` : ''}
</article>`) : empty('Ainda não há publicações neste tema.')}`);

    el.querySelector('#f-topic').addEventListener('change', (e) => { topic = e.target.value; draw(); });
    el.querySelector('#new-post').addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = val(el, '#np-body').trim(); const err = el.querySelector('#np-err'); err.textContent = '';
      if (!body) { err.textContent = 'Escreva algo antes de publicar.'; return; }
      const r = await supabase.from('community_posts').insert({ body, topic: val(el, '#np-topic') }).select('status').single();
      if (r.error) { err.textContent = friendlyError(r.error); return; }
      toast(r.data.status === 'published' ? 'Publicado.' : 'Enviado para revisão. Aparece depois de aprovado.', 'success'); draw();
    });
    const act = async (fn, okMsg) => { const r = await fn(); if (r.error) toast(friendlyError(r.error), 'error'); else { if (okMsg) toast(okMsg, 'success'); draw(); } };
    el.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.like) return act(() => (b.getAttribute('aria-pressed') === 'true' ? supabase.from('community_reactions').delete().eq('post_id', d.like).eq('profile_id', ctx.user.id) : supabase.from('community_reactions').insert({ post_id: d.like })));
      if (d.modPost) return act(() => supabase.from('community_posts').update({ status: d.status }).eq('id', d.modPost), 'Estado atualizado.');
      if (d.delPost) return confirm('Apagar esta publicação?') && act(() => supabase.from('community_posts').delete().eq('id', d.delPost));
      if (d.delComment) return act(() => supabase.from('community_comments').delete().eq('id', d.delComment));
      if (d.resolve) return act(() => supabase.from('community_reports').update({ status: 'resolved' }).eq('id', d.resolve));
      const target = d.reportPost ? { post_id: d.reportPost } : d.reportComment ? { comment_id: d.reportComment } : null;
      if (target) { const reason = prompt('Porque está a denunciar? (mínimo 3 caracteres)'); if (reason && reason.trim().length >= 3) act(() => supabase.from('community_reports').insert({ ...target, reason: reason.trim().slice(0, 300) }), 'Denúncia enviada à equipa.'); }
    };
    el.onsubmit = async (e) => {
      const f = e.target.closest('[data-comment-for]'); if (!f) return;
      e.preventDefault();
      const body = f.querySelector('input').value.trim(); if (!body) return;
      act(() => supabase.from('community_comments').insert({ post_id: f.dataset.commentFor, body }));
    };
  };
  await draw();
}

// ======================= Fase 5: Central de Comunicação (admin) =======================
const EVENTS_FN = `${SUPABASE_URL}/functions/v1/afa-events`;
async function events(path, method = 'GET') {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`${EVENTS_FN}/${path}`, { method, headers: { Authorization: `Bearer ${data?.session?.access_token}`, apikey: SUPABASE_PUBLISHABLE_KEY } });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || `Erro ${res.status}`);
  return out;
}
const EV_STATE = { pending: ['muted', 'Na fila'], sent: ['ok', 'Enviado'], failed: ['bad', 'A tentar de novo'], dead: ['bad', 'Falhou (esgotadas as tentativas)'] };
const MAIL_STATE = { pending: ['muted', 'Na fila'], sent: ['ok', 'Enviado'], failed: ['bad', 'Falhou'], skipped: ['muted', 'Ignorado'] };

export async function commsPage(el, ctx) {
  const tabs = [['anuncio', 'Mensagem aos alunos'], ['avisos', 'Avisos de aulas (Manus)'], ['modelos', 'Modelos'], ['emails', 'Histórico de e-mails']];
  let tab = 'anuncio';
  const draw = async () => {
    mount(el, html`${H1('Central de Comunicação')}
<div class="tabs" role="tablist">${tabs.map(([k, t]) => html`<button class="btn ${k === tab ? 'btn-primary' : ''}" role="tab" aria-selected="${k === tab}" data-tab="${k}">${t}</button>`)}</div>
<div id="tab">${loading()}</div>`);
    el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
    const box = el.querySelector('#tab');
    try { await ({ anuncio: tabAnuncio, avisos: tabAvisos, modelos: tabModelos, emails: tabEmails })[tab](box, ctx, draw); }
    catch (e) { mount(box, errorBox(friendlyError(e))); }
  };
  await draw();
}


// Mensagem direta: chega ao sino de notificações de cada pessoa dentro do software (não depende de serviços externos).
async function tabAnuncio(box) {
  const { data: courses, error } = await supabase.from('courses').select('id, name').order('name');
  if (error) throw error;
  mount(box, html`<p class="intro">Escreva uma mensagem e escolha quem a recebe. Aparece nas notificações de cada pessoa assim que entrar no software.</p>
<form id="an-form" class="card" novalidate>
  <div class="field"><label for="an-a">Para quem</label><select id="an-a"><option value="all">Todos os utilizadores</option><option value="students">Todos os alunos</option><option value="teachers">Todos os professores</option><option value="course">Alunos ativos de um curso</option></select></div>
  <div class="field" id="an-cw" hidden><label for="an-c">Curso</label><select id="an-c">${(courses || []).map((c) => html`<option value="${c.id}">${c.name}</option>`)}</select></div>
  <div class="field"><label for="an-t">Título</label><input id="an-t" maxlength="160" required></div>
  <div class="field"><label for="an-b">Mensagem</label><textarea id="an-b" rows="5" maxlength="1500"></textarea></div>
  <div class="field"><label for="an-l">Ligação (opcional)</label><input id="an-l" maxlength="400" placeholder="#/cursos ou https://…"><small class="hint">Abre quando a pessoa tocar na notificação.</small></div>
  <p class="form-error" id="an-err" role="alert"></p>
  <div class="actions"><button class="btn btn-primary" type="submit">Enviar mensagem</button></div>
</form>`);
  const sel = box.querySelector('#an-a');
  sel.addEventListener('change', () => { box.querySelector('#an-cw').hidden = sel.value !== 'course'; });
  box.querySelector('#an-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = box.querySelector('#an-err'); err.textContent = '';
    const title = val(box, '#an-t').trim();
    if (!title) { err.textContent = 'Escreva um título.'; return; }
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
    const r = await supabase.rpc('admin_broadcast', { p_audience: sel.value, p_course: sel.value === 'course' ? val(box, '#an-c') : null, p_title: title, p_body: val(box, '#an-b'), p_link: val(box, '#an-l').trim() || null });
    btn.disabled = false;
    if (r.error) { err.textContent = friendlyError(r.error).replace(/^Não tem permissão.*/, r.error.message); return; }
    toast(`Mensagem enviada a ${r.data} pessoa${r.data === 1 ? '' : 's'}.`, 'success');
    e.target.reset(); box.querySelector('#an-cw').hidden = true;
  });
}

async function tabAvisos(box, ctx, redraw) {
  const [lessons, st] = await Promise.all([
    supabase.from('lessons').select('id, title, starts_at, course:courses!lessons_course_id_fkey(name)').order('starts_at', { ascending: false }).limit(50),
    events('status').catch((e) => ({ error: e.message })),
  ]);
  mount(box, html`
<p class="intro">Escolha uma aula e envie o aviso ou lembrete aos alunos ativos do curso. O pedido entra numa fila e é enviado ao fluxo do Manus com repetição automática se falhar; nunca é enviado duas vezes para a mesma aula e antecedência.</p>
${st.error ? errorBox(st.error) : st.configured ? '' : html`<p class="state state-error" role="alert">O webhook do Manus ainda não está configurado (segredo <code>MANUS_WEBHOOK_URL</code> no Supabase). Os avisos ficam na fila até estar.</p>`}
<form id="ev-form" class="card" novalidate>
  <div class="field"><label for="ev-l">Aula</label><select id="ev-l">${(lessons.data || []).map((l) => html`<option value="${l.id}">${dateTime(l.starts_at)} — ${l.title} (${l.course?.name || '—'})</option>`)}</select></div>
  <div class="field"><label for="ev-k">Tipo</label><select id="ev-k"><option value="aula">Aula marcada</option><option value="lembrete">Lembrete</option></select></div>
  <div class="field"><label for="ev-m">Antecedência do lembrete (minutos)</label><input id="ev-m" type="number" min="5" max="10080" value="60"></div>
  <p class="form-error" id="ev-err" role="alert"></p>
  <div class="actions"><button class="btn btn-primary" type="submit">Pôr na fila</button> <button class="btn" type="button" id="ev-run">Enviar agora a fila</button> <button class="btn" type="button" id="ev-retry">Reativar falhados</button></div>
</form>
${st.counts ? html`<p>Na fila: <b>${st.counts.pending}</b> · A repetir: <b>${st.counts.failed}</b> · Enviados: <b>${st.counts.sent}</b> · Falhados: <b>${st.counts.dead}</b></p>
<div class="table-wrap"><table class="table"><thead><tr><th>Tipo</th><th>Estado</th><th>Tentativas</th><th>Criado</th><th>Erro</th></tr></thead><tbody>${(st.recent || []).map((r) => html`<tr><td data-label="Tipo">${r.event_type}</td><td data-label="Estado">${pill(...EV_STATE[r.status])}</td><td data-label="Tentativas">${r.attempts}</td><td data-label="Criado">${dateTime(r.created_at)}</td><td data-label="Erro">${r.last_error || '—'}</td></tr>`)}</tbody></table></div>` : ''}`);
  box.querySelector('#ev-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = box.querySelector('#ev-err'); err.textContent = '';
    const kind = val(box, '#ev-k');
    const r = await supabase.rpc('enqueue_class_event', { p_lesson: val(box, '#ev-l'), p_kind: kind, p_minutes: kind === 'lembrete' ? Number(val(box, '#ev-m')) : null });
    if (r.error) { err.textContent = friendlyError(r.error).replace(/^Não tem permissão.*/, r.error.message); return; }
    toast('Aviso colocado na fila.', 'success'); redraw();
  });
  box.querySelector('#ev-run').addEventListener('click', async () => {
    try { const r = await events('process', 'POST'); toast(`Processados: ${r.sent} enviados, ${r.failed} a repetir, ${r.dead} falhados.`, r.sent || !r.claimed ? 'success' : 'error'); redraw(); }
    catch (e) { toast(e.message, 'error'); }
  });
  box.querySelector('#ev-retry').addEventListener('click', async () => {
    try { const r = await events('retry', 'POST'); toast(`${r.requeued} reativados.`, 'success'); redraw(); } catch (e) { toast(e.message, 'error'); }
  });
}

async function tabModelos(box) {
  const { data, error } = await supabase.from('comm_templates').select('*').order('key');
  if (error) throw error;
  mount(box, html`<p class="intro">Modelos de mensagem. Variáveis: <code>{{nome}}</code>, <code>{{titulo}}</code>, <code>{{data}}</code>, <code>{{link}}</code>.</p>
${(data || []).map((t) => html`<form class="card tpl" data-key="${t.key}" novalidate><h2>${t.title}</h2>
<div class="field"><label for="s-${t.key}">Assunto</label><input id="s-${t.key}" type="text" maxlength="200" value="${t.subject}"></div>
<div class="field"><label for="b-${t.key}">Mensagem</label><textarea id="b-${t.key}" rows="5" maxlength="4000">${t.body}</textarea></div>
<div class="actions"><button class="btn btn-primary" type="submit">Guardar</button></div></form>`)}`);
  box.querySelectorAll('.tpl').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const k = f.dataset.key;
    const r = await supabase.from('comm_templates').update({ subject: val(f, `#s-${k}`).trim(), body: val(f, `#b-${k}`), updated_at: new Date().toISOString() }).eq('key', k).select('key');
    toast(r.error || !r.data?.length ? friendlyError(r.error) : 'Modelo guardado.', r.error ? 'error' : 'success');
  }));
}

async function tabEmails(box) {
  const { data, error } = await supabase.from('email_outbox').select('id, to_email, subject, status, attempts, error, created_at, sent_at').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  const mask = (e) => { const i = String(e).indexOf('@'); return i < 1 ? '—' : `${e[0]}***${e.slice(i)}`; };
  mount(box, html`<p class="intro">Histórico de e-mails da fila. O envio real só funciona depois de configurar o fornecedor (Resend). Endereços mascarados.</p>
${(data || []).length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>Para</th><th>Assunto</th><th>Estado</th><th>Tentativas</th><th>Criado</th></tr></thead><tbody>${data.map((m) => html`<tr><td data-label="Para">${mask(m.to_email)}</td><td data-label="Assunto">${m.subject}</td><td data-label="Estado">${pill(...(MAIL_STATE[m.status] || ['muted', m.status]))}${m.error ? html`<br><small class="muted">${m.error}</small>` : ''}</td><td data-label="Tentativas">${m.attempts}</td><td data-label="Criado">${dateTime(m.created_at)}</td></tr>`)}</tbody></table></div>` : empty('Ainda não há e-mails.')}`);
}

// ======================= Fase 7: Biblioteca (AFA Store) =======================
export async function libraryPage(el) {
  const draw = async () => {
    mount(el, html`${H1('Biblioteca AFA Store')}${loading()}`);
    const r = await supabase.rpc('shop_my_library');
    if (r.error) return mount(el, html`${H1('Biblioteca AFA Store')}${errorBox(friendlyError(r.error))}`);
    const rows = r.data || [];
    const ST = { pendente: ['muted', 'A aguardar pagamento'], comprovativo_enviado: ['muted', 'Comprovativo em análise'], pago: ['ok', 'Pago'], cancelado: ['bad', 'Cancelado'] };
    mount(el, html`${H1('Biblioteca AFA Store')}
<p class="intro">Aqui aparecem os produtos digitais das suas encomendas. Para associar uma encomenda feita na loja, indique o código e o código de acesso que recebeu. O download só fica disponível depois de a equipa confirmar o pagamento, e a ligação é temporária.</p>
<p><a class="btn btn-primary" href="../loja/" target="_blank" rel="noopener">Ver a loja</a></p>
<form id="link-form" class="card" novalidate>
  <div class="field"><label for="l-code">Código da encomenda</label><input id="l-code" type="text" maxlength="20" autocomplete="off"></div>
  <div class="field"><label for="l-tok">Código de acesso</label><input id="l-tok" type="text" maxlength="100" autocomplete="off"></div>
  <p class="form-error" id="l-err" role="alert"></p>
  <div class="actions"><button class="btn" type="submit">Associar à minha conta</button></div>
</form>
${rows.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>Encomenda</th><th>Produto</th><th>Preço</th><th>Estado</th><th></th></tr></thead><tbody>${rows.map((x) => html`<tr><td data-label="Encomenda">${x.order_code}</td><td data-label="Produto">${x.title}</td><td data-label="Preço">${money(x.price_kz, 'AOA')}</td><td data-label="Estado">${pill(...(ST[x.order_status] || ['muted', x.order_status]))}</td><td>${x.access_token ? html`<button class="btn btn-small btn-success" data-dl="${x.product_id}" data-code="${x.order_code}" data-tok="${x.access_token}">Descarregar</button>` : ''}</td></tr>`)}</tbody></table></div>` : empty('Ainda não associou nenhuma encomenda.')}`);
    el.querySelector('#link-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = el.querySelector('#l-err'); err.textContent = '';
      const ok = await supabase.rpc('shop_link_order', { p_code: val(el, '#l-code'), p_token: val(el, '#l-tok') });
      if (ok.error) { err.textContent = friendlyError(ok.error); return; }
      if (!ok.data) { err.textContent = 'Código ou código de acesso incorretos.'; return; }
      toast('Encomenda associada.', 'success'); draw();
    });
    el.onclick = async (e) => {
      const b = e.target.closest('[data-dl]'); if (!b) return;
      b.disabled = true;
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/shop-download`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` }, body: JSON.stringify({ code: b.dataset.code, token: b.dataset.tok, product_id: b.dataset.dl }) });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.url) throw new Error(out.error || 'Download indisponível.');
        location.assign(out.url);
      } catch (er) { toast(er.message, 'error'); }
      b.disabled = false;
    };
  };
  await draw();
}

// ======================= Exportação para Excel (CSV) =======================
// Só lê o que o perfil já pode ver (RLS). O ficheiro abre diretamente no Excel (UTF-8 com BOM, separador ";").
const EXPORTS = {
  alunos: { label: 'Alunos', roles: ['admin'], table: 'profiles', cols: 'full_name, phone, location, user_type, created_at', filter: (q) => q.eq('user_type', 'student') },
  inscricoes: { label: 'Inscrições', roles: ['admin'], table: 'enrollments', cols: 'id, student_id, course_id, status, start_date, created_at' },
  pagamentos: { label: 'Pagamentos', roles: ['admin'], table: 'payments', cols: 'id, enrollment_id, amount, currency, payment_method, status, paid_at, created_at' },
  presencas: { label: 'Presenças e notas', roles: ['admin', 'teacher'], table: 'attendance', cols: 'lesson_id, student_id, status, score, notes, created_at' },
  cursos: { label: 'Cursos', roles: ['admin'], table: 'courses', cols: 'name, language, modality, tuition_amount, registration_amount, active' },
  leads: { label: 'Leads', roles: ['admin'], table: 'leads', cols: 'full_name, phone, email, source, interested_course, status, created_at' },
};
export function toCsv(rows, cols) {
  const esc = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // evita injeção de fórmulas no Excel
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [cols.join(';'), ...rows.map((r) => cols.map((c) => esc(r[c])).join(';'))].join('\r\n');
}
export async function exportPage(el, ctx) {
  const items = Object.entries(EXPORTS).filter(([, e]) => e.roles.includes(ctx.role));
  mount(el, html`${H1('Exportar para Excel')}
<p class="intro">Descarregue listas em formato CSV, que abre no Excel e no Google Sheets. Só aparecem os dados a que o seu perfil tem acesso.</p>
<div class="card">${items.map(([k, e]) => html`<p><button class="btn" data-exp="${k}">${e.label}</button></p>`)}</div>`);
  el.onclick = async (ev) => {
    const b = ev.target.closest('[data-exp]'); if (!b) return;
    const e = EXPORTS[b.dataset.exp]; b.disabled = true;
    try {
      let q = supabase.from(e.table).select(e.cols).limit(5000);
      if (e.filter) q = e.filter(q);
      const r = await q; if (r.error) throw r.error;
      const cols = e.cols.split(',').map((s) => s.trim());
      const url = URL.createObjectURL(new Blob([toCsv(r.data || [], cols)], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = `${b.dataset.exp}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast(`${(r.data || []).length} linhas exportadas.`, 'success');
    } catch (er) { toast(friendlyError(er), 'error'); }
    b.disabled = false;
  };
}
