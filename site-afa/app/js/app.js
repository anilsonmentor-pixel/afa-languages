import { supabase } from './supabase.js';
import { html, mount } from './html.js';
import { friendlyError, label } from './format.js';
import { isValidEmail } from './validate.js';
import { toast, errorBox, icon } from './ui.js';
import { initFx, toggleTheme, currentTheme, shake, greeting } from './fx.js';
import { routesFor } from './pages.js';
import { APP_NAME, LOGIN_URL, SITE_URL } from '../config.js';
import { runLeave } from './lifecycle.js';
import { startInbox, stopInbox } from './inbox.js';

const root = () => document.getElementById('app');
let session = null;
let profile = null;
let welcomed = false;

// ---------- ecrãs de autenticação ----------
function authShell(inner) {
  return html`<main class="auth"><div class="auth-bg" aria-hidden="true"><span></span><span></span><span></span></div><div class="auth-card"><div class="brand brand-lg"><img class="brand-logo" src="logo.png" alt="" width="40" height="40"><span>${APP_NAME}</span></div>${inner}<p class="auth-back"><a href="${SITE_URL}">← Voltar ao site</a></p></div></main>`;
}

function showAuth(mode = 'login') {
  const titles = { login: 'Iniciar sessão', signup: 'Criar conta de aluno', reset: 'Recuperar acesso' };
  mount(
    root(),
    authShell(html`<h1>${titles[mode]}</h1>
<form id="auth-form" novalidate>
  ${mode === 'signup' ? html`<div class="field"><label for="full_name">Nome completo <span aria-hidden="true">*</span></label><input id="full_name" name="full_name" type="text" autocomplete="name" maxlength="120" required><span class="field-error" id="err-full_name" role="alert"></span></div>` : ''}
  <div class="field"><label for="email">Email <span aria-hidden="true">*</span></label><input id="email" name="email" type="email" autocomplete="email" required><span class="field-error" id="err-email" role="alert"></span></div>
  ${mode !== 'reset' ? html`<div class="field"><label for="password">Palavra-passe <span aria-hidden="true">*</span></label><div class="pw"><input id="password" name="password" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" required><button type="button" class="pw-toggle" data-pw aria-label="Mostrar palavra-passe" aria-pressed="false">${icon('eye')}</button></div><span class="field-error" id="err-password" role="alert"></span></div>` : ''}
  <p class="form-error" id="auth-error" role="alert"></p>
  <button class="btn btn-primary btn-block" type="submit">${titles[mode]}</button>
</form>
<p class="auth-links">
  ${mode !== 'login' ? html`<a href="#/entrar" data-mode="login">Já tenho conta</a>` : ''}
  ${mode === 'login' ? html`<a href="#/entrar" data-mode="reset">Esqueci a palavra-passe</a> · <a href="#/entrar" data-mode="signup">Criar conta de aluno</a>` : ''}
</p>`)
  );
  const form = root().querySelector('#auth-form');
  const errLine = root().querySelector('#auth-error');
  const pwBtn = root().querySelector('[data-pw]');
  if (pwBtn) {
    pwBtn.addEventListener('click', () => {
      const input = form.querySelector('#password');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      pwBtn.setAttribute('aria-label', show ? 'Esconder palavra-passe' : 'Mostrar palavra-passe');
      pwBtn.setAttribute('aria-pressed', String(show));
    });
  }
  root().querySelectorAll('[data-mode]').forEach((a) =>
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      showAuth(a.dataset.mode);
    })
  );
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    errLine.textContent = '';
    form.querySelectorAll('.field-error').forEach((s) => (s.textContent = ''));
    const fd = new FormData(form);
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    const fullName = String(fd.get('full_name') || '').trim();
    const setErr = (n, m) => {
      form.querySelector(`#err-${n}`).textContent = m;
      form.querySelector(`#${n}`).focus();
      shake(root().querySelector('.auth-card'));
    };
    if (mode === 'signup' && !fullName) return setErr('full_name', 'Indique o seu nome.');
    if (!isValidEmail(email)) return setErr('email', 'Indique um email válido.');
    if (mode !== 'reset' && !password) return setErr('password', 'Indique a palavra-passe.');
    if (mode === 'signup' && password.length < 8) return setErr('password', 'A palavra-passe deve ter pelo menos 8 caracteres.');
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
        if (!data.session) {
          toast('Conta criada. Verifique o seu email para confirmar o registo.', 'success');
          showAuth('login');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if (error) throw error;
        toast('Se o email existir, enviámos instruções para recuperar o acesso.', 'success');
        showAuth('login');
      }
    } catch (e) {
      errLine.textContent = friendlyError(e);
      shake(root().querySelector('.auth-card'));
    } finally {
      btn.disabled = false;
    }
  });
  form.querySelector('input')?.focus();
}

