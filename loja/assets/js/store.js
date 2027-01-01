import { supabase, html, raw, mount, money, dateTime, STATUS, METHODS, kindLabel, coverColor, waLink, friendlyError, toast, lsGet, lsSet, getSettings, bindReload } from './core.js';
import { COVERS_BASE, DOWNLOAD_FUNCTION, SUPABASE_PUBLISHABLE_KEY } from './config.js';

const view = document.getElementById('view');
let settings = null;
let leaveHook = null;

// Conteúdo editável (Gestão do site → Saber Digital). Sem alterações, tudo fica como estava.
const AREA = () => (window.AFACMS && window.AFACMS.area('loja')) || {};
const T = (k, d) => { const v = AREA()[k]; return typeof v === 'string' && v.trim() ? v.trim() : d; };
const ON = (k) => AREA()[k] !== false;
const cardsOf = (k, def, max) => {
  const v = AREA()[k];
  const list = Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && String(x.title || '').trim()).slice(0, max) : null;
  return list && list.length ? list : def;
};
const txt = (v) => String(v ?? '').trim();

// ---------- carrinho (ids de produtos digitais, 1 unidade cada) ----------
const cartGet = () => lsGet('shop_cart', []);
const cartSet = (ids) => { lsSet('shop_cart', ids); paintCartCount(); };
const inCart = (id) => cartGet().includes(id);
function cartAdd(id) { const c = cartGet(); if (!c.includes(id)) cartSet([...c, id]); }
function cartRemove(id) { cartSet(cartGet().filter((x) => x !== id)); }
function paintCartCount() {
  const n = cartGet().length;
  const el = document.getElementById('cart-count');
  if (el) { el.textContent = n; el.hidden = n === 0; }
}

// ---------- dados ----------
let prodCache = { at: 0, list: [], cats: [] };
async function loadCatalog(force = false) {
  if (!force && Date.now() - prodCache.at < 60000) return prodCache;
  const [p, c] = await Promise.all([
    supabase.from('shop_products')
      .select('id,title,slug,summary,description,price_kz,cover_path,kind,level,pages,featured,category_id,created_at')
      .eq('active', true).order('created_at', { ascending: false }).limit(500),
    supabase.from('shop_categories').select('id,name,slug,sort_order').order('sort_order'),
  ]);
  if (p.error) throw p.error;
  prodCache = { at: Date.now(), list: p.data || [], cats: c.data || [] };
  return prodCache;
}

// ---------- componentes ----------
function cover(p) {
  if (p.cover_path) {
    return html`<div class="cover has-img"><img src="${COVERS_BASE + encodeURI(p.cover_path)}" alt="Capa de ${p.title}" loading="lazy"></div>`;
  }
  return html`<div class="cover gen" style="--c:${coverColor(p.title)}" aria-hidden="true"><span class="cover-kind">${kindLabel(p.kind)}</span><span class="cover-title">${p.title}</span></div>`;
}
const priceTag = (n) => html`<span class="price">${money(n)}</span>`;
function item(p) {
  return html`<a class="item" href="#/produto/${p.slug}">${cover(p)}<h3>${p.title}</h3>${priceTag(p.price_kz)}</a>`;
}
const grid = (list) => html`<div class="grid">${list.map(item)}</div>`;
const empty = (title, text, cta) => html`<div class="empty"><h2>${title}</h2><p>${text}</p>${cta || ''}</div>`;
const loading = () => html`<p class="state" role="status">A carregar…</p>`;
function errorState(e) {
  return html`<div class="empty"><h2>Não foi possível carregar</h2><p>${friendlyError(e)}</p><button class="btn" type="button" data-reload>Tentar de novo</button></div>`;
}

