import { supabase, html, raw, mount, money, dateTime, STATUS, METHODS, KINDS, slugify, digits, waLink, friendlyError, toast, getSettings, coverColor, bindReload } from './core.js';
import { COVERS_BASE } from './config.js';

const app = document.getElementById('app');
const dlg = document.getElementById('dlg');
const STORE_BASE = new URL('../', location.href).href; // endereço da loja (pasta acima de /admin/)
let tab = 'resumo';
let cache = { orders: [], products: [], cats: [], settings: {}, downloads: 0 };

// ---------- utilitários ----------
const one = (x) => (Array.isArray(x) ? x[0] : x) || null;
const fileOf = (p) => one(p.shop_product_files);
function thumb(p) {
  if (p.cover_path) return html`<div class="cover has-img"><img src="${COVERS_BASE + encodeURI(p.cover_path)}" alt=""></div>`;
  return html`<div class="cover gen" style="--c:${coverColor(p.title)}"></div>`;
}
function openDialog(frag) {
  mount(dlg, frag);
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('[data-close]')?.addEventListener('click', () => dlg.close());
}
dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); }); // clique fora fecha

function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // evita fórmulas ao abrir no Excel
  return `"${s.replace(/"/g, '""')}"`;
}
function downloadCsv(name, rows) {
  const blob = new Blob(['﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- entrada ----------
function showLogin(msg = '') {
  mount(app, html`
    <main class="login">
      <h1>Gestão da loja</h1>
      <form id="login" class="form" novalidate>
        <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required></div>
        <div class="field"><label for="password">Palavra-passe</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
        <p class="form-error" id="login-error" role="alert">${msg}</p>
        <button class="btn btn-primary btn-block" type="submit">Entrar</button>
        <p class="note">Use a mesma conta de administrador da plataforma da academia.</p>
      </form>
      <p><a href="../">← Voltar à loja</a></p>
    </main>`);
  const form = document.getElementById('login');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = document.getElementById('login-error');
    err.textContent = '';
    const fd = new FormData(form);
    const email = fd.get('email').toString().trim();
    const password = fd.get('password').toString();
    if (!email || !password) { err.textContent = 'Indique o email e a palavra-passe.'; return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { err.textContent = friendlyError(error); btn.disabled = false; return; }
    await enter(data.user);
  });
  form.querySelector('input')?.focus();
}

async function enter(user) {
  const { data: prof, error } = await supabase.from('profiles').select('id,full_name,user_type').eq('id', user.id).maybeSingle();
  if (error || !prof || prof.user_type !== 'admin') {
    await supabase.auth.signOut();
    return showLogin('Esta conta não tem permissão de administrador.');
  }
  await loadAll();
  shell(prof);
}

async function loadAll() {
  const [o, p, c, s, d] = await Promise.all([
    supabase.from('shop_orders').select('*, shop_order_items(id,product_id,title,price_kz)').order('created_at', { ascending: false }).limit(2000),
    supabase.from('shop_products').select('*, shop_product_files(file_name,file_path,file_size)').order('created_at', { ascending: false }),
    supabase.from('shop_categories').select('*').order('sort_order'),
    getSettings(true),
    supabase.from('shop_downloads').select('id', { count: 'exact', head: true }),
  ]);
  const fail = o.error || p.error || c.error;
  if (fail) throw fail;
  cache = { orders: o.data || [], products: p.data || [], cats: c.data || [], settings: s, downloads: d.count || 0 };
}

const TABS = [['resumo', 'Resumo'], ['encomendas', 'Encomendas'], ['produtos', 'Produtos'], ['categorias', 'Categorias'], ['clientes', 'Clientes'], ['definicoes', 'Definições']];

function shell(prof) {
  const toConfirm = cache.orders.filter((o) => o.status === 'comprovativo_enviado').length;
  mount(app, html`
    <header class="top-in" style="padding-block:14px">
      <a class="brand" href="../"><span class="brand-mark" aria-hidden="true"></span><span>${cache.settings.store_name || 'Loja'}</span></a>
      <span class="muted">Gestão</span>
      <span class="grow" style="flex:1"></span>
      <span class="muted small">${prof.full_name || ''}</span>
      <a class="btn btn-small btn-line" href="../" target="_blank" rel="noopener">Ver loja</a>
      <button class="btn btn-small" type="button" id="logout">Sair</button>
    </header>
    <ul class="tabs" role="tablist">${TABS.map(([k, n]) => html`<li><button type="button" data-tab="${k}" ${k === tab ? raw('aria-current="true"') : ''}>${n}${k === 'encomendas' && toConfirm ? html`<span class="badge">${toConfirm}</span>` : ''}</button></li>`)}</ul>
    <main id="panel" tabindex="-1" style="padding-top:0"></main>`);
  document.getElementById('logout').addEventListener('click', async () => { await supabase.auth.signOut(); location.reload(); });
  app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; shell(prof); }));
  document.getElementById('panel').dataset.prof = JSON.stringify(prof);
  ({ resumo: tabSummary, encomendas: tabOrders, produtos: tabProducts, categorias: tabCategories, clientes: tabCustomers, definicoes: tabSettings }[tab])(document.getElementById('panel'));
}
const reload = async () => { await loadAll(); shell(JSON.parse(document.getElementById('panel').dataset.prof)); };

