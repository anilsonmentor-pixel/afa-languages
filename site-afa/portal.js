// Página de login do site, ligada ao mesmo projeto Supabase da plataforma (pasta app/).
// A sessão fica guardada no browser e é partilhada com a plataforma, porque ambos
// estão no mesmo domínio. Apenas a chave pública (publishable) é usada.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../app/config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

// Destino depois de entrar: por omissão o painel; o Club (e outras áreas do site) pedem ?next=club/
const DEST = (() => {
  try {
    const n = new URLSearchParams(location.search).get('next') || '';
    if (/^(club|jogos|loja|connect|d2r)\/[\w./#?=&-]*$/.test(n)) return new URL(n, location.href).href;
  } catch (e) { /* usa o painel */ }
  return new URL('app/', location.href).href;
})();
const APP_URL = DEST;
const $ = (s) => document.querySelector(s);
const form = $('#portal-form');
const card = $('#portal-card');
const errEl = $('#pf-error');
const okEl = $('#pf-ok');
const submit = $('#pf-submit');
const submitLabel = $('#pf-submit-label');
const pass = $('#pf-pass');
let mode = 'login';

const TEXT = {
  login: { title: 'Iniciar sessão', sub: 'Usa o email e a palavra-passe da tua conta.', btn: 'Entrar' },
  signup: { title: 'Criar conta de aluno', sub: 'Depois de criares a conta, confirma o email que vais receber.', btn: 'Criar conta' },
  reset: { title: 'Recuperar acesso', sub: 'Enviamos-te um email com uma ligação para definires uma nova palavra-passe.', btn: 'Enviar email' },
};

function friendly(e) {
  const m = (e && e.message) || '';
  if (/Invalid login credentials/i.test(m)) return 'Email ou palavra-passe incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Confirma o teu email antes de iniciar sessão.';
  if (/User already registered/i.test(m)) return 'Já existe uma conta com este email.';
  if (/Password should be at least/i.test(m)) return 'A palavra-passe é demasiado curta.';
  if (/rate limit|too many/i.test(m)) return 'Demasiadas tentativas. Aguarda um pouco e tenta novamente.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem ligação ao servidor. Verifica a internet e tenta novamente.';
  return 'Não foi possível concluir a operação. Tenta novamente.';
}

function shake() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  card.classList.remove('shake');
  void card.offsetWidth;
  card.classList.add('shake');
}

function setMode(next) {
  mode = next;
  const t = TEXT[mode];
  $('#form-title').textContent = t.title;
  $('#form-sub').textContent = t.sub;
  submitLabel.textContent = t.btn;
  errEl.textContent = '';
  okEl.textContent = '';
  $('#google-box').hidden = mode === 'reset';
  $('#google-label').textContent = mode === 'signup' ? 'Criar conta com Google' : 'Continuar com Google';
  form.querySelectorAll('[data-only]').forEach((el) => (el.hidden = el.dataset.only !== mode));
  form.querySelectorAll('[data-hide]').forEach((el) => (el.hidden = el.dataset.hide === mode));
  pass.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  document.querySelectorAll('.portal-tabs [role="tab"]').forEach((b) => {
    const on = b.dataset.mode === mode;
    b.setAttribute('aria-selected', String(on));
  });
  card.dataset.mode = mode;
  form.classList.remove('swap');
  void form.offsetWidth;
  form.classList.add('swap');
}

document.querySelectorAll('[data-mode]').forEach((el) =>
  el.addEventListener('click', (ev) => {
    ev.preventDefault();
    setMode(el.dataset.mode);
    (mode === 'signup' ? $('#pf-name') : $('#pf-email')).focus();
  })
);

$('#pf-eye').addEventListener('click', (ev) => {
  const show = pass.type === 'password';
  pass.type = show ? 'text' : 'password';
  ev.currentTarget.textContent = show ? 'Ocultar' : 'Ver';
  ev.currentTarget.setAttribute('aria-pressed', String(show));
  ev.currentTarget.setAttribute('aria-label', show ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe');
});

// Indicador simples de força da palavra-passe (apenas no registo).
pass.addEventListener('input', () => {
  const v = pass.value;
  let s = 0;
  if (v.length >= 8) s++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) s++;
  if (/\d/.test(v)) s++;
  if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) s++;
  const bar = $('#pf-meter-bar');
  bar.style.width = `${(s / 4) * 100}%`;
  bar.dataset.level = String(s);
});

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  errEl.textContent = '';
  okEl.textContent = '';
  const email = $('#pf-email').value.trim();
  const password = pass.value;
  const fullName = $('#pf-name').value.trim();
  const phone = $('#pf-phone').value.trim();
  if (mode === 'signup' && fullName.length < 2) { errEl.textContent = 'Indica o teu nome completo.'; $('#pf-name').focus(); return shake(); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { errEl.textContent = 'Indica um email válido.'; $('#pf-email').focus(); return shake(); }
  if (mode !== 'reset' && !password) { errEl.textContent = 'Indica a palavra-passe.'; pass.focus(); return shake(); }
  if (mode === 'signup' && phone && phone.replace(/\D/g, '').length < 7) { errEl.textContent = 'O telefone parece incompleto.'; $('#pf-phone').focus(); return shake(); }
  if (mode === 'signup' && password.length < 8) { errEl.textContent = 'A palavra-passe deve ter pelo menos 8 caracteres.'; pass.focus(); return shake(); }

  submit.disabled = true;
  submit.classList.add('loading');
  try {
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      okEl.textContent = 'Sessão iniciada. A abrir a plataforma…';
      card.classList.add('success');
      setTimeout(() => location.assign(APP_URL), 650);
      return;
    }
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: phone ? { full_name: fullName, phone } : { full_name: fullName }, emailRedirectTo: APP_URL },
      });
      if (error) throw error;
      if (data.session) {
        location.assign(APP_URL);
        return;
      }
      setMode('login');
      okEl.textContent = 'Conta criada. Abre o email que te enviámos para confirmar o registo.';
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: APP_URL });
    if (error) throw error;
    setMode('login');
    okEl.textContent = 'Se o email existir, enviámos as instruções para recuperar o acesso.';
  } catch (e) {
    errEl.textContent = friendly(e);
    shake();
  } finally {
    submit.disabled = false;
    submit.classList.remove('loading');
  }
});