// ---------- páginas ----------
async function pageHome() {
  mount(view, loading());
  const { list, cats } = await loadCatalog();
  const featured = list.filter((p) => p.featured);
  const shown = (featured.length >= 4 ? featured : list).slice(0, 8);
  const heroTitle = settings.hero_title || 'O teu próximo nível começa aqui.';
  const goals = cardsOf('goals', [
    { icon: 'Aa', title: 'Melhorar o inglês', sub: 'Vocabulário e gramática', q: 'inglês' },
    { icon: '▤', title: 'Preparar aulas', sub: 'Fichas e recursos práticos', q: 'worksheet' },
    { icon: '⌁', title: 'Começar do zero', sub: 'Aprende passo a passo', q: 'beginner' },
  ], 6);
  const steps = cardsOf('steps', [
    { title: 'Escolhe', text: 'Adiciona ao carrinho o que precisas. Não é preciso criar conta.' },
    { title: 'Paga', text: 'Faz o pagamento com os dados que vês na tua encomenda e envia o comprovativo.' },
    { title: 'Descarrega', text: 'Assim que confirmarmos o pagamento, o download fica disponível na tua encomenda.' },
  ], 6);
  const heroBg = /^https:\/\/\S+$/.test(txt(AREA().hero_bg)) ? ` style="background-image:linear-gradient(rgba(4,20,107,.6),rgba(4,20,107,.6)),url('${encodeURI(txt(AREA().hero_bg)).replace(/['"()]/g, (c) => '%' + c.charCodeAt(0).toString(16))}');background-size:cover;background-position:center"` : '';
  mount(view, html`
    <section class="hero"${raw(heroBg)}>
      <div class="hero-orbit" aria-hidden="true"><span class="orbit orbit-one"></span><span class="orbit orbit-two"></span><span class="orbit-core">AF</span><span class="orbit-dot"></span></div>
      <div class="eyebrow"><span class="live-dot"></span> ${T('eyebrow_a', 'ACADEMY DIGITAL STORE')} <span class="eyebrow-line"></span> ${T('eyebrow_b', 'APRENDER • EVOLUIR')}</div>
      <h1>${heroTitle}</h1>
      <p class="lead">${settings.hero_text || 'Materiais digitais para transformar curiosidade em competência. Encontra o recurso certo para o teu próximo passo.'}</p>
      <div class="hero-actions"><a class="btn btn-primary" href="#/loja">${T('hero_cta', 'Explorar a loja')} <span aria-hidden="true">↗</span></a><span class="hero-note"><span class="pulse-ring"></span> ${T('hero_note', 'Acesso digital após confirmação')}</span></div>
      ${ON('show_search') ? html`<form class="find" id="find" role="search">
        <label for="q">${T('search_label', 'O que precisas de estudar?')}</label>
        <div class="find-row">
          <input id="q" name="q" type="search" autocomplete="off" placeholder="${T('search_placeholder', 'Ex.: gramática, verbos, worksheets')}" maxlength="80">
          <button class="btn btn-accent" type="submit">${T('search_btn', 'Procurar')}</button>
        </div>
        <span class="find-line" aria-hidden="true"></span>
      </form>` : ''}
      ${cats.length && ON('show_chips') ? html`<ul class="chips" aria-label="Categorias">${cats.map((c) => html`<li><a href="#/loja?cat=${c.slug}">${c.name}</a></li>`)}</ul>` : ''}
    </section>
    ${ON('show_discovery') ? html`<section class="discovery-panel" aria-labelledby="discovery-title">
      <div class="discovery-copy"><span class="eyebrow">${T('discovery_eyebrow', 'RECOMENDAÇÃO INTELIGENTE')}</span><h2 id="discovery-title">${T('discovery_title', 'O que queres conquistar hoje?')}</h2><p>${T('discovery_text', 'Escolhe o teu objetivo e encontra materiais que combinam com ele.')}</p></div>
      <div class="goal-grid">
        ${goals.map((g) => html`<a class="goal-card" href="#/loja?q=${encodeURIComponent(txt(g.q) || txt(g.title))}"><span class="goal-icon">${txt(g.icon)}</span><strong>${txt(g.title)}</strong><small>${txt(g.sub)} <span>↗</span></small></a>`)}
      </div>
    </section>` : ''}
    ${ON('show_featured') ? html`<section class="block">
      <div class="block-head"><h2>${featured.length >= 4 ? T('featured_title', 'Em destaque') : T('all_title', 'Descobre os materiais')}</h2>${list.length > 8 ? html`<a href="#/loja">${T('see_all', 'Ver tudo')}</a>` : ''}</div>
      ${shown.length ? grid(shown) : empty('A loja está a ser preparada', 'Os primeiros e-books e materiais aparecem aqui muito em breve.')}
    </section>` : ''}
    ${ON('show_steps') ? html`<section class="block steps">
      <h2>${T('how_title', 'Como comprar')}</h2>
      <ol>
        ${steps.map((st) => html`<li><strong>${txt(st.title)}</strong><span>${txt(st.text)}</span></li>`)}
      </ol>
    </section>` : ''}`);
  document.getElementById('find')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const q = new FormData(ev.target).get('q').toString().trim();
    location.hash = q ? `#/loja?q=${encodeURIComponent(q)}` : '#/loja';
  });
}