function showRecovery() {
  mount(
    root(),
    authShell(html`<h1>Definir nova palavra-passe</h1>
<form id="rec-form" novalidate>
  <div class="field"><label for="np">Nova palavra-passe <span aria-hidden="true">*</span></label><input id="np" name="np" type="password" autocomplete="new-password" required></div>
  <div class="field"><label for="np2">Repetir palavra-passe <span aria-hidden="true">*</span></label><input id="np2" name="np2" type="password" autocomplete="new-password" required></div>
  <p class="form-error" id="rec-error" role="alert"></p>
  <button class="btn btn-primary btn-block" type="submit">Guardar</button>
</form>`)
  );
  const form = root().querySelector('#rec-form');
  const errLine = root().querySelector('#rec-error');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const a = form.np.value;
    const b = form.np2.value;
    if (a.length < 8) return (errLine.textContent = 'A palavra-passe deve ter pelo menos 8 caracteres.');
    if (a !== b) return (errLine.textContent = 'As palavras-passe não coincidem.');
    const { error } = await supabase.auth.updateUser({ password: a });
    if (error) return (errLine.textContent = friendlyError(error));
    toast('Palavra-passe atualizada.', 'success');
    await loadProfileAndShell();
  });
  form.np.focus();
}

// ---------- estrutura da aplicação autenticada ----------
let signingOut = false;
async function logout() {
  signingOut = true;
  stopInbox();
  runLeave();
  await supabase.auth.signOut();
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || 'U') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