// ---------- resumo ----------
function tabSummary(el) {
  const paid = cache.orders.filter((o) => o.status === 'pago');
  const revenue = paid.reduce((s, o) => s + Number(o.total_kz), 0);
  const toConfirm = cache.orders.filter((o) => o.status === 'comprovativo_enviado');
  const pending = cache.orders.filter((o) => o.status === 'pendente');
  const active = cache.products.filter((p) => p.active);
  const noFile = active.filter((p) => !fileOf(p));
  mount(el, html`
    <div class="stats">
      <div class="stat ${toConfirm.length ? 'alert' : ''}"><span>Pagamentos a confirmar</span><strong>${toConfirm.length}</strong></div>
      <div class="stat"><span>À espera de pagamento</span><strong>${pending.length}</strong></div>
      <div class="stat"><span>Total vendido</span><strong>${money(revenue)}</strong></div>
      <div class="stat"><span>Encomendas pagas</span><strong>${paid.length}</strong></div>
      <div class="stat"><span>Produtos ativos</span><strong>${active.length}</strong></div>
      <div class="stat"><span>Downloads feitos</span><strong>${cache.downloads}</strong></div>
    </div>
    ${noFile.length ? html`<p class="form-error">Atenção: ${noFile.length === 1 ? '1 produto ativo não tem ficheiro' : `${noFile.length} produtos ativos não têm ficheiro`} (${noFile.map((p) => p.title).join(', ')}). Os clientes não conseguem descarregar.</p>` : ''}
    <h2 style="margin-bottom:12px">Últimas encomendas</h2>
    ${ordersTable(cache.orders.slice(0, 8))}`);
  bindOrderRows(el);
}

// ---------- encomendas ----------
function ordersTable(list) {
  if (!list.length) return html`<div class="empty"><h2>Ainda não há encomendas</h2><p>Quando um cliente comprar, a encomenda aparece aqui.</p></div>`;
  return html`<div class="table-wrap"><table><thead><tr><th>Código</th><th>Data</th><th>Cliente</th><th>Telefone</th><th class="num">Total</th><th>Estado</th></tr></thead><tbody>${list.map((o) => html`<tr data-open="${o.id}"><td><strong>${o.code}</strong></td><td>${dateTime(o.created_at)}</td><td>${o.customer_name}</td><td>${o.customer_phone}</td><td class="num">${money(o.total_kz)}</td><td><span class="pill ${o.status}">${STATUS[o.status]}</span></td></tr>`)}</tbody></table></div>`;
}
function bindOrderRows(el) {
  el.querySelectorAll('[data-open]').forEach((r) => r.addEventListener('click', () => orderDialog(r.dataset.open)));
}

