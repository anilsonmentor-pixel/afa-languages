// Dreams2Reality: aplica o logótipo e o ícone definidos em Gestão do site → D2R.
// Os textos e imagens restantes são trocados pelo script comum (assets/boot.js).
// Sem conteúdo definido, nada muda.
(function () {
  var C = window.AFACMS;
  if (!C) return;
  var https = function (u) { return typeof u === 'string' && /^https:\/\//.test(u) ? u : ''; };
  function apply() {
    var a = C.area('d2r') || {};
    var logo = https(a.logo), icon = https(a.favicon);
    document.querySelectorAll('img').forEach(function (img) {
      var cur = img.getAttribute('src') || '';
      if (!img.hasAttribute('data-afa-orig')) { if (!/logo-d2r\.png$/.test(cur)) return; img.setAttribute('data-afa-orig', cur); }
      var want = logo || img.getAttribute('data-afa-orig');
      if (cur !== want) { img.setAttribute('src', want); img.removeAttribute('srcset'); }
    });
    document.querySelectorAll('link[rel~="icon"]').forEach(function (l) {
      if (!l.hasAttribute('data-afa-orig')) l.setAttribute('data-afa-orig', l.getAttribute('href') || '');
      var want = icon || l.getAttribute('data-afa-orig');
      if (l.getAttribute('href') !== want) l.setAttribute('href', want);
    });
  }
  // Troca de textos pedida em Gestão do site → D2R (texto atual → novo texto). Só mexe em texto visível.
  var norm = function (t) { return String(t).replace(/\s+/g, ' ').trim(); };
  function texts() {
    var a = C.area('d2r') || {}, map = {}, any = false;
    (Array.isArray(a.texts) ? a.texts : []).forEach(function (r) {
      if (r && typeof r.from === 'string' && typeof r.to === 'string' && norm(r.from) && r.to.trim()) { map[norm(r.from)] = r.to.trim(); any = true; }
    });
    if (!any || !document.body) return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { var p = n.parentNode && n.parentNode.nodeName; return p === 'SCRIPT' || p === 'STYLE' || p === 'NOSCRIPT' || p === 'TEXTAREA' || p === 'INPUT' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    }), n;
    while ((n = w.nextNode())) {
      var k = norm(n.nodeValue);
      if (k && Object.prototype.hasOwnProperty.call(map, k)) { var raw = n.nodeValue, core = raw.trim(); n.nodeValue = raw.replace(core, function () { return map[k]; }); }
    }
  }
  var applyAllD2R = function () { apply(); texts(); };
  apply();
  texts();
  C.onArea('d2r', applyAllD2R);
  // A aplicação desenha o conteúdo mais tarde e ao mudar de página: reaplica sem sobrecarregar.
  var t = null;
  if (window.MutationObserver) new MutationObserver(function () { clearTimeout(t); t = setTimeout(applyAllD2R, 200); }).observe(document.body, { childList: true, subtree: true });
})();
