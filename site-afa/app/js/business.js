// BUSINESS MANAGEMENT: gestão administrativa de AFA Services, WAL e FORM+.
// Usa as tabelas e funções que já existem no Supabase (afa_*, wal_*, formplus_requests, business_dashboard,
// business_clients). Só o administrador tem acesso: quem decide é a RLS (private.is_admin()); a interface apenas esconde menus.
import { supabase } from './supabase.js';
import { html, raw, mount } from './html.js';
import { fieldHtml } from './crud.js';
import { validateFields, coerceValues } from './validate.js';
import { money, dateTime, dateOnly, toLocalInput, friendlyError } from './format.js';
import { toast, loading, empty, errorBox, tile, pill } from './ui.js';
import { stagger, shake, animateCounts } from './fx.js';
import { toCsv } from './extras.js';

const PRIVATE = 'afa-business-private';
const PUBLIC = 'afa-business-public';
const dash = (v) => (v === null || v === undefined || v === '' ? '—' : v);
export const slugifyName = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
const H1 = (t) => html`<h1 id="page-title" tabindex="-1">${t}</h1>`;

export const SVC_STATUS = { recebido: 'Recebido', em_analise: 'Em análise', orcamento_enviado: 'Orçamento enviado', aguardando_aprovacao: 'Aguardando aprovação', aprovado: 'Aprovado', em_execucao: 'Em execução', concluido: 'Concluído', cancelado: 'Cancelado' };
export const FPL_STATUS = { novo_pedido: 'Novo pedido', em_analise: 'Em análise', aguardando_informacoes: 'Aguardando informações', viabilidade_confirmada: 'Viabilidade confirmada', proposta_enviada: 'Proposta enviada', aguardando_pagamento: 'Aguardando pagamento', aprovado: 'Aprovado', em_preparacao: 'Em preparação', formacao_iniciada: 'Formação iniciada', concluido: 'Concluído', nao_aprovado: 'Não aprovado' };
export const WAL_STATUS = { pendente: 'Pendente', confirmada: 'Confirmada', lista_espera: 'Lista de espera', cancelada: 'Cancelada', recusada: 'Recusada' };
const PAY_STATUS = { nao_aplicavel: 'Não aplicável', pendente: 'Pendente', comprovativo_enviado: 'Comprovativo enviado', confirmado: 'Confirmado', rejeitado: 'Rejeitado' };
const QUOTE_STATUS = { rascunho: 'Rascunho', enviado: 'Enviado', aprovado: 'Aprovado', rejeitado: 'Rejeitado' };
const EV_STATUS = { rascunho: 'Rascunho', publicado: 'Publicado', cancelado: 'Cancelado', concluido: 'Concluído' };
const KINDS = { workshop: 'Workshop', palestra: 'Palestra', seminario: 'Seminário', conferencia: 'Conferência', formacao_empresarial: 'Formação empresarial' };
const MODALITY = { presencial: 'Presencial', online: 'Online', hibrido: 'Híbrido', hibrida: 'Híbrida' };
const opts = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));
const GOOD = new Set(['aprovado', 'confirmada', 'confirmado', 'concluido', 'formacao_iniciada', 'publicado']);
const BAD = new Set(['cancelado', 'cancelada', 'recusada', 'rejeitado', 'nao_aprovado']);
const NEW = new Set(['recebido', 'novo_pedido', 'pendente', 'rascunho']);
const statusPill = (key, map) => pill(GOOD.has(key) ? 'ok' : BAD.has(key) ? 'bad' : NEW.has(key) ? 'new' : 'pending', map[key] || key);

const uuid = () => crypto.randomUUID();
const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
const safeName = (name) => {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot).toLowerCase().replace(/[^a-z0-9.]/g, '').slice(0, 8) : '';
  const base = slugify(dot > 0 ? name.slice(0, dot) : name) || 'ficheiro';
  return `${base}${ext}`;
};

export async function must(promise) {
  const r = await promise;
  if (r.error) throw r.error;
  return r.data;
}
async function openPrivate(path) {
  const { data, error } = await supabase.storage.from(PRIVATE).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) { toast('Não foi possível abrir o ficheiro.', 'error'); return; }
  window.open(data.signedUrl, '_blank', 'noopener');
}
export async function uploadPublic(file, folder, bucket = PUBLIC) {
  const path = `${folder}/${uuid()}/${safeName(file.name)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}
const pubUrl = (path) => supabase.storage.from(PUBLIC).getPublicUrl(path).data.publicUrl;

function download(rows, cols, name) {
  const url = URL.createObjectURL(new Blob([toCsv(rows, cols)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(`${rows.length} linhas exportadas.`, 'success');
}

// Confirmação com <dialog> (devolve Promise<boolean>).
export function confirmBox(text, okLabel = 'Confirmar') {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'confirm';
    mount(dlg, html`<form method="dialog"><h2>Confirmar</h2><p>${text}</p><div class="actions"><button class="btn" value="no">Cancelar</button><button class="btn btn-danger" value="yes">${okLabel}</button></div></form>`);
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => { resolve(dlg.returnValue === 'yes'); dlg.remove(); });
    dlg.showModal();
  });
}

// ---------- lista com pesquisa, filtros e exportação ----------
export function listView(host, cfg) {
  let rows = cfg.rows;
  mount(host, html`<div class="toolbar"><label class="sr-only" for="bq">Pesquisar</label><input type="search" id="bq" placeholder="Pesquisar…" autocomplete="off">${(cfg.filters || []).map((f, i) => html`<label class="sr-only" for="bf${i}">${f.label}</label><select id="bf${i}"><option value="">${f.label}: todos</option>${f.options.map((o) => html`<option value="${o.value}">${o.label}</option>`)}</select>`)}<span class="count" role="status"></span>${cfg.exportCols ? html`<button type="button" class="btn btn-small" data-export>Exportar CSV</button>` : ''}${cfg.newLabel ? html`<button type="button" class="btn btn-primary" data-new>${cfg.newLabel}</button>` : ''}</div><div class="bl"></div>`);
  const q = host.querySelector('#bq');
  const sels = (cfg.filters || []).map((_, i) => host.querySelector(`#bf${i}`));
  const list = host.querySelector('.bl');
  const count = host.querySelector('.count');
  let shown = [];
  function paint() {
    const term = q.value.trim().toLowerCase();
    shown = rows.filter((r) => (!term || String(cfg.search(r) || '').toLowerCase().includes(term)) && (cfg.filters || []).every((f, i) => !sels[i].value || f.test(r, sels[i].value)));
    count.textContent = `${shown.length} de ${rows.length}`;
    if (!rows.length) return mount(list, empty(cfg.empty));
    if (!shown.length) return mount(list, empty('Nenhum resultado para a pesquisa ou filtro atual.'));
    mount(list, html`<div class="table-wrap"><table class="table"><thead><tr>${cfg.columns.map((c) => html`<th scope="col">${c.label}</th>`)}<th scope="col"><span class="sr-only">Ações</span></th></tr></thead><tbody>${shown.map((r) => html`<tr>${cfg.columns.map((c) => html`<td data-label="${c.label}">${c.cell(r)}</td>`)}<td data-label="Ações">${(cfg.actions || []).map((a) => html`<button type="button" class="btn btn-small ${a.danger ? 'btn-danger' : ''}" data-act="${a.key}" data-id="${r.id}">${a.label}</button> `)}</td></tr>`)}</tbody></table></div>`);
    stagger(list, 'tbody tr');
  }
  q.addEventListener('input', paint);
  sels.forEach((s) => s.addEventListener('change', paint));
  host.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act],[data-new],[data-export]');
    if (!b || !host.contains(b)) return;
    if (b.hasAttribute('data-new')) return cfg.onNew?.();
    if (b.hasAttribute('data-export')) return download(shown, cfg.exportCols, cfg.exportName || 'exportacao');
    const row = rows.find((r) => String(r.id) === b.dataset.id);
    const act = (cfg.actions || []).find((a) => a.key === b.dataset.act);
    if (row && act) act.fn(row);
  });
  paint();
  return { set(next) { rows = next; paint(); } };
}

