/* Modo integrado: quando uma área é aberta dentro do software (/app/), esconde o cabeçalho e o
   rodapé do site (o software já tem o seu) e abre links que saem da área num separador novo. */
(function () {
  var embedded = false;
  try { embedded = window.self !== window.top; } catch (e) { embedded = true; }
  if (!embedded && !/[?&]embed=1(&|$)/.test(location.search)) return;
  document.documentElement.classList.add('is-embedded');
  var sc = document.currentScript;
  var scope = new URL((sc && sc.getAttribute('data-scope')) || './', location.href).href;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
    if (u.origin !== location.origin || u.href.indexOf(scope) !== 0) { a.target = '_blank'; a.rel = 'noopener'; }
  }, true);
})();
