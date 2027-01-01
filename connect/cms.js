// AFA Connect: desenha as listas de cartões a partir do conteúdo definido em Gestão do site → AFA Connect.
// Sem conteúdo definido (ou se for inválido), os cartões originais da página ficam como estão.
(function () {
  var C = window.AFACMS;
  if (!C) return;
  C.bind('connect'); // textos, secções, botão final e imagem do topo (atributos data-ac no HTML)
  var MAX = 12;
  var originals = {};
  function node(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function valid(items) {
    if (!Array.isArray(items)) return null;
    return items.filter(function (x) { return x && typeof x.title === 'string' && x.title.trim(); }).slice(0, MAX);
  }
  function card(x, i, kind, goLabel) {
    var href = kind === 'avail' || x.link ? C.safeHref(x.link) : '';
    var c = node(href ? 'a' : 'div', 'acard');
    if (href) c.setAttribute('href', href);
    c.appendChild(node('span', 'num', kind === 'avail' ? String(i + 1).padStart(2, '0') : String.fromCharCode(65 + (i % 26))));
    c.appendChild(node('h2', '', x.title.trim()));
    c.appendChild(node('p', '', typeof x.text === 'string' ? x.text.trim() : ''));
    var foot = node('div', 'foot');
    foot.appendChild(node('span', kind === 'avail' ? 'badge' : 'badge soon', (typeof x.badge === 'string' && x.badge.trim()) || (kind === 'avail' ? 'Disponível' : 'Em preparação')));
    if (href) foot.appendChild(node('span', 'go', goLabel));
    c.appendChild(foot);
    return c;
  }
  function paint(name, items, kind, goLabel) {
    var box = document.querySelector('[data-area-list="' + name + '"]');
    if (!box) return;
    if (!(name in originals)) originals[name] = box.innerHTML;
    var list = valid(items);
    if (!list) { if (box.innerHTML !== originals[name]) box.innerHTML = originals[name]; return; }
    box.replaceChildren.apply(box, list.map(function (x, i) { return card(x, i, kind, goLabel); }));
  }
  function render() {
    var a = C.area('connect') || {};
    var go = typeof a.go_label === 'string' && a.go_label.trim() ? a.go_label.trim() : 'Abrir →';
    paint('available', a.available, 'avail', go);
    paint('upcoming', a.upcoming, 'soon', go);
  }
  render();
  C.onArea('connect', render);
})();