// ---------- janela de edição genérica ----------
// Campos: os do crud.js + type 'file' (carrega para o bucket público), 'multi' (várias opções) e 'readonly'.
export function formDialog(cfg) {
  const { fields, row = null, title, save, extra } = cfg;
  const dlg = document.createElement('dialog');
  document.body.appendChild(dlg);
  const fieldBlock = (f) => {
    const v = row ? row[f.name] : f.default;
    if (f.type === 'file') return html`<div class="field"><label for="f-${f.name}">${f.label}</label><input type="file" id="f-${f.name}" name="${f.name}" accept="${f.accept || ''}">${v ? html`<small class="hint">Ficheiro atual: ${String(v).split('/').pop()} (carregue outro para substituir)</small>` : ''}<span class="field-error" id="err-${f.name}" role="alert"></span></div>`;
    if (f.type === 'multi') {
      const cur = new Set(v || []);
      return html`<fieldset class="field"><legend>${f.label}</legend>${f.options.length ? f.options.map((o) => html`<label class="check"><input type="checkbox" name="${f.name}" value="${o.value}" ${cur.has(o.value) ? raw('checked') : ''}> ${o.label}</label>`) : html`<small class="hint">Ainda não há opções disponíveis.</small>`}</fieldset>`;
    }
    return fieldHtml(f, f.type === 'datetime' ? toLocalInput(v) : v, f.options);
  };
  mount(dlg, html`<form id="bfrm" novalidate><h2>${title}</h2>${extra ? extra(row) : ''}${fields.map(fieldBlock)}<p class="form-error" id="bform-error" role="alert"></p><div class="actions"><button type="button" class="btn" data-cancel>Cancelar</button><button type="submit" class="btn btn-primary">Guardar</button></div></form>`);
  const form = dlg.querySelector('#bfrm');
  const errLine = dlg.querySelector('#bform-error');
  dlg.querySelector('[data-cancel]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => dlg.remove());
  cfg.onOpen?.(dlg, form);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    errLine.textContent = '';
    form.querySelectorAll('.field-error').forEach((s) => (s.textContent = ''));
    const std = fields.filter((f) => !['file', 'multi'].includes(f.type));
    const fd = new FormData(form);
    const values = {};
    for (const f of std) values[f.name] = f.type === 'checkbox' ? fd.has(f.name) : fd.get(f.name);
    const errors = validateFields(std, values);
    const names = Object.keys(errors);
    if (names.length) {
      names.forEach((n) => { form.querySelector(`#err-${n}`).textContent = errors[n]; });
      form.querySelector(`#f-${names[0]}`)?.focus();
      shake(dlg);
      return;
    }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const payload = coerceValues(std, values);
      for (const f of fields.filter((x) => x.type === 'multi')) payload[f.name] = fd.getAll(f.name);
      for (const f of fields.filter((x) => x.type === 'file')) {
        const file = form.querySelector(`#f-${f.name}`).files[0];
        if (file) {
          if (file.size > 10 * 1048576) throw new Error('O ficheiro excede 10 MB.');
          payload[f.name] = await uploadPublic(file, f.folder || 'geral', cfg.bucket);
        } else if (!row) payload[f.name] = null;
      }
      if (cfg.beforeSave) await cfg.beforeSave(payload, row, form);
      await save(payload, row, form);
      dlg.close();
      toast('Guardado com sucesso.', 'success');
      cfg.onDone?.();
    } catch (e) {
      errLine.textContent = e.userFacing ? e.message : friendlyError(e);
      shake(dlg);
    } finally {
      btn.disabled = false;
    }
  });
  dlg.showModal();
  form.querySelector('input,select,textarea')?.focus();
  return dlg;
}

// ---------- separadores ----------
export function tabs(el, defs, active = 0) {
  mount(el, html`<div class="tabs" role="tablist">${defs.map((d, i) => html`<button type="button" class="tab" role="tab" aria-selected="${i === active}" data-tab="${i}">${d.label}</button>`)}</div><div class="tab-body tab-in"></div>`);
  const body = el.querySelector('.tab-body');
  const go = async (i) => {
    el.querySelectorAll('.tab').forEach((t, k) => t.setAttribute('aria-selected', String(k === i)));
    const view = document.createElement('div');
    body.replaceChildren(view);
    mount(view, loading());
    try { await defs[i].render(view); } catch (e) { mount(view, errorBox(friendlyError(e))); }
  };
  el.querySelector('.tabs').addEventListener('click', (ev) => { const t = ev.target.closest('[data-tab]'); if (t) go(Number(t.dataset.tab)); });
  return go(active);
}

// ======================= DASHBOARD GERAL =======================
async function dashboardBusiness(el) {
  mount(el, html`${H1('Business Management')}${loading()}`);
  try {
    const d = await must(supabase.rpc('business_dashboard'));
    const n = (k) => Number(d[k] || 0);
    mount(el, html`${H1('Dashboard geral')}
<p class="intro">Indicadores calculados em tempo real a partir da base de dados (AFA Services, WAL e FORM+).</p>
<div class="tiles">
${tile(n('services_total'), 'Pedidos AFA Services', 'clipboard', '#/negocios-servicos')}
${tile(n('services_pending'), 'Pedidos pendentes', 'target', '#/negocios-servicos')}
${tile(n('services_running'), 'Serviços em execução', 'rocket', '#/negocios-servicos')}
${tile(n('events_published'), 'Eventos publicados', 'calendar', '#/negocios-wal')}
${tile(n('wal_registrations'), 'Inscrições WAL', 'users', '#/negocios-inscricoes')}
${tile(n('formplus_total'), 'Pedidos FORM+ recebidos', 'book', '#/negocios-formplus')}
${tile(n('formplus_approved'), 'Cursos aprovados', 'check', '#/negocios-formplus')}
${tile(n('completed_total'), 'Pedidos concluídos', 'check', '#/negocios-pedidos')}
${tile(money(n('revenue_total')), 'Receita registada', 'card', '#/negocios-relatorios')}
</div>
<section class="card"><h2>Atenção imediata</h2><ul class="list">
<li>${n('formplus_new')} pedido(s) FORM+ novos por analisar — <a href="#/negocios-formplus">abrir</a></li>
<li>${n('wal_pending')} inscrição(ões) WAL pendentes de confirmação — <a href="#/negocios-inscricoes">abrir</a></li>
<li>${n('services_pending')} pedido(s) de serviço à espera de análise ou orçamento — <a href="#/negocios-servicos">abrir</a></li></ul></section>
<section class="card"><h2>Receita por unidade</h2><p>AFA Services: <b>${money(n('revenue_services'))}</b> · WAL: <b>${money(n('revenue_wal'))}</b> · FORM+: <b>${money(n('revenue_formplus'))}</b></p><p class="hint">Soma dos valores pagos registados em cada pedido ou inscrição.</p></section>`);
    animateCounts(el);
  } catch (e) { mount(el, html`${H1('Dashboard geral')}${errorBox(friendlyError(e))}`); }
}