function tabOrders(el) {
  let status = 'todas';
  let q = '';
  const draw = () => {
    const n = q.toLowerCase();
    const list = cache.orders.filter((o) => (status === 'todas' || o.status === status) && (!n || `${o.code} ${o.customer_name} ${o.customer_phone} ${o.customer_email || ''}`.toLowerCase().includes(n)));
    mount(el, html`
      <div class="toolbar">
        <label class="sr" for="f-status">Estado</label>
        <select id="f-status"><option value="todas">Todos os estados</option>${Object.entries(STATUS).map(([k, v]) => html`<option value="${k}" ${k === status ? raw('selected') : ''}>${v}</option>`)}</select>
        <label class="sr" for="f-q">Pesquisar</label>
        <input id="f-q" type="search" placeholder="Código, nome ou telefone" value="${q}">
        <span class="spacer"></span>
        <button class="btn btn-small" type="button" id="exp">Exportar CSV</button>
      </div>
      <p class="count" role="status">${list.length} ${list.length === 1 ? 'encomenda' : 'encomendas'}</p>
      ${ordersTable(list)}`);
    el.querySelector('#f-status').addEventListener('change', (e) => { status = e.target.value; draw(); });
    const input = el.querySelector('#f-q');
    input.addEventListener('input', (e) => { q = e.target.value; const pos = e.target.selectionStart; draw(); const i2 = el.querySelector('#f-q'); i2.focus(); i2.setSelectionRange(pos, pos); });
    el.querySelector('#exp').addEventListener('click', () => downloadCsv(`encomendas-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Código', 'Data', 'Cliente', 'Telefone', 'Email', 'Pagamento', 'Estado', 'Total Kz', 'Produtos', 'Pago em'],
      ...list.map((o) => [o.code, dateTime(o.created_at), o.customer_name, o.customer_phone, o.customer_email, METHODS[o.payment_method], STATUS[o.status], o.total_kz, o.shop_order_items.map((i) => i.title).join(' | '), dateTime(o.paid_at)]),
    ]));
    bindOrderRows(el);
  };
  draw();
}

async function orderDialog(id) {
  const o = cache.orders.find((x) => x.id === id);
  if (!o) return;
  const { count } = await supabase.from('shop_downloads').select('id', { count: 'exact', head: true }).eq('order_id', id);
  const link = `${STORE_BASE}#/encomenda/${o.code}?t=${o.access_token}`;
  const msgPaid = `Olá ${o.customer_name.split(' ')[0]}! Confirmámos o pagamento da encomenda ${o.code}. Descarrega aqui os teus ficheiros: ${link}`;
  const msgLink = `Olá ${o.customer_name.split(' ')[0]}! Aqui está o link da tua encomenda ${o.code}: ${link}`;
  const wa = waLink(o.customer_phone, o.status === 'pago' ? msgPaid : msgLink);
  openDialog(html`
    <div class="dlg">
      <div class="dlg-head"><div><h2 id="dlg-title">Encomenda ${o.code}</h2><span class="pill ${o.status}">${STATUS[o.status]}</span></div><button class="btn btn-small btn-line" type="button" data-close>Fechar</button></div>
      <dl class="kv">
        <dt>Cliente</dt><dd>${o.customer_name}</dd>
        <dt>Telefone</dt><dd>${o.customer_phone}</dd>
        <dt>Email</dt><dd>${o.customer_email || 'não indicado'}</dd>
        <dt>Pagamento</dt><dd>${METHODS[o.payment_method]}</dd>
        <dt>Criada em</dt><dd>${dateTime(o.created_at)}</dd>
        ${o.paid_at ? html`<dt>Paga em</dt><dd>${dateTime(o.paid_at)}</dd>` : ''}
        <dt>Downloads</dt><dd>${count || 0}</dd>
        ${o.customer_note ? html`<dt>Nota do cliente</dt><dd>${o.customer_note}</dd>` : ''}
      </dl>
      <ul class="lines compact">${o.shop_order_items.map((i) => html`<li><div class="grow"><strong>${i.title}</strong></div><span class="price">${money(i.price_kz)}</span></li>`)}</ul>
      <p class="total"><span>Total</span><strong>${money(o.total_kz)}</strong></p>
      <div class="field"><label for="admin-note">Nota interna <span class="help">(só tu vês)</span></label><textarea id="admin-note" maxlength="1000">${o.admin_note || ''}</textarea></div>
      <div class="actions">
        ${o.status !== 'pago' ? html`<button class="btn btn-primary" type="button" data-set="pago">Confirmar pagamento</button>` : ''}
        ${o.status !== 'pendente' && o.status !== 'pago' ? html`<button class="btn" type="button" data-set="pendente">Voltar a “à espera”</button>` : ''}
        ${o.status !== 'cancelado' ? html`<button class="btn btn-line" type="button" data-set="cancelado">Cancelar encomenda</button>` : html`<button class="btn" type="button" data-set="pendente">Reabrir</button>`}
        <button class="btn btn-small" type="button" data-set="__note">Guardar nota</button>
      </div>
      <div class="actions">
        ${wa ? html`<a class="btn btn-accent btn-small" href="${wa}" target="_blank" rel="noopener">${o.status === 'pago' ? 'Enviar downloads por WhatsApp' : 'Enviar link por WhatsApp'}</a>` : ''}
        <button class="btn btn-small btn-line" type="button" id="copy-link">Copiar link da encomenda</button>
      </div>
      <p class="form-error" id="dlg-error" role="alert"></p>
    </div>`);
  dlg.querySelector('#copy-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link); toast('Link copiado.'); } catch { toast('Não foi possível copiar.', 'err'); }
  });
  dlg.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', async () => {
    const patch = { admin_note: dlg.querySelector('#admin-note').value.trim() || null };
    if (b.dataset.set !== '__note') {
      if (b.dataset.set === 'cancelado' && !confirm('Cancelar esta encomenda? O cliente deixa de poder descarregar.')) return;
      patch.status = b.dataset.set;
      if (b.dataset.set === 'pago') patch.paid_at = new Date().toISOString();
      if (b.dataset.set === 'cancelado') patch.paid_at = null;
    }
    b.disabled = true;
    const { error } = await supabase.from('shop_orders').update(patch).eq('id', id);
    if (error) { dlg.querySelector('#dlg-error').textContent = friendlyError(error); b.disabled = false; return; }
    toast(patch.status === 'pago' ? 'Pagamento confirmado. O cliente já pode descarregar.' : 'Guardado.');
    dlg.close();
    await reload();
  }));
}

