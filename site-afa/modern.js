/* AFA — efeitos modernos: progresso de leitura, brilho do cursor, navegação, parallax e a janela "Speaking Room". */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MOCK = '<div class="mock" aria-hidden="true"><div class="mock-rail"><span class="lg"></span><i class="on"></i><i></i><i></i><i></i><i></i></div>'
    + '<div class="mock-main"><div class="mock-head"><div><b>Speaking Room · Business English</b><small>Quinta, 18:00 · Nível B1–B2 · Moderador: Prof. Anilson</small></div><span class="mock-btn">Entrar na sala</span></div>'
    + '<div class="mock-vid"><div class="big"><span class="live">AO VIVO</span><span class="av">AT</span><span class="nm">Prof. Anilson</span></div>'
    + '<div class="sm" style="background:linear-gradient(150deg,#00dcff,#4a00ff)"><span class="av">MJ</span><span class="nm">Maria J.</span></div>'
    + '<div class="sm" style="background:linear-gradient(150deg,#0ea5a4,#075985)"><span class="av">CP</span><span class="nm">Carlos P.</span></div></div>'
    + '<div class="mock-tl"><h4>Linha de participação <span>00:42 / 60:00</span></h4>'
    + '<div class="tl-row">Prof. Anilson<div class="tl-bar"><i style="left:0;width:22%;background:#0a4dff"></i><i style="left:40%;width:14%;background:#0a4dff"></i><i style="left:78%;width:10%;background:#0a4dff"></i></div></div>'
    + '<div class="tl-row">Maria J.<div class="tl-bar"><i style="left:22%;width:18%;background:#00dcff"></i><i style="left:60%;width:16%;background:#00dcff"></i></div></div>'
    + '<div class="tl-row">Carlos P.<div class="tl-bar"><i style="left:54%;width:6%;background:#0ea5a4"></i><i style="left:88%;width:10%;background:#0ea5a4"></i></div></div></div></div>'
    + '<div class="mock-side"><div class="mock-tabs"><span class="on">Resumo</span><span>Palavras</span><span>Pontos</span></div>'
    + '<h5>Resumo da sessão</h5><p>Praticámos negociação e perguntas educadas. Todos falaram pelo menos 3 minutos.</p>'
    + '<h5>Novas palavras</h5><span class="chip">negotiate</span><span class="chip">deadline</span><span class="chip">agreement</span>'
    + '<div class="mock-ins"><b style="font-size:11px">💡 Dica</b><p>Usa “Could you…?” em vez de “Can you…?” para soar mais profissional.</p></div>'
    + '<div class="mock-cta"><b>+10 pontos</b><span style="font-size:11px;color:#cfdcff">por presença. Sobe no ranking!</span></div></div></div>';

  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  ready(function () {
    document.querySelectorAll('[data-club-mock]').forEach(function (el) { el.innerHTML = MOCK; });

    // ligação ao Club no menu de todas as páginas públicas
    var login = document.querySelector('.menu .nav-login');
    if (login && !document.querySelector('.nav-club') && !document.querySelector('.menu a[href="club.html"]')) {
      var base = /\/(loja|jogos|connect|d2r|club)\//.test(location.pathname) ? '../' : '';
      var a = document.createElement('a'); a.className = 'nav-club'; a.href = base + 'club.html'; a.textContent = 'English Club';
      if (/club\.html$/.test(location.pathname)) a.setAttribute('aria-current', 'page');
      login.parentNode.insertBefore(a, login);
    }

    var bar = document.createElement('div'); bar.className = 'm-progress'; document.body.appendChild(bar);
    var nav = document.querySelector('.nav');
    var tiles = [].slice.call(document.querySelectorAll('.mh-tile'));
    var ticking = false;
    function onScroll() {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        var h = document.documentElement.scrollHeight - innerHeight;
        bar.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + '%';
        if (nav) nav.classList.toggle('scrolled', scrollY > 10);
        ticking = false;
      });
    }
    addEventListener('scroll', onScroll, { passive: true }); onScroll();

    if (reduce) return;
    var glow = document.createElement('div'); glow.className = 'm-glow'; document.body.appendChild(glow);
    addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      document.body.classList.add('m-hover'); glow.style.transform = 'translate(' + (e.clientX - 210) + 'px,' + (e.clientY - 210) + 'px)';
      var fr = document.querySelector('.mh-frame');
      if (fr && tiles.length) { var r = fr.getBoundingClientRect(); var dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5;
        tiles.forEach(function (t, i) { var k = (i % 2 ? 1 : -1) * (14 + i * 4); t.style.translate = (dx * k) + 'px ' + (dy * k) + 'px'; }); }
    }, { passive: true });
    document.addEventListener('pointerleave', function () { document.body.classList.remove('m-hover'); });
  });
})();
