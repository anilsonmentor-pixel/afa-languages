/* Porta de entrada das áreas internas (Jogos, Loja, Dreams2Reality, AFA Connect).
   Só abre com sessão válida da Academia; sem sessão, envia para o login. A sessão é a mesma do /app/
   (mesmo projeto Supabase, mesmo armazenamento do browser) e é confirmada no servidor de autenticação.
   A chave abaixo é a publishable (pública), igual à de plataforma/config.js. */
(function () {
  var SB = 'https://mnskaezqmergkvzemkdg.supabase.co';
  var KEY = 'sb_publishable_SwGLDTloUjN0NauHBWjM-Q_AAyEZu1L';
  var STORE = 'sb-mnskaezqmergkvzemkdg-auth-token';
  var sc = document.currentScript;
  var root = document.documentElement;
  root.classList.add('gate-pending');
  var st = document.createElement('style');
  st.textContent = 'html.gate-pending body{visibility:hidden!important}';
  document.head.appendChild(st);

  function deny() {
    var u = new URL((sc && sc.getAttribute('data-login')) || '../login.html', location.href);
    u.searchParams.set('area', '1');
    var m = /\/(club)(\/|$)/.exec(location.pathname); if (m) u.searchParams.set('next', 'club/');
    try { window.top.location.replace(u.href); } catch (e) { location.replace(u.href); }
  }
  function allow() { root.classList.remove('gate-pending'); }

  // Dreams2Reality: o link de confirmação de email/recuperação tem de chegar à aplicação (tem contas próprias).
  if (sc && sc.hasAttribute('data-allow-callback') && /[?&#](code|access_token|error|type)=|auth\/callback/.test(location.search + location.hash)) return allow();

  var token = null;
  try {
    var s = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (s && s.access_token && (!s.expires_at || s.expires_at * 1000 > Date.now())) token = s.access_token;
  } catch (e) {}
  if (!token) return deny();

  fetch(SB + '/auth/v1/user', { headers: { apikey: KEY, Authorization: 'Bearer ' + token } })
    .then(function (r) { return r.ok ? allow() : deny(); })
    .catch(deny);
})();