// Sem sessão: usa a página de login do site (exceto quando o endereço traz um código
// de confirmação/recuperação, que tem de ser tratado aqui pela aplicação).
function goToSiteLogin(event) {
  if (!LOGIN_URL) return false;
  const q = location.search + location.hash;
  if (/[?&#](code|error|error_description|access_token|type)=/.test(q)) return false;
  const target = new URL(LOGIN_URL, location.href);
  if (event === 'SIGNED_OUT' || signingOut) target.searchParams.set('saiu', '1');
  location.replace(target.href);
  return true;
}

function showFatal(message) {
  mount(
    root(),
    authShell(html`<h1>Não foi possível entrar</h1>${errorBox(message)}<button class="btn btn-block" type="button" id="fatal-logout">Terminar sessão</button>`)
  );
  root().querySelector('#fatal-logout').addEventListener('click', logout);
}

async function loadProfileAndShell() {
  mount(root(), authShell(html`<p class="state" role="status">A carregar…</p>`));
  const { data, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
  if (error) return showFatal(friendlyError(error));
  if (!data) return showFatal('O seu perfil ainda não foi criado. Contacte a administração da academia.');
  profile = data;
  showShell();
  if (!welcomed) {
    welcomed = true;
    toast(`${greeting()}, ${(profile.full_name || '').trim().split(' ')[0] || 'bem-vindo'}!`, 'success');
  }
}

function showShell() {
  const role = profile.user_type;
  const menu = routesFor(role);
  mount(
    root(),
    html`<a class="skip" href="#main">Saltar para o conteúdo</a>
<header class="topbar">
  <a class="brand" href="#/inicio"><img class="brand-logo" src="logo.png" alt="" width="36" height="36"><span class="brand-text">${APP_NAME}</span></a>
  <button type="button" class="btn btn-menu" id="menu-btn" aria-expanded="false" aria-controls="nav">Menu</button>
  <div class="user"><a class="btn btn-small btn-ghost" href="${SITE_URL}">${icon('globe')}<span class="hide-sm">Site</span></a><a class="btn btn-small btn-ghost" href="#/areas">${icon('grid')}<span class="hide-sm">Áreas</span></a><span class="avatar" aria-hidden="true">${initials(profile.full_name)}</span><span class="user-name">${profile.full_name || 'Utilizador'}<small>${label('user_type', role)}</small></span><button type="button" class="btn btn-small btn-icon" id="theme-btn" aria-label="Mudar entre tema claro e escuro">${icon(currentTheme() === 'dark' ? 'sun' : 'moon')}</button><button type="button" class="btn btn-small" id="logout-btn">${icon('logout')}<span class="hide-sm">Sair</span></button></div>
</header>
<div class="layout">
  <nav id="nav" class="nav" aria-label="Navegação principal"><ul>${menu.map((r, i) => html`${r.group && r.group !== menu[i - 1]?.group ? html`<li class="nav-group" role="presentation">${r.group}</li>` : ''}<li><a href="#/${r.path}" data-path="${r.path}">${icon(r.icon)}<span>${r.title}</span>${r.badge ? html`<b class="nav-badge" data-badge="${r.badge}" hidden></b>` : ''}</a></li>`)}</ul></nav>
  <main id="main" tabindex="-1"></main>
</div>`
  );
  document.getElementById('logout-btn').addEventListener('click', logout);
  const themeBtn = document.getElementById('theme-btn');
  themeBtn.addEventListener('click', () => {
    const t = toggleTheme();
    mount(themeBtn, icon(t === 'dark' ? 'sun' : 'moon'));
  });
  const btn = document.getElementById('menu-btn');
  const nav = document.getElementById('nav');
  btn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', (ev) => {
    if (ev.target.closest('a')) {
      nav.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    }
  });
  startInbox(session.user.id);
  route();
}

let routeToken = 0;
async function route() {
  if (!profile) return;
  const menu = routesFor(profile.user_type);
  let wanted = (location.hash.replace(/^#\/?/, '') || 'inicio').split('?')[0];
  if (wanted === 'ficheiros') {
    // endereço antigo da área de ficheiros: agora é um separador de Materiais
    history.replaceState(null, '', '#/materiais?tab=docs');
    wanted = 'materiais';
  }
  const page = menu.find((r) => r.path === wanted) || menu[0];
  if (page.path !== wanted) {
    history.replaceState(null, '', `#/${page.path}`);
  }
  document.querySelectorAll('#nav a').forEach((a) => {
    if (a.dataset.path === page.path) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const main = document.getElementById('main');
  if (!main) return;
  const token = ++routeToken;
  runLeave();
  const view = document.createElement('div'); // contentor novo: descarta ouvintes da página anterior
  view.className = page.frame ? 'view view-frame' : 'view';
  main.replaceChildren(view);
  document.title = `${page.title} · ${APP_NAME}`;
  try {
    await page.render(view, { user: session.user, profile, role: profile.user_type });
  } catch (e) {
    if (token === routeToken) mount(view, errorBox(friendlyError(e)));
  }
  if (token === routeToken) (view.querySelector('#page-title') || main).focus({ preventScroll: true });
}

// ---------- arranque ----------
async function onAuth(event) {
  if (event === 'PASSWORD_RECOVERY') return showRecovery();
  if (!session) {
    profile = null;
    welcomed = false;
    // Voltou do link do email mas a sessão não abriu (ex.: link aberto noutro browser/telemóvel): o email fica confirmado, basta entrar.
    if (/[?&#](code|error|error_description|access_token|type)=/.test(location.search + location.hash)) {
      history.replaceState(null, '', location.pathname + '#/');
      showAuth('login');
      toast('Email confirmado. Já pode iniciar sessão com o seu email e palavra-passe.', 'success');
      return;
    }
    if (goToSiteLogin(event)) return;
    return showAuth('login');
  }
  if (profile && profile.id === session.user.id && ['SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED', 'INITIAL_SESSION'].includes(event)) return;
  await loadProfileAndShell();
}

export function start() {
  initFx();
  mount(root(), authShell(html`<p class="state" role="status">A carregar…</p>`));
  window.addEventListener('hashchange', route);
  // Não chamar o Supabase diretamente dentro do callback: adia para fora do ciclo do cliente.
  supabase.auth.onAuthStateChange((event, s) => {
    session = s;
    setTimeout(() => onAuth(event), 0);
  });
}