// ---------- Entrar com Google ----------
// O Google volta sempre a esta página (com ?next= quando é preciso); é aqui que o código vira sessão.
const gBtn = $('#google-btn');
const gErr = $('#google-error');
const flag = {
  set() { try { sessionStorage.setItem('afa-oauth', '1'); } catch (e) { /* sem armazenamento */ } },
  clear() { try { sessionStorage.removeItem('afa-oauth'); } catch (e) { /* sem armazenamento */ } },
};

gBtn.addEventListener('click', async () => {
  gErr.textContent = '';
  // O Google recusa o login dentro do navegador do Facebook, Instagram e semelhantes.
  if (/FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(navigator.userAgent)) {
    gErr.textContent = 'O Google não permite entrar a partir deste navegador. Abre o site no Chrome ou no Safari.';
    return shake();
  }
  gBtn.disabled = true;
  const back = new URL('login.html', location.href);
  const next = new URLSearchParams(location.search).get('next');
  if (next) back.searchParams.set('next', next);
  flag.set();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: back.href, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data?.url) {
    gBtn.disabled = false;
    gErr.textContent = friendly(error);
    return shake();
  }
  // Dentro de uma moldura (software em /app/), o Google só abre na janela principal.
  try { window.top.location.assign(data.url); } catch (e) { location.assign(data.url); }
});
// Se a pessoa voltar atrás no browser, o botão fica novamente disponível.
addEventListener('pageshow', () => { gBtn.disabled = false; });

async function finishGoogle() {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  const failed = q.get('error_description') || q.get('error');
  if (!code && !failed) return false;
  flag.clear();
  const clean = new URL(location.href);
  ['code', 'error', 'error_code', 'error_description'].forEach((k) => clean.searchParams.delete(k));
  history.replaceState(null, '', clean.pathname + clean.search);
  if (failed) {
    gErr.textContent = 'Não foi possível entrar com o Google. Tenta novamente.';
    return false;
  }
  okEl.textContent = 'A concluir a entrada…';
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    okEl.textContent = '';
    gErr.textContent = 'A entrada não ficou concluída. Tenta novamente neste mesmo navegador.';
    return false;
  }
  card.classList.add('success');
  location.replace(APP_URL);
  return true;
}

// Sessão já ativa: mostra atalho para a plataforma.
async function showSessionIfAny() {
  const { data } = await supabase.auth.getSession();
  const s = data?.session;
  if (!s) return;
  const name = s.user?.user_metadata?.full_name || '';
  $('#session-name').textContent = name ? `Olá, ${name.split(/\s+/)[0]}` : 'Bem-vindo de volta';
  $('#session-email').textContent = s.user?.email || '';
  $('#portal-session').hidden = false;
  form.hidden = true;
  $('#google-box').hidden = true;
  document.querySelector('.portal-tabs').hidden = true;
}
$('#logout-btn').addEventListener('click', async () => {
  await supabase.auth.signOut();
  location.reload();
});

const params = new URLSearchParams(location.search);
if (params.get('saiu')) okEl.textContent = 'Sessão terminada com segurança.';
if (params.get('area')) okEl.textContent = 'As áreas da Academia são reservadas a alunos. Entra com a tua conta para as abrir.';
// #criar?nome=…&email=…&telefone=… (vindo da ficha de inscrição ou do convite por WhatsApp)
const [hashMode, hashQuery] = location.hash.slice(1).split('?');
if (hashMode === 'criar') {
  setMode('signup');
  const pre = new URLSearchParams(hashQuery || '');
  if (pre.get('nome')) $('#pf-name').value = pre.get('nome').slice(0, 120);
  if (pre.get('email')) $('#pf-email').value = pre.get('email').slice(0, 160);
  if (pre.get('telefone')) $('#pf-phone').value = pre.get('telefone').slice(0, 30);
  if (pre.get('nome')) (pre.get('email') ? pass : $('#pf-email')).focus();
} else if (hashMode === 'recuperar') setMode('reset');
finishGoogle().then((done) => { if (!done) showSessionIfAny(); });