async function pageCatalog(params) {
  mount(view, loading());
  const { list, cats } = await loadCatalog();
  const catSlug = params.get('cat') || '';
  const q = (params.get('q') || '').trim();
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const cat = cats.find((c) => c.slug === catSlug);
  const filtered = list.filter((p) => {
    if (cat && p.category_id !== cat.id) return false;
    if (q) {
      const hay = norm(`${p.title} ${p.summary} ${p.description} ${p.level} ${kindLabel(p.kind)}`);
      return norm(q).split(/\s+/).every((w) => hay.includes(w));
    }
    return true;
  });
  const link = (slug, name) => html`<li><a href="#/loja${slug ? `?cat=${slug}` : ''}" ${(slug === catSlug) ? raw('aria-current="true"') : ''}>${name}</a></li>`;
  mount(view, html`
    <section class="block">
      <h1 class="page-title">${cat ? cat.name : 'Loja'}</h1>
      <form class="filter" id="filter" role="search">
        <label class="sr" for="q">Pesquisar</label>
        <input id="q" name="q" type="search" value="${q}" placeholder="Pesquisar por título ou tema" maxlength="80">
        ${cat ? html`<input type="hidden" name="cat" value="${cat.slug}">` : ''}
        <button class="btn" type="submit">Pesquisar</button>
      </form>
      <ul class="chips">${link('', 'Tudo')}${cats.map((c) => link(c.slug, c.name))}</ul>
      <p class="count" role="status">${filtered.length} ${filtered.length === 1 ? 'produto' : 'produtos'}${q ? html` para “${q}”` : ''}</p>
      ${filtered.length ? grid(filtered) : empty('Nada encontrado', q ? 'Tente outra palavra ou veja todas as categorias.' : 'Ainda não há produtos nesta categoria.', html`<a class="btn" href="#/loja">Ver toda a loja</a>`)}
    </section>`);
  document.getElementById('filter').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const qq = fd.get('q').toString().trim();
    const cc = fd.get('cat');
    const sp = new URLSearchParams();
    if (cc) sp.set('cat', cc);
    if (qq) sp.set('q', qq);
    const s = sp.toString();
    location.hash = `#/loja${s ? `?${s}` : ''}`;
  });
}

