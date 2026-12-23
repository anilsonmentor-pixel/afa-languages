// Carrossel de ilustrações do ecrã de login.
(function () {
  var slides = [].slice.call(document.querySelectorAll('.slide'));
  var box = document.querySelector('.art-dots');
  if (!box || slides.length < 2) return;
  var cur = 0, timer = null;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dots = slides.map(function (_, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', 'Imagem ' + (i + 1));
    b.addEventListener('click', function () { show(i); play(); });
    box.appendChild(b);
    return b;
  });
  function show(i) {
    cur = i;
    slides.forEach(function (s, n) { s.classList.toggle('on', n === i); });
    dots.forEach(function (d, n) { d.setAttribute('aria-current', String(n === i)); });
  }
  function play() {
    clearInterval(timer);
    if (!reduce) timer = setInterval(function () { show((cur + 1) % slides.length); }, 4500);
  }
  show(0);
  play();
})();