// ======================= AFA SERVICES =======================
async function svcRequests(host, ctx) {
  const [rows, quotes] = await Promise.all([
    must(supabase.from('afa_service_requests').select('*').order('created_at', { ascending: false }).limit(1000)),
    must(supabase.from('afa_service_quotes').select('*').order('created_at', { ascending: false }).limit(2000)),
  ]);
  const quotesOf = (id) => quotes.filter((q) => q.request_id === id);
  async function reload() {
    const [r2, q2] = await Promise.all([
      must(supabase.from('afa_service_requests').select('*').order('created_at', { ascending: false }).limit(1000)),
      must(supabase.from('afa_service_quotes').select('*').order('created_at', { ascending: false }).limit(2000)),
    ]);
    rows.splice(0, rows.length, ...r2);
    quotes.splice(0, quotes.length, ...q2);
    view.set(rows);
  }
  const view = listView(host, {
    rows,
    empty: 'Ainda não há pedidos de serviço. Quando um cliente submeter o formulário em AFA Services, aparece aqui.',
    search: (r) => `${r.code} ${r.client_name} ${r.company_name} ${r.email} ${r.service_name}`,
    filters: [{ label: 'Estado', options: opts(SVC_STATUS), test: (r, v) => r.status === v }],
    exportCols: ['code', 'created_at', 'client_name', 'company_name', 'email', 'phone', 'service_name', 'status', 'quoted_amount', 'amount_paid', 'location', 'desired_date'],
    exportName: 'afa-services-pedidos',
    columns: [
      { label: 'Código', cell: (r) => r.code },
      { label: 'Data', cell: (r) => dateTime(r.created_at) },
      { label: 'Cliente', cell: (r) => html`${r.client_name}${r.company_name ? html`<br><small>${r.company_name}</small>` : ''}` },
      { label: 'Serviço', cell: (r) => r.service_name },
      { label: 'Estado', cell: (r) => statusPill(r.status, SVC_STATUS) },
      { label: 'Orçamento', cell: (r) => (r.quoted_amount != null ? money(r.quoted_amount) : '—') },
    ],
    actions: [{ key: 'open', label: 'Abrir', fn: (r) => openRequest(r) }],
  });
  function openRequest(r) {
    const qs = quotesOf(r.id);
    const files = Array.isArray(r.files) ? r.files : [];
    const dlg = formDialog({
      title: `Pedido ${r.code}`,
      row: r,
      extra: () => html`<div class="card"><p><b>${r.client_name}</b>${r.company_name ? ` · ${r.company_name}` : ''}<br>${r.email} · ${r.phone}</p><p><b>${r.service_name}</b> — ${dash(r.location)} — data pretendida: ${dateOnly(r.desired_date)} — orçamento estimado: ${r.budget_estimate != null ? money(r.budget_estimate) : '—'}</p><p style="white-space:pre-wrap">${r.description}</p>${files.length ? html`<p>Ficheiros: ${files.map((f, i) => html`<button type="button" class="btn btn-small" data-file="${i}">${f.name}</button> `)}</p>` : ''}<h3>Orçamentos</h3>${qs.length ? html`<ul class="list">${qs.map((q) => html`<li>${money(q.amount)} — ${QUOTE_STATUS[q.status]}${q.valid_until ? ` (válido até ${dateOnly(q.valid_until)})` : ''} <button type="button" class="btn btn-small" data-quote="${q.id}">Editar</button></li>`)}</ul>` : html`<p class="hint">Sem orçamentos.</p>`}<button type="button" class="btn btn-small btn-primary" data-newquote>Criar orçamento</button></div>`,
      fields: [
        { name: 'status', label: 'Estado do pedido', type: 'select', required: true, options: opts(SVC_STATUS) },
        { name: 'quoted_amount', label: 'Valor orçamentado (AOA)', type: 'number', min: 0 },
        { name: 'amount_paid', label: 'Valor já pago (AOA)', type: 'number', min: 0, default: 0, required: true },
        { name: 'admin_notes', label: 'Observações administrativas', type: 'textarea', maxLength: 4000 },
      ],
      save: async (p, row) => { const d = await must(supabase.from('afa_service_requests').update(p).eq('id', row.id).select('id')); if (!d.length) throw new Error('Sem permissão ou registo inexistente.'); },
      onDone: reload,
      onOpen: (d) => {
        d.addEventListener('click', (ev) => {
          const f = ev.target.closest('[data-file]');
          if (f) openPrivate(files[Number(f.dataset.file)].path);
          const nq = ev.target.closest('[data-newquote]');
          if (nq) { d.close(); quoteDialog({ request: r, ctx, onDone: reload }); }
          const eq = ev.target.closest('[data-quote]');
          if (eq) { d.close(); quoteDialog({ request: r, quote: qs.find((x) => x.id === eq.dataset.quote), ctx, onDone: reload }); }
        });
      },
    });
    return dlg;
  }
}

function quoteDialog({ request, quote = null, ctx, onDone }) {
  formDialog({
    title: quote ? `Editar orçamento — ${request.code}` : `Novo orçamento — ${request.code}`,
    row: quote,
    fields: [
      { name: 'amount', label: 'Valor (AOA)', type: 'number', required: true, min: 0 },
      { name: 'valid_until', label: 'Válido até', type: 'date' },
      { name: 'description', label: 'Descrição / condições', type: 'textarea', maxLength: 2000, hint: 'Aparece no email enviado ao cliente.' },
      { name: 'status', label: 'Estado', type: 'select', required: true, options: opts(QUOTE_STATUS), default: 'rascunho', hint: 'Ao passar a "Enviado", o cliente é notificado por email e o pedido passa a "Orçamento enviado".' },
    ],
    save: async (p, row) => {
      if (row) { const d = await must(supabase.from('afa_service_quotes').update(p).eq('id', row.id).select('id')); if (!d.length) throw new Error('Sem permissão.'); }
      else await must(supabase.from('afa_service_quotes').insert({ ...p, request_id: request.id, created_by: ctx.user.id }).select('id'));
    },
    onDone,
  });
}