async function pageProduct(slug) {
  mount(view, loading());
  const { list, cats } = await loadCatalog();
  const p = list.find((x) => x.slug === slug);
  if (!p) return mount(view, empty('Produto não encontrado', 'Pode já não estar disponível.', html`<a class="btn" href="#/loja">Ver a loja</a>`));
  document.title = `${p.title} · ${settings.store_name}`;
  const cat = cats.find((c) => c.id === p.category_id);
  const related = list.filter((x) => x.id !== p.id && x.category_id === p.category_id).slice(0, 4);
  const facts = [['Formato', kindLabel(p.kind)], p.level && ['Nível', p.level], p.pages && ['Páginas', p.pages]].filter(Boolean);
  mount(view, html`
    <article class="product">
      <div class="product-cover">${cover(p)}</div>
      <div class="product-info">
        ${cat ? html`<a class="crumb" href="#/loja?cat=${cat.slug}">${cat.name}</a>` : ''}
        <h1>${p.title}</h1>
        ${p.summary ? html`<p class="lead">${p.summary}</p>` : ''}
        <p class="big-price">${priceTag(p.price_kz)}</p>
        <div class="actions">
          ${inCart(p.id)
            ? html`<a class="btn btn-primary" href="#/carrinho">Ver carrinho</a><span class="note">Já está no carrinho.</span>`
            : html`<button class="btn btn-primary" type="button" id="buy">Comprar agora</button><button class="btn" type="button" id="add">Adicionar ao carrinho</button>`}
        </div>
        <p class="note">Ficheiro digital. O download fica disponível na tua encomenda assim que o pagamento for confirmado.</p>
        <dl class="facts">${facts.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
        ${p.description ? html`<div class="prose">${p.description}</div>` : ''}
      </div>
    </article>
    ${related.length ? html`<section class="block"><div class="block-head"><h2>Mais desta categoria</h2></div>${grid(related)}</section>` : ''}`);
  document.getElementById('add')?.addEventListener('click', () => { cartAdd(p.id); toast('Adicionado ao carrinho.'); pageProduct(slug); });
  document.getElementById('buy')?.addEventListener('click', () => { cartAdd(p.id); location.hash = '#/finalizar'; });
}

async function cartProducts() {
  const { list } = await loadCatalog();
  const ids = cartGet();
  const found = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean);
  if (found.length !== ids.length) cartSet(found.map((p) => p.id)); // remove produtos que já não existem
  return found;
}

async function pageCart() {
  mount(view, loading());
  const items = await cartProducts();
  if (!items.length) return mount(view, empty('O carrinho está vazio', 'Escolha um e-book ou material para começar.', html`<a class="btn btn-primary" href="#/loja">Ver a loja</a>`));
  const total = items.reduce((s, p) => s + Number(p.price_kz), 0);
  mount(view, html`
    <section class="block narrow">
      <h1 class="page-title">Carrinho</h1>
      <ul class="lines">${items.map((p) => html`<li><a class="mini" href="#/produto/${p.slug}">${cover(p)}</a><div class="grow"><a href="#/produto/${p.slug}"><strong>${p.title}</strong></a><span class="muted">${kindLabel(p.kind)}</span></div>${priceTag(p.price_kz)}<button class="btn btn-small btn-line" type="button" data-rm="${p.id}">Remover</button></li>`)}</ul>
      <p class="total"><span>Total</span><strong>${money(total)}</strong></p>
      <div class="actions"><a class="btn btn-primary" href="#/finalizar">Finalizar compra</a><a class="btn" href="#/loja">Continuar a comprar</a></div>
    </section>`);
  view.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { cartRemove(b.dataset.rm); pageCart(); }));
}

