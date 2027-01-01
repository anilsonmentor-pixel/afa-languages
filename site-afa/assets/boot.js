/* AFA: aplica já (sem piscar) o que o administrador definiu: cores, textos, imagens e contactos.
   Usa a cópia guardada no browser e é atualizada por cms-theme.js. Script clássico, carregado no <head>. */
(function () {
  var W = window, L = null;
  try { L = W.localStorage; } catch (e) { /* sem armazenamento */ }
  var path = location.pathname;
  var ctx = /\/app(\/|$)/.test(path) ? 'app' : /\/(loja|jogos)(\/|$)/.test(path) ? 'sub' : 'site';
  function get(k) { try { return L && L.getItem(k); } catch (e) { return null; } }
  var sheet = null;
  function setCss(t) {
    t = t || '';
    var m = /^@import url\('(https:\/\/fonts\.googleapis\.com\/[^']+)'\);/.exec(t);
    if (m) {
      t = t.slice(m[0].length);
      if (!document.getElementById('afa-theme-font')) {
        var l = document.createElement('link'); l.id = 'afa-theme-font'; l.rel = 'stylesheet'; l.href = m[1];
        (document.head || document.documentElement).appendChild(l);
      }
    }
    try {
      // Folhas construídas não são bloqueadas por CSP sem 'unsafe-inline' (painel e loja).
      if (!sheet) { sheet = new CSSStyleSheet(); document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]); }
      sheet.replaceSync(t);
      return;
    } catch (e) { /* browser antigo: cai para <style> */ }
    var s = document.getElementById('afa-theme');
    if (!s) { s = document.createElement('style'); s.id = 'afa-theme'; (document.head || document.documentElement).appendChild(s); }
    s.textContent = t;
  }
  var cached = get('afa-theme-' + ctx);
  if (cached) setCss(cached);
  var sc = get('afa-season-' + ctx);
  if (sc) { var se = document.createElement('style'); se.id = 'afa-season-css'; se.textContent = sc; (document.head || document.documentElement).appendChild(se); }
  var norm = function (t) { return String(t).replace(/\s+/g, ' ').trim(); };
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var ORIG = { wa: '244972408872', phone: '244930943387' };
  var spaced = function (d) { return d.length === 12 ? '+' + d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6, 9) + ' ' + d.slice(9) : d; };

  function textWalker() {
    return document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { var p = n.parentNode && n.parentNode.nodeName; return p === 'SCRIPT' || p === 'STYLE' || p === 'NOSCRIPT' || p === 'TEXTAREA' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    });
  }
  function applyRepl(list) {
    if (!list || !list.length || !document.body) return;
    var tx = {}, im = {}, imKeys = [];
    var cur = location.pathname.split('/').pop() || 'index.html';
    list = list.slice().sort(function (x, y) { return (x && x.page ? 1 : 0) - (y && y.page ? 1 : 0); });
    list.forEach(function (r) {
      if (!r || !r.from || typeof r.to !== 'string') return;
      if (r.page && r.page !== cur) return;
      if (r.t === 'img') { im[r.from] = r.to; imKeys.push(r.from); } else tx[norm(r.from)] = r.to;
    });
    var w = textWalker(), n;
    while ((n = w.nextNode())) {
      var k = norm(n.nodeValue);
      if (k && has(tx, k)) { var raw = n.nodeValue, core = raw.trim(), to = tx[k]; n.nodeValue = raw.replace(core, function () { return to; }); }
    }
    if (imKeys.length) {
      document.querySelectorAll('img[src],source[src],[style*="url("]').forEach(function (el) {
        var s = el.getAttribute('src');
        if (s && has(im, s)) { el.setAttribute('src', im[s]); el.removeAttribute('srcset'); }
        var st = el.getAttribute('style');
        if (st && st.indexOf('url(') > -1) imKeys.forEach(function (key) { if (st.indexOf(key) > -1) { st = st.split(key).join(im[key]); el.setAttribute('style', st); } });
      });
    }
  }
  function applyContacts(c) {
    if (!c || !document.body) return;
    var pairs = [];
    [['wa', c.wa], ['phone', c.phone]].forEach(function (p) {
      var d = String(p[1] || '').replace(/\D/g, '');
      if (d && d !== ORIG[p[0]]) { pairs.push([ORIG[p[0]], d]); pairs.push([spaced(ORIG[p[0]]), spaced(d)]); }
    });
    if (!pairs.length) return;
    document.querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute('href'), o = h;
      pairs.forEach(function (p) { o = o.split(p[0]).join(p[1]); });
      if (o !== h) a.setAttribute('href', o);
    });
    var w = textWalker(), n;
    while ((n = w.nextNode())) {
      var v = n.nodeValue, o2 = v;
      pairs.forEach(function (p) { o2 = o2.split(p[0]).join(p[1]); });
      if (o2 !== v) n.nodeValue = o2;
    }
  }
  function parse(s) { try { return JSON.parse(s || '[]'); } catch (e) { return []; } }
  var timer = null;
  function applyAll(repl, contacts) {
    applyRepl(repl);
    applyContacts(contacts);
  }
  // Reaplica quando o conteúdo é desenhado mais tarde por outros scripts (só nos primeiros segundos).
  function watch(getState) {
    if (!W.MutationObserver || !document.body) return;
    var until = Date.now() + 8000;
    new MutationObserver(function () {
      if (Date.now() > until) return;
      clearTimeout(timer);
      timer = setTimeout(function () { var s = getState(); applyAll(s.repl, s.contacts); }, 120);
    }).observe(document.body, { childList: true, subtree: true });
  }
  var state = { repl: parse(get('afa-cms-repl')), contacts: parse(get('afa-cms-contacts') || '{}') };
  function ready() { applyAll(state.repl, state.contacts); watch(function () { return state; }); }
  if (ctx === 'site') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready(); }
  // ---- Áreas (Sala de Jogos, AFA Connect, Saber Digital, D2R) ----
  // O conteúdo de cada área fica em site_settings, chave area_<nome> (JSON), e só tem o que o administrador mudou.
  // Cópia no browser: afa-area-<nome>. Atualizada por cms-theme.js. Sem conteúdo, as páginas ficam como estão.
  var areas = {}, areaCbs = {}, bound = {};
  function readArea(n) {
    var v = null;
    try { v = JSON.parse(get('afa-area-' + n) || 'null'); } catch (e) { v = null; }
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }
  function areaOf(n) { if (!has(areas, n)) areas[n] = readArea(n); return areas[n]; }
  function safeHref(u) {
    u = typeof u === 'string' ? u.trim() : '';
    return /^(https:\/\/\S+|mailto:\S+|tel:\S+|\.{1,2}\/\S*|\/\S*|#\S*|[a-z0-9_-]+\.html\S*)$/i.test(u) ? u : '';
  }
  function cssUrl(u) { return encodeURI(String(u)).replace(/['"()]/g, function (c) { return '%' + c.charCodeAt(0).toString(16); }); }
  // Marcadores no HTML: data-ac (texto), data-ac-show (mostrar/esconder), data-ac-img (imagem de fundo), data-ac-href (ligação).
  function bindArea(n) {
    if (bound[n]) return;
    bound[n] = true;
    function apply() {
      var a = areaOf(n);
      document.querySelectorAll('[data-ac]').forEach(function (el) {
        if (!el.hasAttribute('data-ac-o')) el.setAttribute('data-ac-o', el.textContent);
        var v = a[el.getAttribute('data-ac')], want = typeof v === 'string' && v.trim() ? v.trim() : el.getAttribute('data-ac-o');
        if (el.textContent !== want) el.textContent = want;
      });
      document.querySelectorAll('[data-ac-show]').forEach(function (el) {
        el.style.display = a[el.getAttribute('data-ac-show')] === false ? 'none' : '';
      });
      document.querySelectorAll('[data-ac-img]').forEach(function (el) {
        if (!el.hasAttribute('data-ac-s')) el.setAttribute('data-ac-s', el.getAttribute('style') || '');
        var v = a[el.getAttribute('data-ac-img')], base = el.getAttribute('data-ac-s');
        if (typeof v === 'string' && /^https:\/\/\S+$/.test(v)) {
          el.setAttribute('style', base + (base && !/;\s*$/.test(base) ? ';' : '') + "background-image:linear-gradient(rgba(4,20,107,.55),rgba(4,20,107,.55)),url('" + cssUrl(v) + "');background-size:cover;background-position:center");
        } else if ((el.getAttribute('style') || '') !== base) { if (base) el.setAttribute('style', base); else el.removeAttribute('style'); }
      });
      document.querySelectorAll('[data-ac-href]').forEach(function (el) {
        if (!el.hasAttribute('data-ac-h')) el.setAttribute('data-ac-h', el.getAttribute('href') || '');
        var h = safeHref(a[el.getAttribute('data-ac-href')]) || el.getAttribute('data-ac-h');
        if (el.getAttribute('href') !== h) el.setAttribute('href', h);
      });
    }
    function go() { apply(); (areaCbs[n] = areaCbs[n] || []).push(apply); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  }
  // Camada visual moderna (apenas as páginas públicas do site; não o painel /app nem as áreas com visual próprio).
  if (ctx !== 'app' && !/\/(loja|jogos|connect|d2r|club)(\/|$)/.test(path)) {
    var root = '';
    var addCss = function () { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = root + 'assets/modern.css'; (document.head || document.documentElement).appendChild(l); };
    addCss();
    var sc = document.createElement('script'); sc.src = root + 'assets/modern.js'; sc.defer = true; (document.head || document.documentElement).appendChild(sc);
  }
  W.AFACMS = {
    ctx: ctx,
    setTheme: setCss,
    update: function (repl, contacts) { state.repl = repl || []; state.contacts = contacts || {}; if (ctx === 'site') applyAll(state.repl, state.contacts); },
    area: areaOf,
    safeHref: safeHref,
    bind: bindArea,
    onArea: function (n, fn) { (areaCbs[n] = areaCbs[n] || []).push(fn); },
    setArea: function (n, obj) {
      areas[n] = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
      (areaCbs[n] || []).slice().forEach(function (fn) { try { fn(); } catch (e) { /* ignora */ } });
    }
  };
})();