async function svcCatalog(host) {
  const rows = await must(supabase.from('afa_service_catalog').select('*').order('sort_order').order('name'));
  const reload = async () => view.set(await must(supabase.from('afa_service_catalog').select('*').order('sort_order').order('name')));
  const edit = (r) => formDialog({
    title: r ? 'Editar serviço' : 'Novo serviço',
    row: r,
    fields: [
      { name: 'name', label: 'Nome do serviço', type: 'text', required: true, maxLength: 120 },
      { name: 'slug', label: 'Identificador (URL)', type: 'text', maxLength: 60, hint: 'Só letras minúsculas, números e hífens. Se vazio, é gerado a partir do nome.' },
      { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 600 },
      { name: 'image_path', label: 'Imagem do serviço (JPG, PNG ou WebP)', type: 'file', accept: 'image/jpeg,image/png,image/webp', folder: 'servicos' },
      { name: 'remove_image', label: 'Remover a imagem atual', type: 'checkbox', default: false },
      { name: 'icon', label: 'Ícone (1–3 caracteres ou emoji)', type: 'text', maxLength: 4 },
      { name: 'base_price', label: 'Preço base (AOA) — deixe vazio para "sob orçamento"', type: 'number', min: 0 },
      { name: 'price_note', label: 'Nota de preço', type: 'text', maxLength: 160 },
      { name: 'sort_order', label: 'Ordem', type: 'number', default: 0, min: 0 },
      { name: 'active', label: 'Visível no site', type: 'checkbox', default: true },
    ],
    beforeSave: (p) => { if (p.remove_image) p.image_path = null; delete p.remove_image; p.slug = slugify(p.slug || p.name); if (p.slug.length < 2) throw Object.assign(new Error('Identificador inválido.'), { userFacing: true }); p.sort_order = p.sort_order ?? 0; },
    save: async (p, row) => { if (row) await must(supabase.from('afa_service_catalog').update(p).eq('id', row.id).select('id')); else await must(supabase.from('afa_service_catalog').insert(p).select('id')); },
    onDone: reload,
  });
  const view = listView(host, {
    rows, newLabel: 'Novo serviço', onNew: () => edit(null), empty: 'O catálogo está vazio.',
    search: (r) => `${r.name} ${r.description}`,
    columns: [
      { label: 'Ordem', cell: (r) => r.sort_order }, { label: 'Serviço', cell: (r) => r.name },
      { label: 'Preço', cell: (r) => (r.base_price != null ? money(r.base_price) : 'Sob orçamento') },
      { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Visível') : pill('off', 'Oculto')) },
    ],
    actions: [
      { key: 'edit', label: 'Editar', fn: edit },
      { key: 'del', label: 'Eliminar', danger: true, fn: async (r) => { if (await confirmBox(`Eliminar o serviço "${r.name}"? Os pedidos já recebidos mantêm o nome do serviço.`, 'Eliminar')) { try { await must(supabase.from('afa_service_catalog').delete().eq('id', r.id).select('id')); toast('Serviço eliminado.', 'success'); reload(); } catch (e) { toast(friendlyError(e), 'error'); } } } },
    ],
  });
}

async function mediaTab(host, unit, extraFields = [], opts2 = {}) {
  const load = () => must(supabase.from('afa_business_media').select('*').eq('unit', unit).order('sort_order').order('created_at', { ascending: false }));
  const rows = await load();
  const edit = (r) => formDialog({
    title: r ? 'Editar item da galeria' : 'Novo item da galeria',
    row: r,
    fields: [
      { name: 'title', label: 'Título', type: 'text', required: true, maxLength: 120 },
      { name: 'kind', label: 'Tipo', type: 'select', required: true, options: [{ value: 'image', label: 'Imagem' }, { value: 'video', label: 'Vídeo' }], default: 'image' },
      { name: 'file_path', label: 'Ficheiro (imagem JPG/PNG/WebP ou vídeo MP4, até 10 MB)', type: 'file', accept: 'image/jpeg,image/png,image/webp,video/mp4', folder: unit },
      { name: 'external_url', label: 'ou ligação externa de vídeo (https://…, ex.: YouTube)', type: 'url' },
      { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 600 },
      ...extraFields,
      { name: 'sort_order', label: 'Ordem', type: 'number', default: 0, min: 0 },
      { name: 'active', label: 'Visível no site', type: 'checkbox', default: true },
    ],
    beforeSave: (p, row) => { if (!p.file_path && !p.external_url && !(row && row.file_path)) throw Object.assign(new Error('Carregue um ficheiro ou indique uma ligação.'), { userFacing: true }); p.unit = unit; p.sort_order = p.sort_order ?? 0; },
    save: async (p, row) => { if (row) await must(supabase.from('afa_business_media').update(p).eq('id', row.id).select('id')); else await must(supabase.from('afa_business_media').insert(p).select('id')); },
    onDone: async () => view.set(await load()),
  });
  const view = listView(host, {
    rows, newLabel: 'Adicionar à galeria', onNew: () => edit(null), empty: opts2.empty || 'A galeria está vazia. Adicione imagens e vídeos para aparecerem no site.',
    search: (r) => `${r.title} ${r.description}`,
    columns: [
      { label: 'Pré-visualização', cell: (r) => (r.kind === 'image' && r.file_path ? html`<img src="${pubUrl(r.file_path)}" alt="" width="64" height="48" style="object-fit:cover;border-radius:8px">` : r.kind === 'video' ? 'Vídeo' : '—') },
      { label: 'Título', cell: (r) => r.title }, { label: 'Ordem', cell: (r) => r.sort_order },
      { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Visível') : pill('off', 'Oculto')) },
    ],
    actions: [
      { key: 'edit', label: 'Editar', fn: edit },
      { key: 'del', label: 'Eliminar', danger: true, fn: async (r) => { if (await confirmBox(`Eliminar "${r.title}" da galeria?`, 'Eliminar')) { try { await must(supabase.from('afa_business_media').delete().eq('id', r.id).select('id')); if (r.file_path) await supabase.storage.from(PUBLIC).remove([r.file_path]); toast('Item eliminado.', 'success'); view.set(await load()); } catch (e) { toast(friendlyError(e), 'error'); } } } },
    ],
  });
}

export async function servicesPage(el, ctx) {
  mount(el, H1('AFA Services Management'));
  const host = document.createElement('div');
  el.appendChild(host);
  await tabs(host, [
    { label: 'Pedidos', render: (v) => svcRequests(v, ctx) },
    { label: 'Catálogo e preços', render: (v) => svcCatalog(v) },
    { label: 'Portefólio e galeria', render: (v) => mediaTab(v, 'services') },
  ]);
}

// ======================= WAL =======================
async function walEvents(host) {
  const [cats, speakers] = await Promise.all([
    must(supabase.from('afa_business_categories').select('slug,name').eq('unit', 'wal').order('sort_order')),
    must(supabase.from('wal_speakers').select('id,name').order('sort_order')),
  ]);
  const [rows, seatRows] = await Promise.all([loadEvents(), must(supabase.rpc('afa_wal_seats')).catch(() => [])]);
  async function loadEvents() { return must(supabase.from('wal_events').select('*').order('starts_at', { ascending: false })); }
  const catName = (s) => cats.find((c) => c.slug === s)?.name || '—';
  const taken = (id) => Number((seatRows || []).find((s) => s.event_id === id)?.taken || 0);
  const edit = async (r) => {
    let priv = null;
    if (r) priv = (await supabase.from('wal_event_private').select('*').eq('event_id', r.id).maybeSingle()).data;
    const row = r ? { ...r, online_url: priv?.online_url ?? null, admin_notes: priv?.admin_notes ?? null } : null;
    formDialog({
      title: r ? 'Editar evento' : 'Novo evento',
      row,
      fields: [
        { name: 'title', label: 'Título', type: 'text', required: true, maxLength: 160 },
        { name: 'kind', label: 'Tipo de evento', type: 'select', required: true, options: opts(KINDS), default: 'workshop' },
        { name: 'category_slug', label: 'Categoria', type: 'select', options: cats.map((c) => ({ value: c.slug, label: c.name })) },
        { name: 'status', label: 'Estado', type: 'select', required: true, options: opts(EV_STATUS), default: 'rascunho', hint: 'Só eventos "Publicado" ou "Concluído" aparecem no site.' },
        { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 4000 },
        { name: 'poster_path', label: 'Cartaz / imagem (JPG, PNG, WebP)', type: 'file', accept: 'image/jpeg,image/png,image/webp', folder: 'wal-posters' },
        { name: 'starts_at', label: 'Início', type: 'datetime', required: true },
        { name: 'ends_at', label: 'Fim', type: 'datetime' },
        { name: 'modality', label: 'Modalidade', type: 'select', required: true, options: opts({ presencial: 'Presencial', online: 'Online', hibrido: 'Híbrido' }), default: 'presencial' },
        { name: 'location', label: 'Localização', type: 'text', maxLength: 200 },
        { name: 'online_url', label: 'Ligação online (só visível a inscritos confirmados)', type: 'url' },
        { name: 'capacity', label: 'Capacidade máxima (vazio = ilimitada)', type: 'number', min: 1 },
        { name: 'price', label: 'Preço (AOA) — 0 = gratuito', type: 'number', min: 0, default: 0, required: true },
        { name: 'registration_open', label: 'Inscrições abertas', type: 'checkbox', default: true },
        { name: 'certificate_enabled', label: 'Emitir certificados de participação', type: 'checkbox', default: false },
        { name: 'speaker_ids', label: 'Oradores', type: 'multi', options: speakers.map((s) => ({ value: s.id, label: s.name })) },
        { name: 'admin_notes', label: 'Notas internas', type: 'textarea', maxLength: 2000 },
      ],
      beforeSave: (p, old) => {
        if (p.ends_at && new Date(p.ends_at) < new Date(p.starts_at)) throw Object.assign(new Error('O fim não pode ser anterior ao início.'), { userFacing: true });
        p.price = p.price ?? 0;
        if (!old) p.slug = `${slugify(p.title)}-${p.starts_at.slice(0, 10)}`.slice(0, 90);
      },
      save: async (p, old) => {
        const { online_url, admin_notes, ...ev } = p;
        let id = old?.id;
        if (old) { const d = await must(supabase.from('wal_events').update(ev).eq('id', id).select('id')); if (!d.length) throw new Error('Sem permissão.'); }
        else id = (await must(supabase.from('wal_events').insert(ev).select('id')))[0].id;
        await must(supabase.from('wal_event_private').upsert({ event_id: id, online_url, admin_notes }, { onConflict: 'event_id' }).select('event_id'));
      },
      onDone: async () => view.set(await loadEvents()),
    });
  };
  const view = listView(host, {
    rows, newLabel: 'Novo evento', onNew: () => edit(null),
    empty: 'Ainda não há eventos. Crie o primeiro workshop ou palestra e publique-o para aparecer no site.',
    search: (r) => `${r.title} ${r.location} ${catName(r.category_slug)}`,
    filters: [{ label: 'Estado', options: opts(EV_STATUS), test: (r, v) => r.status === v }, { label: 'Categoria', options: cats.map((c) => ({ value: c.slug, label: c.name })), test: (r, v) => r.category_slug === v }],
    columns: [
      { label: 'Evento', cell: (r) => html`${r.title}<br><small>${KINDS[r.kind]} · ${catName(r.category_slug)}</small>` },
      { label: 'Data', cell: (r) => dateTime(r.starts_at) },
      { label: 'Modalidade', cell: (r) => MODALITY[r.modality] },
      { label: 'Vagas', cell: (r) => (r.capacity ? `${taken(r.id)} / ${r.capacity}` : `${taken(r.id)} (sem limite)`) },
      { label: 'Preço', cell: (r) => (Number(r.price) > 0 ? money(r.price) : 'Gratuito') },
      { label: 'Estado', cell: (r) => statusPill(r.status, EV_STATUS) },
    ],
    actions: [
      { key: 'edit', label: 'Editar', fn: edit },
      { key: 'regs', label: 'Inscritos', fn: (r) => { location.hash = `#/negocios-inscricoes?evento=${r.id}`; } },
      { key: 'del', label: 'Eliminar', danger: true, fn: async (r) => {
        const n = taken(r.id);
        if (await confirmBox(`Eliminar "${r.title}"? Isto apaga também todas as inscrições deste evento${n ? ` (${n} ativas)` : ''}. Para manter o histórico, use antes o estado "Cancelado" ou "Concluído".`, 'Eliminar definitivamente')) {
          try { await must(supabase.from('wal_events').delete().eq('id', r.id).select('id')); toast('Evento eliminado.', 'success'); view.set(await loadEvents()); } catch (e) { toast(friendlyError(e), 'error'); }
        }
      } },
    ],
  });
}

async function walSpeakers(host) {
  const load = () => must(supabase.from('wal_speakers').select('*').order('sort_order').order('name'));
  const rows = await load();
  const edit = (r) => formDialog({
    title: r ? 'Editar orador' : 'Novo orador',
    row: r,
    fields: [
      { name: 'name', label: 'Nome', type: 'text', required: true, maxLength: 120 },
      { name: 'role_title', label: 'Cargo / especialidade', type: 'text', maxLength: 160 },
      { name: 'bio', label: 'Biografia', type: 'textarea', maxLength: 1000 },
      { name: 'photo_path', label: 'Fotografia', type: 'file', accept: 'image/jpeg,image/png,image/webp', folder: 'wal-speakers' },
      { name: 'sort_order', label: 'Ordem', type: 'number', default: 0, min: 0 },
      { name: 'active', label: 'Visível no site', type: 'checkbox', default: true },
    ],
    beforeSave: (p) => { p.sort_order = p.sort_order ?? 0; },
    save: async (p, row) => { if (row) await must(supabase.from('wal_speakers').update(p).eq('id', row.id).select('id')); else await must(supabase.from('wal_speakers').insert(p).select('id')); },
    onDone: async () => view.set(await load()),
  });
  const view = listView(host, {
    rows, newLabel: 'Novo orador', onNew: () => edit(null), empty: 'Ainda não há oradores registados.',
    search: (r) => `${r.name} ${r.role_title}`,
    columns: [{ label: 'Nome', cell: (r) => r.name }, { label: 'Cargo', cell: (r) => dash(r.role_title) }, { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Visível') : pill('off', 'Oculto')) }],
    actions: [
      { key: 'edit', label: 'Editar', fn: edit },
      { key: 'del', label: 'Eliminar', danger: true, fn: async (r) => { if (await confirmBox(`Eliminar o orador "${r.name}"?`, 'Eliminar')) { try { await must(supabase.from('wal_speakers').delete().eq('id', r.id).select('id')); toast('Orador eliminado.', 'success'); view.set(await load()); } catch (e) { toast(friendlyError(e), 'error'); } } } },
    ],
  });
}

export async function walPage(el) {
  mount(el, H1('WAL Management'));
  const host = document.createElement('div');
  el.appendChild(host);
  await tabs(host, [
    { label: 'Eventos', render: (v) => walEvents(v) },
    { label: 'Oradores', render: (v) => walSpeakers(v) },
    { label: 'Galeria de eventos', render: (v) => mediaTab(v, 'wal') },
  ]);
}

// ---------- inscrições WAL (presenças, pagamentos, certificados) ----------
export async function registrationsPage(el) {
  mount(el, html`${H1('Inscrições')}${loading()}`);
  try {
    const events = await must(supabase.from('wal_events').select('id,title,certificate_enabled,price').order('starts_at', { ascending: false }));
    const load = async () => (await must(supabase.from('wal_registrations').select('*').order('created_at', { ascending: false }).limit(2000))).map((r) => ({ ...r, certificate: Boolean(r.certificate_issued_at) }));
    const rows = await load();
    const title = (id) => events.find((e) => e.id === id)?.title || '—';
    const pre = new URLSearchParams((location.hash.split('?')[1] || '')).get('evento');
    mount(el, html`${H1('Inscrições WAL')}<p class="intro">Confirme inscrições e pagamentos, registe presenças e emita certificados. O participante é notificado por email nas alterações de estado.</p><div id="reg-host"></div>`);
    const edit = (r) => {
      const ev = events.find((e) => e.id === r.event_id);
      formDialog({
        title: `Inscrição ${r.code}`,
        row: r,
        extra: () => html`<div class="card"><p><b>${r.full_name}</b><br>${r.email} · ${r.phone}</p><p>${title(r.event_id)} — ${r.participation_mode === 'online' ? 'Online' : 'Presencial'}${ev && Number(ev.price) > 0 ? ` — preço ${money(ev.price)}` : ' — gratuito'}</p>${r.proof_path ? html`<p><button type="button" class="btn btn-small" data-proof>Ver comprovativo</button></p>` : ''}</div>`,
        fields: [
          { name: 'status', label: 'Estado da inscrição', type: 'select', required: true, options: opts(WAL_STATUS) },
          { name: 'payment_status', label: 'Pagamento', type: 'select', required: true, options: opts(PAY_STATUS) },
          { name: 'amount_paid', label: 'Valor pago (AOA)', type: 'number', min: 0, default: 0, required: true, hint: 'Se marcar o pagamento como "Confirmado" com valor 0, é preenchido o preço do evento.' },
          { name: 'attended', label: 'Presença registada', type: 'checkbox' },
          ...(ev?.certificate_enabled ? [{ name: 'certificate', label: 'Certificado emitido (disponível ao participante)', type: 'checkbox' }] : []),
          { name: 'notes', label: 'Notas', type: 'textarea', maxLength: 2000 },
        ],
        onOpen: (d) => { d.addEventListener('click', (e) => { if (e.target.closest('[data-proof]')) { supabase.storage.from(PRIVATE).createSignedUrl(r.proof_path, 120).then(({ data }) => data?.signedUrl ? window.open(data.signedUrl, '_blank', 'noopener') : toast('Não foi possível abrir o comprovativo.', 'error')); } }); },
        beforeSave: (p, old) => {
          if (p.certificate !== undefined) {
            if (p.certificate && !p.attended) throw Object.assign(new Error('Só pode emitir certificado a quem tem presença registada.'), { userFacing: true });
            p.certificate_issued_at = p.certificate ? (old.certificate_issued_at || new Date().toISOString()) : null;
            delete p.certificate;
          }
        },
        save: async (p, old) => { const d = await must(supabase.from('wal_registrations').update(p).eq('id', old.id).select('id')); if (!d.length) throw new Error('Sem permissão.'); },
        onDone: async () => view.set(await load()),
      });
    };
    const view = listView(el.querySelector('#reg-host'), {
      rows, empty: 'Ainda não há inscrições. Aparecem aqui quando alguém se inscrever num evento WAL.',
      search: (r) => `${r.code} ${r.full_name} ${r.email} ${r.phone} ${title(r.event_id)}`,
      filters: [
        { label: 'Evento', options: events.map((e) => ({ value: e.id, label: e.title })), test: (r, v) => r.event_id === v },
        { label: 'Estado', options: opts(WAL_STATUS), test: (r, v) => r.status === v },
        { label: 'Pagamento', options: opts(PAY_STATUS), test: (r, v) => r.payment_status === v },
      ],
      exportCols: ['code', 'full_name', 'email', 'phone', 'participation_mode', 'status', 'payment_status', 'amount_paid', 'attended', 'created_at'],
      exportName: 'wal-inscritos',
      columns: [
        { label: 'Código', cell: (r) => r.code }, { label: 'Participante', cell: (r) => html`${r.full_name}<br><small>${r.email}</small>` },
        { label: 'Evento', cell: (r) => title(r.event_id) }, { label: 'Modalidade', cell: (r) => (r.participation_mode === 'online' ? 'Online' : 'Presencial') },
        { label: 'Estado', cell: (r) => statusPill(r.status, WAL_STATUS) }, { label: 'Pagamento', cell: (r) => PAY_STATUS[r.payment_status] },
        { label: 'Presença', cell: (r) => (r.attended ? pill('ok', 'Presente') : '—') },
      ],
      actions: [{ key: 'edit', label: 'Gerir', fn: edit }],
    });
    if (pre) { const s = el.querySelector('#bf0'); s.value = pre; s.dispatchEvent(new Event('change')); }
  } catch (e) { mount(el, html`${H1('Inscrições WAL')}${errorBox(friendlyError(e))}`); }
}

// ======================= FORM+ =======================
export async function formplusPage(el) {
  mount(el, html`${H1('FORM+ Management')}${loading()}`);
  try {
    const [cats, teachers] = await Promise.all([
      must(supabase.from('afa_business_categories').select('slug,name').eq('unit', 'formplus').order('sort_order')),
      must(supabase.from('profiles').select('id,full_name').in('user_type', ['teacher', 'admin']).order('full_name')),
    ]);
    const load = () => must(supabase.from('formplus_requests').select('*').order('created_at', { ascending: false }).limit(1000));
    const rows = await load();
    const catName = (r) => (r.category_slug === 'outras-areas' && r.category_other ? `Outras: ${r.category_other}` : cats.find((c) => c.slug === r.category_slug)?.name || '—');
    mount(el, html`${H1('FORM+ Management')}<p class="intro">Pedidos de cursos personalizados. Analise a procura, peça mais informações, defina formador e proposta e envie-a ao cliente (o estado "Proposta enviada" notifica-o por email).</p><div id="demand"></div><div id="fp-host"></div>`);
    const drawDemand = () => {
      const by = new Map();
      rows.forEach((r) => { const k = r.course_wanted.trim().toLowerCase(); by.set(k, { name: r.course_wanted, n: (by.get(k)?.n || 0) + (r.participants || 1), req: (by.get(k)?.req || 0) + 1 }); });
      const top = [...by.values()].sort((a, b) => b.n - a.n).slice(0, 5);
      const byCat = new Map();
      rows.forEach((r) => byCat.set(catName(r), (byCat.get(catName(r)) || 0) + 1));
      mount(el.querySelector('#demand'), rows.length ? html`<section class="card"><h2>Análise da procura</h2><p><b>Cursos mais pedidos</b> (pedidos / participantes estimados):</p><ul class="list">${top.map((t) => html`<li>${t.name} — ${t.req} pedido(s), ${t.n} participante(s)</li>`)}</ul><p><b>Por área:</b> ${[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`).join(' · ')}</p></section>` : '');
    };
    drawDemand();
    const edit = (r) => {
      const dlg = formDialog({
        title: `Pedido ${r.code}`,
        row: r,
        extra: () => html`<div class="card"><p><b>${r.full_name}</b>${r.company_name ? ` · ${r.company_name}` : ''}<br>${r.email} · ${r.phone}</p><p><b>${r.course_wanted}</b> — ${catName(r)}<br>${MODALITY[r.modality]} · ${r.format === 'individual' ? 'Individual' : 'Coletiva'} · ${r.participants} participante(s) · níveis: ${dash(r.current_level)} → ${dash(r.desired_level)}<br>Duração pretendida: ${dash(r.duration)} · Horários: ${dash(r.availability)} · Orçamento do cliente: ${r.budget_estimate != null ? money(r.budget_estimate) : '—'}</p><p style="white-space:pre-wrap">${r.description}</p><p class="actions"><button type="button" class="btn btn-small" data-quick="aguardando_informacoes">Pedir informações</button> <button type="button" class="btn btn-small" data-quick="viabilidade_confirmada">Confirmar viabilidade</button> <button type="button" class="btn btn-small btn-success" data-quick="aprovado">Aprovar</button> <button type="button" class="btn btn-small btn-danger" data-quick="nao_aprovado">Rejeitar</button></p></div>`,
        fields: [
          { name: 'status', label: 'Estado', type: 'select', required: true, options: opts(FPL_STATUS) },
          { name: 'teacher_id', label: 'Professor / formador', type: 'select', options: teachers.map((t) => ({ value: t.id, label: t.full_name || '(sem nome)' })) },
          { name: 'info_request', label: 'Informações a pedir ao cliente (visível ao cliente)', type: 'textarea', maxLength: 1500 },
          { name: 'proposal_price', label: 'Proposta: preço (AOA)', type: 'number', min: 0 },
          { name: 'proposal_duration', label: 'Proposta: duração', type: 'text', maxLength: 80 },
          { name: 'proposal_modality', label: 'Proposta: modalidade', type: 'select', options: opts({ online: 'Online', presencial: 'Presencial', hibrida: 'Híbrida' }) },
          { name: 'proposal_schedule', label: 'Proposta: calendário', type: 'text', maxLength: 400 },
          { name: 'proposal_text', label: 'Proposta comercial (visível ao cliente)', type: 'textarea', maxLength: 3000 },
          { name: 'amount_paid', label: 'Valor já pago (AOA)', type: 'number', min: 0, default: 0, required: true },
          { name: 'admin_notes', label: 'Observações administrativas', type: 'textarea', maxLength: 4000 },
        ],
        onOpen: (d, form) => d.addEventListener('click', (e) => { const b = e.target.closest('[data-quick]'); if (b) { form.querySelector('#f-status').value = b.dataset.quick; (b.dataset.quick === 'aguardando_informacoes' ? form.querySelector('#f-info_request') : form.querySelector('#f-status')).focus(); } }),
        beforeSave: (p) => {
          const need = (msg) => { throw Object.assign(new Error(msg), { userFacing: true }); };
          if (p.status === 'aguardando_informacoes' && !p.info_request) need('Escreva as informações que precisa de pedir ao cliente.');
          if (['proposta_enviada', 'aguardando_pagamento'].includes(p.status) && (p.proposal_price == null || !p.proposal_text)) need('Para enviar a proposta, indique o preço e o texto da proposta.');
        },
        save: async (p, old) => { const d = await must(supabase.from('formplus_requests').update(p).eq('id', old.id).select('id')); if (!d.length) throw new Error('Sem permissão.'); },
        onDone: async () => { view.set(await load().then((x) => { rows.splice(0, rows.length, ...x); drawDemand(); return rows; })); },
      });
      return dlg;
    };
    const view = listView(el.querySelector('#fp-host'), {
      rows, empty: 'Ainda não há pedidos FORM+. Aparecem aqui quando alguém solicitar um curso personalizado.',
      search: (r) => `${r.code} ${r.full_name} ${r.email} ${r.course_wanted} ${r.company_name}`,
      filters: [{ label: 'Estado', options: opts(FPL_STATUS), test: (r, v) => r.status === v }, { label: 'Categoria', options: cats.map((c) => ({ value: c.slug, label: c.name })), test: (r, v) => r.category_slug === v }],
      exportCols: ['code', 'created_at', 'full_name', 'email', 'phone', 'company_name', 'course_wanted', 'category_slug', 'category_other', 'modality', 'format', 'participants', 'status', 'proposal_price', 'amount_paid'],
      exportName: 'formplus-pedidos',
      columns: [
        { label: 'Código', cell: (r) => r.code }, { label: 'Data', cell: (r) => dateTime(r.created_at) },
        { label: 'Solicitante', cell: (r) => html`${r.full_name}<br><small>${r.email}</small>` },
        { label: 'Curso', cell: (r) => html`${r.course_wanted}<br><small>${catName(r)}</small>` },
        { label: 'Participantes', cell: (r) => r.participants }, { label: 'Estado', cell: (r) => statusPill(r.status, FPL_STATUS) },
      ],
      actions: [{ key: 'open', label: 'Analisar', fn: edit }],
    });
  } catch (e) { mount(el, html`${H1('FORM+ Management')}${errorBox(friendlyError(e))}`); }
}

// ======================= ORÇAMENTOS =======================
export async function quotesPage(el, ctx) {
  mount(el, html`${H1('Orçamentos')}${loading()}`);
  try {
    const load = () => must(supabase.from('afa_service_quotes').select('*, request:afa_service_requests!afa_service_quotes_request_id_fkey(id, code, client_name, service_name, email)').order('created_at', { ascending: false }).limit(1000));
    const rows = await load();
    mount(el, html`${H1('Orçamentos')}<p class="intro">Orçamentos de AFA Services. Alterar para "Enviado" notifica o cliente; o cliente pode aprovar na página pública "Acompanhar pedido".</p><div id="q-host"></div>`);
    const view = listView(el.querySelector('#q-host'), {
      rows, empty: 'Ainda não há orçamentos. Crie-os a partir de um pedido em AFA Services Management.',
      search: (r) => `${r.request?.code} ${r.request?.client_name} ${r.request?.service_name}`,
      filters: [{ label: 'Estado', options: opts(QUOTE_STATUS), test: (r, v) => r.status === v }],
      exportCols: ['id', 'amount', 'status', 'valid_until', 'sent_at', 'decided_at'], exportName: 'orcamentos',
      columns: [
        { label: 'Pedido', cell: (r) => r.request?.code }, { label: 'Cliente', cell: (r) => r.request?.client_name }, { label: 'Serviço', cell: (r) => r.request?.service_name },
        { label: 'Valor', cell: (r) => money(r.amount) }, { label: 'Validade', cell: (r) => dateOnly(r.valid_until) },
        { label: 'Estado', cell: (r) => statusPill(r.status, QUOTE_STATUS) }, { label: 'Enviado', cell: (r) => dateTime(r.sent_at) },
      ],
      actions: [{ key: 'edit', label: 'Editar', fn: (r) => quoteDialog({ request: r.request, quote: r, ctx, onDone: async () => view.set(await load()) }) }],
    });
  } catch (e) { mount(el, html`${H1('Orçamentos')}${errorBox(friendlyError(e))}`); }
}

// ======================= CLIENTES, PEDIDOS, RELATÓRIOS =======================
export async function clientsPage(el) {
  mount(el, html`${H1('Clientes')}${loading()}`);
  try {
    const rows = (await must(supabase.rpc('business_clients'))).map((r) => ({ ...r, id: r.client_email }));
    mount(el, html`${H1('Clientes')}<p class="intro">Clientes e participantes das três unidades, agrupados por email.</p><div id="c-host"></div>`);
    listView(el.querySelector('#c-host'), {
      rows, empty: 'Ainda não há clientes. Surgem quando houver pedidos ou inscrições.',
      search: (r) => `${r.client_name} ${r.client_email} ${r.client_phone} ${r.company}`,
      exportCols: ['client_name', 'client_email', 'client_phone', 'company', 'services', 'registrations', 'formplus', 'total_paid', 'last_activity'], exportName: 'clientes-business',
      columns: [
        { label: 'Nome', cell: (r) => r.client_name }, { label: 'Email', cell: (r) => r.client_email }, { label: 'Telefone', cell: (r) => r.client_phone },
        { label: 'Empresa', cell: (r) => dash(r.company) }, { label: 'AFA Services', cell: (r) => r.services }, { label: 'WAL', cell: (r) => r.registrations }, { label: 'FORM+', cell: (r) => r.formplus },
        { label: 'Total pago', cell: (r) => money(r.total_paid) }, { label: 'Última atividade', cell: (r) => dateTime(r.last_activity) },
      ],
    });
  } catch (e) { mount(el, html`${H1('Clientes')}${errorBox(friendlyError(e))}`); }
}

async function allRequests() {
  const [s, f, w] = await Promise.all([
    must(supabase.from('afa_service_requests').select('id,code,client_name,email,service_name,status,created_at,quoted_amount,amount_paid').limit(2000)),
    must(supabase.from('formplus_requests').select('id,code,full_name,email,course_wanted,status,created_at,proposal_price,amount_paid').limit(2000)),
    must(supabase.from('wal_registrations').select('id,code,full_name,email,status,created_at,amount_paid,event:wal_events!wal_registrations_event_id_fkey(title)').limit(2000)),
  ]);
  return [
    ...s.map((r) => ({ id: r.id, unit: 'AFA Services', code: r.code, who: r.client_name, email: r.email, title: r.service_name, status: SVC_STATUS[r.status] || r.status, raw: r.status, paid: r.amount_paid, created_at: r.created_at, href: '#/negocios-servicos' })),
    ...f.map((r) => ({ id: r.id, unit: 'FORM+', code: r.code, who: r.full_name, email: r.email, title: r.course_wanted, status: FPL_STATUS[r.status] || r.status, raw: r.status, paid: r.amount_paid, created_at: r.created_at, href: '#/negocios-formplus' })),
    ...w.map((r) => ({ id: r.id, unit: 'WAL', code: r.code, who: r.full_name, email: r.email, title: r.event?.title || '—', status: WAL_STATUS[r.status] || r.status, raw: r.status, paid: r.amount_paid, created_at: r.created_at, href: '#/negocios-inscricoes' })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function ordersPage(el) {
  mount(el, html`${H1('Pedidos')}${loading()}`);
  try {
    const rows = await allRequests();
    mount(el, html`${H1('Pedidos')}<p class="intro">Todos os pedidos e inscrições das três unidades num só lugar. Use "Abrir" para gerir na unidade respetiva.</p><div id="o-host"></div>`);
    listView(el.querySelector('#o-host'), {
      rows, empty: 'Ainda não há pedidos nem inscrições.',
      search: (r) => `${r.code} ${r.who} ${r.email} ${r.title}`,
      filters: [{ label: 'Unidade', options: ['AFA Services', 'WAL', 'FORM+'].map((v) => ({ value: v, label: v })), test: (r, v) => r.unit === v }, { label: 'Estado', options: [...new Set(rows.map((r) => r.status))].map((v) => ({ value: v, label: v })), test: (r, v) => r.status === v }],
      exportCols: ['unit', 'code', 'who', 'email', 'title', 'status', 'paid', 'created_at'], exportName: 'pedidos-business',
      columns: [{ label: 'Unidade', cell: (r) => r.unit }, { label: 'Código', cell: (r) => r.code }, { label: 'Data', cell: (r) => dateTime(r.created_at) }, { label: 'Cliente', cell: (r) => r.who }, { label: 'Pedido', cell: (r) => r.title }, { label: 'Estado', cell: (r) => r.status }],
      actions: [{ key: 'open', label: 'Abrir', fn: (r) => { location.hash = r.href; } }],
    });
  } catch (e) { mount(el, html`${H1('Pedidos')}${errorBox(friendlyError(e))}`); }
}

export async function reportsPage(el) {
  mount(el, html`${H1('Relatórios')}${loading()}`);
  try {
    const [d, rows] = await Promise.all([must(supabase.rpc('business_dashboard')), allRequests()]);
    const count = (unit) => { const m = new Map(); rows.filter((r) => r.unit === unit).forEach((r) => m.set(r.status, (m.get(r.status) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
    const block = (unit, revenue) => html`<section class="card"><h2>${unit}</h2><p>Total: <b>${rows.filter((r) => r.unit === unit).length}</b> · Receita registada: <b>${money(revenue)}</b></p>${count(unit).length ? html`<ul class="list">${count(unit).map(([k, v]) => html`<li>${k}: ${v}</li>`)}</ul>` : empty('Sem dados ainda.')}</section>`;
    mount(el, html`${H1('Relatórios')}<p class="intro">Resumo por unidade a partir dos dados reais. Receita total registada: <b>${money(d.revenue_total)}</b>.</p>${block('AFA Services', d.revenue_services)}${block('WAL', d.revenue_wal)}${block('FORM+', d.revenue_formplus)}
<section class="card"><h2>Exportar</h2><p class="actions"><button class="btn" data-rep="all">Todos os pedidos (CSV)</button> <button class="btn" data-rep="clients">Clientes (CSV)</button></p></section>`);
    el.onclick = async (ev) => {
      const b = ev.target.closest('[data-rep]');
      if (!b) return;
      b.disabled = true;
      try {
        if (b.dataset.rep === 'all') download(rows, ['unit', 'code', 'who', 'email', 'title', 'status', 'paid', 'created_at'], 'pedidos-business');
        else download(await must(supabase.rpc('business_clients')), ['client_name', 'client_email', 'client_phone', 'company', 'services', 'registrations', 'formplus', 'total_paid', 'last_activity'], 'clientes-business');
      } catch (e) { toast(friendlyError(e), 'error'); }
      b.disabled = false;
    };
  } catch (e) { mount(el, html`${H1('Relatórios')}${errorBox(friendlyError(e))}`); }
}

// ---------- rotas (grupo BUSINESS MANAGEMENT, só administradores) ----------
const G = 'BUSINESS MANAGEMENT';
export const BUSINESS_ROUTES = [
  { path: 'negocios', icon: 'chart', title: 'Dashboard geral', roles: ['admin'], render: dashboardBusiness, group: G },
  { path: 'negocios-servicos', icon: 'rocket', title: 'AFA Services Management', roles: ['admin'], render: servicesPage, group: G },
  { path: 'negocios-wal', icon: 'calendar', title: 'WAL Management', roles: ['admin'], render: walPage, group: G },
  { path: 'negocios-formplus', icon: 'book', title: 'FORM+ Management', roles: ['admin'], render: formplusPage, group: G },
  { path: 'negocios-clientes', icon: 'users', title: 'Clientes', roles: ['admin'], render: clientsPage, group: G },
  { path: 'negocios-pedidos', icon: 'clipboard', title: 'Pedidos', roles: ['admin'], render: ordersPage, group: G },
  { path: 'negocios-orcamentos', icon: 'card', title: 'Orçamentos', roles: ['admin'], render: quotesPage, group: G },
  { path: 'negocios-inscricoes', icon: 'check', title: 'Inscrições', roles: ['admin'], render: registrationsPage, group: G },
  { path: 'negocios-relatorios', icon: 'download', title: 'Relatórios', roles: ['admin'], render: reportsPage, group: G },
];