async function pageCheckout() {
  mount(view, loading());
  const items = await cartProducts();
  if (!items.length) return mount(view, empty('O carrinho está vazio', 'Escolha um produto antes de finalizar.', html`<a class="btn btn-primary" href="#/loja">Ver a loja</a>`));
  const total = items.reduce((s, p) => s + Number(p.price_kz), 0);
  const free = total === 0;
  mount(view, html`
    <section class="block narrow">
      <h1 class="page-title">Finalizar compra</h1>
      <form id="checkout" class="form" novalidate>
        <div class="field"><label for="name">Nome completo</label><input id="name" name="name" autocomplete="name" maxlength="120" required><span class="field-error" id="e-name" role="alert"></span></div>
        <div class="field"><label for="phone">Telefone (WhatsApp)</label><input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="30" placeholder="+244 …" required><span class="field-error" id="e-phone" role="alert"></span></div>
        <div class="field"><label for="email">Email <span class="muted">(opcional)</span></label><input id="email" name="email" type="email" autocomplete="email" maxlength="160"><span class="field-error" id="e-email" role="alert"></span></div>
        ${free ? html`<input type="hidden" name="method" value="outro">` : html`
        <fieldset class="field"><legend>Como vais pagar?</legend>
          ${Object.entries(METHODS).map(([k, v], i) => html`<label class="radio"><input type="radio" name="method" value="${k}" ${i === 0 ? raw('checked') : ''}> ${v}</label>`)}
        </fieldset>`}
        <div class="field"><label for="note">Nota <span class="muted">(opcional)</span></label><input id="note" name="note" maxlength="500"></div>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="summary"><h2>Resumo</h2><ul>${items.map((p) => html`<li><span>${p.title}</span>${priceTag(p.price_kz)}</li>`)}</ul><p class="total"><span>Total</span><strong>${money(total)}</strong></p></div>
        <p class="form-error" id="form-error" role="alert"></p>
        <button class="btn btn-primary btn-block" type="submit">${free ? 'Obter download' : 'Confirmar encomenda'}</button>
        <p class="note">${free ? 'Este produto é gratuito: o download fica disponível logo a seguir.' : 'Depois de confirmar, vês os dados de pagamento. O download abre quando o pagamento for confirmado.'}</p>
      </form>
    </section>`);
  const form = document.getElementById('checkout');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    form.querySelectorAll('.field-error').forEach((s) => (s.textContent = ''));
    document.getElementById('form-error').textContent = '';
    const fd = new FormData(form);
    const name = fd.get('name').toString().trim();
    const phone = fd.get('phone').toString().trim();
    const email = fd.get('email').toString().trim();
    const bad = (f, m) => { document.getElementById(`e-${f}`).textContent = m; document.getElementById(f).focus(); };
    if (name.length < 2) return bad('name', 'Indique o seu nome.');
    if (phone.replace(/\D/g, '').length < 7) return bad('phone', 'Indique um telefone válido.');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad('email', 'Indique um email válido ou deixe em branco.');
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const { data, error } = await supabase.rpc('shop_create_order', {
        p_name: name, p_email: email || null, p_phone: phone, p_method: fd.get('method'),
        p_note: fd.get('note').toString().trim() || null, p_items: items.map((p) => p.id), p_hp: fd.get('website').toString(),
      });
      if (error) throw error;
      const mine = lsGet('shop_orders', []);
      lsSet('shop_orders', [{ code: data.code, token: data.token, total: data.total, at: new Date().toISOString() }, ...mine].slice(0, 30));
      cartSet([]);
      location.hash = `#/encomenda/${data.code}?t=${data.token}`;
    } catch (e) {
      document.getElementById('form-error').textContent = friendlyError(e);
      btn.disabled = false;
    }
  });
}

async function fetchOrder(code, token) {
  const { data, error } = await supabase.rpc('shop_get_order', { p_code: code, p_token: token });
  if (error) throw error;
  return data;
}