// ---------- produtos ----------
function tabProducts(el) {
  let show = 'ativos';
  const draw = () => {
    const list = cache.products.filter((p) => (show === 'todos' ? true : show === 'ativos' ? p.active : !p.active));
    const catName = (id) => cache.cats.find((c) => c.id === id)?.name || 'Sem categoria';
    mount(el, html`
      <div class="toolbar">
        <button class="btn btn-primary" type="button" id="new">Novo produto</button>
        <label class="sr" for="f-show">Mostrar</label>
        <select id="f-show">${[['ativos', 'Ativos'], ['arquivados', 'Arquivados'], ['todos', 'Todos']].map(([k, v]) => html`<option value="${k}" ${k === show ? raw('selected') : ''}>${v}</option>`)}</select>
      </div>
      ${list.length ? html`<div class="table-wrap"><table><thead><tr><th></th><th>Produto</th><th>Categoria</th><th class="num">Preço</th><th>Ficheiro</th><th>Estado</th></tr></thead><tbody>${list.map((p) => {
        const f = fileOf(p);
        return html`<tr data-open="${p.id}"><td class="thumb">${thumb(p)}</td><td><strong>${p.title}</strong>${p.featured ? html` <span class="pill on">Destaque</span>` : ''}</td><td>${catName(p.category_id)}</td><td class="num">${money(p.price_kz)}</td><td>${f ? f.file_name : html`<span class="form-error">Sem ficheiro</span>`}</td><td><span class="pill ${p.active ? 'on' : 'off'}">${p.active ? 'Ativo' : 'Arquivado'}</span></td></tr>`;
      })}</tbody></table></div>` : html`<div class="empty"><h2>${show === 'arquivados' ? 'Nenhum produto arquivado' : 'Ainda não há produtos'}</h2><p>Crie o primeiro com o botão “Novo produto”: título, preço, capa e o ficheiro que o cliente vai descarregar.</p></div>`}`);
    el.querySelector('#new').addEventListener('click', () => productDialog(null));
    el.querySelector('#f-show').addEventListener('change', (e) => { show = e.target.value; draw(); });
    el.querySelectorAll('[data-open]').forEach((r) => r.addEventListener('click', () => productDialog(r.dataset.open)));
  };
  draw();
}