async function pageOrder(code, params) {
  const token = params.get('t') || '';
  mount(view, loading());
  const draw = async (silent) => {
    const o = await fetchOrder(code, token);
    if (!o) return mount(view, empty('Encomenda não encontrada', 'Confirme se abriu o link completo da encomenda. Se perdeu o link, fale connosco com o código da encomenda e enviamos de novo.', html`<a class="btn" href="#/compras">As minhas compras</a>`));
    const wa = (txt) => waLink(settings.whatsapp, txt);
    const proofWa = wa(`Olá! Paguei a encomenda ${o.code} (${money(o.total_kz)}). Segue o comprovativo.`);
    const helpWa = wa(`Olá! Preciso de ajuda com a encomenda ${o.code}.`);
    const lines = html`<ul class="lines compact">${o.items.map((i) => html`<li><div class="grow"><strong>${i.title}</strong></div>${priceTag(i.price_kz)}${o.status === 'pago' ? html`<button class="btn btn-small btn-primary" type="button" data-dl="${i.product_id}">Descarregar</button>` : ''}</li>`)}</ul>`;
    const heads = {
      pendente: ['Falta o pagamento', 'Faz o pagamento com os dados abaixo e envia-nos o comprovativo.'],
      comprovativo_enviado: ['A confirmar o pagamento', 'Recebemos o teu aviso. Assim que confirmarmos, o download aparece aqui.'],
      pago: ['Pagamento confirmado', 'Já podes descarregar os teus ficheiros.'],
      cancelado: ['Encomenda cancelada', 'Esta encomenda foi cancelada. Faz uma nova compra na loja.'],
    }[o.status];
    mount(view, html`
      <section class="block narrow">
        <p class="crumb">Encomenda ${o.code}</p>
        <h1 class="page-title">${heads[0]}</h1>
        <p class="lead">${heads[1]}</p>
        <p class="status status-${o.status}">${STATUS[o.status]}</p>
        ${lines}
        <p class="total"><span>Total</span><strong>${money(o.total_kz)}</strong></p>
        ${o.status === 'pendente' || o.status === 'comprovativo_enviado' ? html`
          <div class="pay">
            <h2>Dados de pagamento</h2>
            <p class="pre">${settings.pay_instructions}</p>
            <p>Forma escolhida: <strong>${METHODS[o.payment_method]}</strong>. Usa o código <strong>${o.code}</strong> como referência.</p>
            <div class="actions">
              ${proofWa ? html`<a class="btn btn-accent" href="${proofWa}" target="_blank" rel="noopener">Enviar comprovativo por WhatsApp</a>` : ''}
              ${o.status === 'pendente' ? html`<button class="btn btn-primary" type="button" id="paid">Já paguei</button>` : ''}
            </div>
          </div>` : ''}
        <p class="note">Guarda este link: é a tua chave para voltar a descarregar. Criada em ${dateTime(o.created_at)}.</p>
        <div class="actions"><button class="btn btn-small" type="button" id="copy">Copiar link da encomenda</button>${helpWa ? html`<a class="btn btn-small btn-line" href="${helpWa}" target="_blank" rel="noopener">Falar connosco</a>` : ''}<button class="btn btn-small btn-line" type="button" id="refresh">Atualizar estado</button></div>
      </section>`);
    document.getElementById('copy')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(location.href); toast('Link copiado.'); } catch { toast('Não foi possível copiar. Copie o endereço do browser.', 'err'); }
    });
    document.getElementById('refresh')?.addEventListener('click', () => draw(false));
    document.getElementById('paid')?.addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      const { data, error } = await supabase.rpc('shop_submit_proof', { p_code: o.code, p_token: token, p_note: null });
      if (error) { toast(friendlyError(error), 'err'); ev.target.disabled = false; return; }
      toast(data ? 'Avisámos a loja. Vamos confirmar o teu pagamento.' : 'O estado desta encomenda já mudou.');
      draw(false);
    });
    view.querySelectorAll('[data-dl]').forEach((b) => b.addEventListener('click', () => download(o.code, token, b.dataset.dl, b)));
    return o;
  };
  try {
    const o = await draw(false);
    if (o && (o.status === 'pendente' || o.status === 'comprovativo_enviado')) {
      const timer = setInterval(async () => {
        try { const n = await fetchOrder(code, token); if (n && n.status !== o.status) { clearInterval(timer); draw(true); } } catch { /* ignora falhas pontuais */ }
      }, 30000);
      leaveHook = () => clearInterval(timer);
    }
  } catch (e) { mount(view, errorState(e)); bindReload(view); }
}