function productDialog(id) {
  const p = id ? cache.products.find((x) => x.id === id) : null;
  const f = p ? fileOf(p) : null;
  openDialog(html`
    <form class="dlg" id="pform" novalidate>
      <div class="dlg-head"><h2 id="dlg-title">${p ? 'Editar produto' : 'Novo produto'}</h2><button class="btn btn-small btn-line" type="button" data-close>Fechar</button></div>
      <div class="field"><label for="p-title">Título</label><input id="p-title" name="title" maxlength="160" value="${p?.title || ''}" required></div>
      <div class="grid2">
        <div class="field"><label for="p-cat">Categoria</label><select id="p-cat" name="category_id"><option value="">Sem categoria</option>${cache.cats.map((c) => html`<option value="${c.id}" ${p?.category_id === c.id ? raw('selected') : ''}>${c.name}</option>`)}</select></div>
        <div class="field"><label for="p-kind">Tipo</label><select id="p-kind" name="kind">${Object.entries(KINDS).map(([k, v]) => html`<option value="${k}" ${(p?.kind || 'ebook') === k ? raw('selected') : ''}>${v}</option>`)}</select></div>
        <div class="field"><label for="p-price">Preço em Kz <span class="help">(0 = grátis)</span></label><input id="p-price" name="price_kz" type="number" min="0" step="1" inputmode="numeric" value="${p ? Number(p.price_kz) : ''}" required></div>
        <div class="field"><label for="p-level">Nível <span class="help">(opcional)</span></label><input id="p-level" name="level" maxlength="40" value="${p?.level || ''}" placeholder="Ex.: A1, Básico"></div>
        <div class="field"><label for="p-pages">Páginas <span class="help">(opcional)</span></label><input id="p-pages" name="pages" type="number" min="1" step="1" value="${p?.pages || ''}"></div>
      </div>
      <div class="field"><label for="p-sum">Resumo <span class="help">(uma ou duas frases, até 300 letras)</span></label><input id="p-sum" name="summary" maxlength="300" value="${p?.summary || ''}"></div>
      <div class="field"><label for="p-desc">Descrição</label><textarea id="p-desc" name="description" maxlength="5000">${p?.description || ''}</textarea></div>
      <div class="field"><label for="p-cover">Capa <span class="help">(JPG, PNG ou WebP, até 5 MB. Sem capa, a loja cria uma automaticamente.)</span></label>
        ${p?.cover_path ? html`<div style="width:90px">${thumb(p)}</div>` : ''}<input id="p-cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp"></div>
      <div class="field"><label for="p-file">Ficheiro para download <span class="help">(até 50 MB. É o que o cliente recebe depois de pagar.)</span></label>
        ${f ? html`<span class="file-now">Ficheiro atual: ${f.file_name}. Escolha outro só se quiser substituir.</span>` : html`<span class="help">Ainda sem ficheiro: o cliente não consegue descarregar.</span>`}<input id="p-file" name="file" type="file"></div>
      <label class="check"><input type="checkbox" name="featured" ${p?.featured ? raw('checked') : ''}> Mostrar em destaque no início</label>
      <label class="check"><input type="checkbox" name="active" ${!p || p.active ? raw('checked') : ''}> Ativo na loja <span class="help">(desmarque para arquivar, os dados ficam guardados)</span></label>
      <p class="form-error" id="dlg-error" role="alert"></p>
      <div class="actions"><button class="btn btn-primary" type="submit">Guardar</button><button class="btn btn-line" type="button" data-close>Cancelar</button></div>
    </form>`);
  const form = dlg.querySelector('#pform');
  form.addEventListener('input', () => { dlg.querySelector('#dlg-error').textContent = ''; });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = dlg.querySelector('#dlg-error');
    err.textContent = '';
    const fd = new FormData(form);
    const title = fd.get('title').toString().trim();
    const priceRaw = fd.get('price_kz').toString().trim();
    const price = Number(priceRaw);
    const coverFile = fd.get('cover');
    const dataFile = fd.get('file');
    if (!title) return (err.textContent = 'Indique o título.');
    if (priceRaw === '' || !Number.isFinite(price) || price < 0) return (err.textContent = 'Indique um preço válido (0 para grátis).');
    if (coverFile?.size > 5 * 1024 * 1024) return (err.textContent = 'A capa tem mais de 5 MB.');
    if (coverFile?.size && !/^image\/(jpeg|png|webp)$/.test(coverFile.type)) return (err.textContent = 'A capa tem de ser JPG, PNG ou WebP.');
    if (dataFile?.size > 50 * 1024 * 1024) return (err.textContent = 'O ficheiro tem mais de 50 MB.');
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'A guardar…';
    try {
      const row = {
        title, price_kz: price, category_id: fd.get('category_id') || null, kind: fd.get('kind'),
        level: fd.get('level').toString().trim() || null, pages: fd.get('pages') ? Number(fd.get('pages')) : null,
        summary: fd.get('summary').toString().trim() || null, description: fd.get('description').toString().trim() || null,
        featured: fd.get('featured') === 'on', active: fd.get('active') === 'on',
      };
      if (coverFile?.size) {
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[coverFile.type];
        const path = `${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from('shop-covers').upload(path, coverFile, { contentType: coverFile.type, cacheControl: '31536000' });
        if (up.error) throw new Error(`Capa: ${friendlyError(up.error)}`);
        row.cover_path = path;
      }
      let pid = p?.id;
      if (p) {
        const { error } = await supabase.from('shop_products').update(row).eq('id', p.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('shop_products').insert({ ...row, slug: `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}` }).select('id').single();
        if (error) throw error;
        pid = data.id;
      }
      if (dataFile?.size) {
        const safe = dataFile.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);
        const path = `${pid}/${Date.now()}-${safe}`;
        const up = await supabase.storage.from('shop-files').upload(path, dataFile, { contentType: dataFile.type || 'application/octet-stream' });
        if (up.error) {
          dlg.close();
          await reload();
          return toast(`Produto guardado, mas o ficheiro falhou: ${friendlyError(up.error)}`, 'err');
        }
        const { error } = await supabase.from('shop_product_files').upsert({ product_id: pid, file_path: path, file_name: dataFile.name, file_size: dataFile.size, updated_at: new Date().toISOString() }, { onConflict: 'product_id' });
        if (error) throw error;
      }
      toast('Produto guardado.');
      dlg.close();
      await reload();
    } catch (e) {
      err.textContent = friendlyError(e);
      btn.disabled = false;
      btn.textContent = 'Guardar';
    }
  });
}

// ---------- categorias ----------
function tabCategories(el) {
  mount(el, html`
    <p class="note">As categorias organizam a loja. Para esconder uma categoria, arquive os produtos dela.</p>
    <div class="table-wrap"><table><thead><tr><th>Nome</th><th>Ordem</th><th></th></tr></thead><tbody>
      ${cache.cats.map((c) => html`<tr data-cat="${c.id}"><td><input aria-label="Nome" value="${c.name}" maxlength="80"></td><td style="width:110px"><input aria-label="Ordem" type="number" value="${c.sort_order}" step="1"></td><td class="num"><button class="btn btn-small" type="button" data-save>Guardar</button></td></tr>`)}
      <tr data-cat="new"><td><input aria-label="Nome da nova categoria" placeholder="Nova categoria" maxlength="80"></td><td style="width:110px"><input aria-label="Ordem" type="number" value="${(cache.cats.at(-1)?.sort_order || 0) + 1}" step="1"></td><td class="num"><button class="btn btn-small btn-primary" type="button" data-save>Adicionar</button></td></tr>
    </tbody></table></div>`);
  el.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', async () => {
    const tr = b.closest('tr');
    const [nameI, orderI] = tr.querySelectorAll('input');
    const name = nameI.value.trim();
    if (!name) return toast('Indique o nome da categoria.', 'err');
    b.disabled = true;
    const order = Number(orderI.value) || 0;
    const res = tr.dataset.cat === 'new'
      ? await supabase.from('shop_categories').insert({ name, slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 5)}`, sort_order: order })
      : await supabase.from('shop_categories').update({ name, sort_order: order }).eq('id', tr.dataset.cat);
    if (res.error) { toast(friendlyError(res.error), 'err'); b.disabled = false; return; }
    toast('Guardado.');
    await reload();
  }));
}