async function download(code, token, productId, btn) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'A preparar…';
  try {
    const res = await fetch(DOWNLOAD_FUNCTION, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ code, token, product_id: productId }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.url) throw new Error(body.error || 'Não foi possível preparar o download.');
    const a = document.createElement('a');
    a.href = body.url;
    a.download = body.file_name || '';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (e) {
    toast(friendlyError(e), 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

function pageMyOrders() {
  const mine = lsGet('shop_orders', []);
  mount(view, html`
    <section class="block narrow">
      <h1 class="page-title">As minhas compras</h1>
      ${mine.length
        ? html`<ul class="lines">${mine.map((o) => html`<li><div class="grow"><a href="#/encomenda/${o.code}?t=${o.token}"><strong>${o.code}</strong></a><span class="muted">${dateTime(o.at)}</span></div>${priceTag(o.total)}<a class="btn btn-small" href="#/encomenda/${o.code}?t=${o.token}">Abrir</a></li>`)}</ul><p class="note">Estas encomendas ficam guardadas só neste dispositivo. Se mudares de telemóvel ou limpares o browser, fala connosco com o código da encomenda.</p>`
        : empty('Ainda não há compras neste dispositivo', 'Quando comprares, a encomenda aparece aqui. Se compraste noutro dispositivo, abre o link da encomenda que guardaste.', html`<a class="btn btn-primary" href="#/loja">Ver a loja</a>`)}
      ${settings.whatsapp ? html`<p><a class="btn btn-line" href="${waLink(settings.whatsapp, 'Olá! Perdi o link da minha encomenda. O código é: ')}" target="_blank" rel="noopener">Perdi o link, quero ajuda</a></p>` : ''}
    </section>`);
}

// ---------- router ----------
function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query) };
}

async function route() {
  if (leaveHook) { leaveHook(); leaveHook = null; }
  const { parts, params } = parse();
  const [a, b] = parts;
  document.title = settings.store_name;
  document.getElementById('nav')?.classList.remove('open');
  document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'false');
  try {
    if (!a) await pageHome();
    else if (a === 'loja') { document.title = `Loja · ${settings.store_name}`; await pageCatalog(params); }
    else if (a === 'produto' && b) await pageProduct(b);
    else if (a === 'carrinho') { document.title = `Carrinho · ${settings.store_name}`; await pageCart(); }
    else if (a === 'finalizar') { document.title = `Finalizar · ${settings.store_name}`; await pageCheckout(); }
    else if (a === 'encomenda' && b) { document.title = `Encomenda ${b} · ${settings.store_name}`; await pageOrder(b.toUpperCase(), params); }
    else if (a === 'compras') { document.title = `As minhas compras · ${settings.store_name}`; pageMyOrders(); }
    else mount(view, empty('Página não encontrada', 'O endereço não existe.', html`<a class="btn btn-primary" href="#/">Voltar ao início</a>`));
  } catch (e) {
    mount(view, errorState(e));
    bindReload(view);
  }
  paintCartCount();
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
}

function paintChrome() {
  document.querySelectorAll('[data-store-name]').forEach((el) => { el.textContent = settings.store_name; });
  const tag = document.getElementById('foot-tag');
  if (tag) tag.textContent = settings.tagline || '';
  const wa = document.getElementById('foot-wa');
  if (wa) {
    const href = waLink(settings.whatsapp, 'Olá! Tenho uma pergunta sobre a loja.');
    wa.hidden = !href;
    if (href) wa.href = href;
  }
  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
}

// Microinterações visuais: revelação ao fazer scroll e inclinação subtil dos cartões.
function initVisualInteractions() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.getElementById('view');
  if (!root) return;
  root.querySelectorAll('.block, .item, .product-info, .summary, .empty, .steps li').forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--reveal-delay', `${Math.min(i % 8, 7) * 45}ms`);
  });
  if (reduced || !('IntersectionObserver' in window)) {
    root.querySelectorAll('.reveal').forEach((el) => el.classList.add('revealed'));
  } else {
    root.classList.add('reveal-ready');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -28px 0px' });
    root.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  }
}
const viewObserver = new MutationObserver(() => initVisualInteractions());
viewObserver.observe(view, { childList: true, subtree: true });

async function start() {
  document.getElementById('menu-btn')?.addEventListener('click', (ev) => {
    const open = document.getElementById('nav').classList.toggle('open');
    ev.currentTarget.setAttribute('aria-expanded', String(open));
  });
  try { settings = await getSettings(); } catch { settings = { store_name: 'Saber Digital', tagline: '', hero_title: '', hero_text: '', whatsapp: '', pay_instructions: '' }; }
  paintChrome();
  paintCartCount();
  if (window.AFACMS) {
    window.AFACMS.bind('loja');
    window.AFACMS.onArea('loja', () => { if (!parse().parts[0]) pageHome(); });
  }
  window.addEventListener('hashchange', route);
  route();
}
start();