// ---------- clientes ----------
function customers() {
  const map = new Map();
  for (const o of cache.orders) {
    const key = digits(o.customer_phone).slice(-9) || o.customer_phone;
    const c = map.get(key) || { name: o.customer_name, phone: o.customer_phone, email: o.customer_email, orders: 0, paidOrders: 0, spent: 0, last: o.created_at };
    c.orders += 1;
    if (o.status === 'pago') { c.paidOrders += 1; c.spent += Number(o.total_kz); }
    if (!c.email && o.customer_email) c.email = o.customer_email;
    if (new Date(o.created_at) > new Date(c.last)) { c.last = o.created_at; c.name = o.customer_name; }
    map.set(key, c);
  }
  return [...map.values()].sort((a, b) => b.spent - a.spent || new Date(b.last) - new Date(a.last));
}
function tabCustomers(el) {
  const list = customers();
  mount(el, html`
    <div class="toolbar"><span class="count" style="margin:0" role="status">${list.length} ${list.length === 1 ? 'cliente' : 'clientes'}</span><span class="spacer"></span><button class="btn btn-small" type="button" id="exp">Exportar CSV</button></div>
    ${list.length ? html`<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Telefone</th><th>Email</th><th class="num">Encomendas</th><th class="num">Total pago</th><th>Última compra</th><th></th></tr></thead><tbody>${list.map((c) => html`<tr><td><strong>${c.name}</strong></td><td>${c.phone}</td><td>${c.email || ''}</td><td class="num">${c.orders}</td><td class="num">${money(c.spent)}</td><td>${dateTime(c.last)}</td><td>${waLink(c.phone, '') ? html`<a class="btn btn-small btn-line" href="${waLink(c.phone, `Olá ${c.name.split(' ')[0]}! `)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</td></tr>`)}</tbody></table></div>` : html`<div class="empty"><h2>Ainda não há clientes</h2><p>Os clientes aparecem aqui automaticamente quando fazem a primeira encomenda.</p></div>`}`);
  el.querySelector('#exp').addEventListener('click', () => downloadCsv(`clientes-${new Date().toISOString().slice(0, 10)}.csv`, [
    ['Nome', 'Telefone', 'Email', 'Encomendas', 'Encomendas pagas', 'Total pago Kz', 'Última compra'],
    ...list.map((c) => [c.name, c.phone, c.email, c.orders, c.paidOrders, c.spent, dateTime(c.last)]),
  ]));
}

// ---------- definições ----------
function tabSettings(el) {
  const s = cache.settings;
  mount(el, html`
    <form class="form" id="sform" novalidate style="max-width:680px">
      <div class="field"><label for="s-name">Nome da loja</label><input id="s-name" name="store_name" maxlength="60" value="${s.store_name}" required></div>
      <div class="field"><label for="s-tag">Frase curta (rodapé)</label><input id="s-tag" name="tagline" maxlength="120" value="${s.tagline}"></div>
      <div class="field"><label for="s-ht">Título do início</label><input id="s-ht" name="hero_title" maxlength="120" value="${s.hero_title}"></div>
      <div class="field"><label for="s-hx">Texto do início</label><textarea id="s-hx" name="hero_text" maxlength="400" style="min-height:80px">${s.hero_text}</textarea></div>
      <div class="field"><label for="s-wa">WhatsApp da loja <span class="help">(com indicativo, só números. Ex.: 244923456789)</span></label><input id="s-wa" name="whatsapp" inputmode="numeric" maxlength="20" value="${s.whatsapp}"></div>
      <div class="field"><label for="s-pay">Dados de pagamento <span class="help">(o cliente vê isto na encomenda: IBAN, titular, número Multicaixa Express…)</span></label><textarea id="s-pay" name="pay_instructions" maxlength="1500">${s.pay_instructions}</textarea></div>
      <p class="form-error" id="s-error" role="alert"></p>
      <div><button class="btn btn-primary" type="submit">Guardar definições</button></div>
    </form>`);
  el.querySelector('#sform').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const name = fd.get('store_name').toString().trim();
    if (!name) return (el.querySelector('#s-error').textContent = 'Indique o nome da loja.');
    const rows = ['store_name', 'tagline', 'hero_title', 'hero_text', 'whatsapp', 'pay_instructions'].map((key) => ({
      key, value: key === 'whatsapp' ? digits(fd.get(key)) : fd.get(key).toString().trim(), updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from('shop_settings').upsert(rows, { onConflict: 'key' });
    if (error) return (el.querySelector('#s-error').textContent = friendlyError(error));
    toast('Definições guardadas.');
    await reload();
  });
}

// ---------- arranque ----------
(async function boot() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return showLogin();
    await enter(session.user);
  } catch (e) {
    mount(app, html`<div class="empty" style="margin-top:32px"><h2>Não foi possível carregar</h2><p>${friendlyError(e)}</p><button class="btn" type="button" data-reload>Tentar de novo</button></div>`);
    bindReload(app);
  }
})();
