// Definições do sistema (só administradores) — separador "Integrações Google".
// O browser nunca vê tokens nem segredos: fala com a Edge Function `afa-google`, que valida o JWT e o perfil admin.
import { supabase } from './supabase.js';
import { html, mount } from './html.js';
import { friendlyError, dateTime } from './format.js';
import { toast, loading, errorBox, pill, icon } from './ui.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config.js';
import { tabs, must } from './business.js';

const FN = `${SUPABASE_URL}/functions/v1/afa-google`;

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error('Sessão expirada. Inicie sessão novamente.');
  return { Authorization: `Bearer ${token}`, apikey: SUPABASE_PUBLISHABLE_KEY };
}

// body: objeto (JSON) ou FormData (upload).
export async function call(path, method = 'GET', body) {
  const headers = await authHeaders();
  const init = { method, headers };
  if (body instanceof FormData) init.body = body;
  else if (body) { init.body = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  const res = await fetch(`${FN}/${path}`, init);
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || `Erro ${res.status}`), { code: out.code });
  return out;
}

export async function download(id, name) {
  const res = await fetch(`${FN}/download?id=${encodeURIComponent(id)}`, { headers: await authHeaders() });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Erro ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url; a.download = name || 'ficheiro'; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export const fmtBytes = (n) => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let v = Number(n), i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${u[i]}`;
};
const ROLE = { student: 'Aluno', teacher: 'Professor', admin: 'Administrador' };

const STATUS = {
  connected: ['ok', 'Ligado e testado'],
  disconnected: ['muted', 'Desligado'],
  error: ['bad', 'Com erro / por testar'],
  reauth_required: ['bad', 'Precisa de nova autorização'],
};

export const driveLink = (id) => (id ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}` : '');
export const sheetLink = (id) => (id ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}` : '');

// Função pura (testável sem DOM): recebe a resposta de /status e devolve o HTML do cartão.
export function renderStatus(st, lastTest) {
  const c = st.connection || {};
  const [kind, text] = STATUS[c.status] || STATUS.disconnected;
  const connected = c.status === 'connected';
  const needsSetup = !st.configured;
  return html`
<section class="card" aria-labelledby="g-title">
  <div class="page-head"><h2 id="g-title">Google Drive e Sheets</h2>${pill(kind, text)}</div>
  ${needsSetup
    ? html`<div class="state state-error" role="alert"><p><strong>Falta configuração no servidor:</strong> ${st.missing.join(', ')}.</p>
      <p>Guarde estes valores como <em>Secrets</em> da Edge Functions no Supabase (nunca no código do site). Em Google Cloud, o URI de redirecionamento autorizado é:</p>
      <p><code>${st.redirect_uri}</code></p></div>`
    : ''}
  <dl class="kv">
    <dt>Conta ligada</dt><dd>${c.account_email || '—'}</dd>
    <dt>Permissões</dt><dd>${(c.scopes || []).length ? c.scopes.map((s) => s.replace('https://www.googleapis.com/auth/', '')).join(', ') : '—'}</dd>
    <dt>Ligado em</dt><dd>${c.connected_at ? dateTime(c.connected_at) : '—'}</dd>
    <dt>Último teste real</dt><dd>${c.last_tested_at ? dateTime(c.last_tested_at) : '—'}</dd>
    ${c.last_error ? html`<dt>Último erro</dt><dd class="text-bad">${c.last_error}</dd>` : ''}
    <dt>Pasta no Drive</dt><dd>${st.drive?.root_id ? html`<a href="${driveLink(st.drive.root_id)}" target="_blank" rel="noopener noreferrer">ANILSON FLUENT ACADEMY</a>` : 'ainda não criada'}</dd>
    <dt>Folha de gestão</dt><dd>${st.drive?.spreadsheet_id ? html`<a href="${sheetLink(st.drive.spreadsheet_id)}" target="_blank" rel="noopener noreferrer">AFA — CENTRAL DE GESTÃO</a>` : 'ainda não criada'}</dd>
  </dl>
  <div class="actions">
    <button type="button" class="btn btn-primary" data-act="start" ${needsSetup ? 'disabled' : ''}>${icon('link')} ${connected ? 'Ligar outra conta / renovar' : 'Conectar Google'}</button>
    <button type="button" class="btn" data-act="test" ${connected || c.status === 'error' ? '' : 'disabled'}>${icon('check')} Testar ligação</button>
    <button type="button" class="btn" data-act="bootstrap" ${connected ? '' : 'disabled'}>${icon('folder')} Criar pastas e folha</button>
    <button type="button" class="btn" data-act="revoke" ${c.status === 'disconnected' ? 'disabled' : ''}>${icon('logout')} Desconectar</button>
  </div>
  ${lastTest
    ? html`<h3>Resultado</h3><ul class="steps">${lastTest.map((s) => html`<li>${pill(s.ok ? 'ok' : 'bad', s.ok ? 'OK' : 'Falhou')} ${s.name} <small>${s.detail}</small></li>`)}</ul>`
    : ''}
  <p class="hint">Só é pedida a permissão <code>drive.file</code>: a aplicação vê apenas as pastas e ficheiros que ela própria cria. O Supabase continua a ser a fonte de verdade; o Google guarda documentos e a vista de gestão.</p>
</section>`;
}

const logsTable = (logs) => html`<div class="table-wrap"><table class="table"><thead><tr><th>Quando</th><th>Operação</th><th>Resultado</th><th>Detalhe</th></tr></thead><tbody>${
  logs.length ? logs.map((l) => html`<tr><td>${dateTime(l.at)}</td><td>${l.operation}</td><td>${pill(l.ok ? 'ok' : 'bad', l.ok ? 'OK' : 'Falhou')}</td><td>${l.detail || '—'}</td></tr>`) : html`<tr><td colspan="4">Sem registos.</td></tr>`
}</tbody></table></div>`;

// Gestão de dados: o que existe no sistema vs. o que já está no Sheets.
export function renderData(ov, logs) {
  const st = ov.state;
  return html`<section class="card" aria-labelledby="d-title">
  <div class="page-head"><h2 id="d-title">Dados e sincronização com o Sheets</h2>${st ? pill(st.last_status === 'ok' ? 'ok' : 'bad', st.last_status === 'ok' ? 'Última sincronização OK' : 'Última sincronização com erros') : pill('muted', 'Ainda não sincronizado')}</div>
  <p class="hint">O Supabase é a fonte de verdade; o Sheets é uma vista de gestão atualizada num só sentido (alterações feitas à mão no Sheets não voltam ao sistema). Última execução: ${st?.last_run_at ? dateTime(st.last_run_at) : '—'}.</p>
  <div class="table-wrap"><table class="table"><thead><tr><th>Separador</th><th>No sistema</th><th>No Sheets</th><th>Estado</th></tr></thead><tbody>${
    ov.entities.map((e) => {
      const pend = e.source === null ? null : Math.max(0, e.source - e.synced);
      return html`<tr><td>${e.tab}</td><td>${e.source ?? '—'}</td><td>${e.synced}</td><td>${e.source === null ? pill('muted', 'Sem fonte de dados ainda') : pend === 0 ? pill('ok', 'Em dia') : pill('bad', `${pend} por enviar`)}</td></tr>`;
    })
  }</tbody></table></div>
  <div class="actions">
    <button type="button" class="btn btn-primary" data-act="sync">${icon('refresh')} Sincronizar agora</button>
    <button type="button" class="btn" data-act="sync-force">${icon('refresh')} Re-sincronizar tudo</button>
  </div>
  <p class="hint">"Re-sincronizar tudo" reescreve todos os registos pelo seu ID (nunca duplica). Use se alguém apagou linhas no Sheets. Nada é apagado no Sheets nem no sistema.</p>
  <h3>Histórico de alterações e operações</h3>${logsTable(logs.slice(0, 50))}
</section>`;
}

const folderOptions = (nodes, selected) => nodes.map((n) => html`<option value="${n.key}" ${n.key === selected ? 'selected' : ''}>${n.key === 'root' ? n.name : `${n.key} — ${n.name}`}</option>`);

export function renderStorage(st, folder, items) {
  const q = st.quota || {};
  const pct = q.limit ? Math.min(100, Math.round((q.usage / q.limit) * 100)) : null;
  const miss = st.check?.missing || [];
  return html`<section class="card" aria-labelledby="s-title">
  <h2 id="s-title">Armazenamento no Drive</h2>
  <dl class="kv">
    <dt>Espaço da conta Google</dt><dd>${fmtBytes(q.usage)} usados${q.limit ? html` de ${fmtBytes(q.limit)} (${pct}%) <progress max="100" value="${pct}"></progress>` : ' (sem limite indicado)'}</dd>
    <dt>Pastas e folha registadas</dt><dd>${st.check?.total ?? 0}</dd>
    <dt>Documentos em falta</dt><dd>${miss.length ? html`<span class="text-bad">${miss.length} em falta ou no lixo:</span> ${miss.map((m) => `${m.key} (${m.name})`).join('; ')}` : pill('ok', 'Nada em falta')}</dd>
  </dl>
  <div class="actions"><button type="button" class="btn" data-act="recheck">${icon('check')} Verificar documentos em falta</button>${miss.length ? html`<button type="button" class="btn" data-act="bootstrap">${icon('folder')} Recriar o que falta</button>` : ''}</div>
  <h3>Ficheiros</h3>
  <div class="actions"><label for="g-folder" class="sr-only">Pasta</label><select id="g-folder">${folderOptions(st.nodes, folder)}</select><button type="button" class="btn" data-act="list">${icon('folder')} Ver ficheiros</button></div>
  ${items ? html`<div class="table-wrap"><table class="table"><thead><tr><th>Nome</th><th>Tipo</th><th>Tamanho</th><th>Criado</th><th></th></tr></thead><tbody>${
    items.length ? items.map((f) => html`<tr><td>${f.name}</td><td>${f.kind === 'folder' ? 'Pasta' : f.mime}</td><td>${f.kind === 'folder' ? '—' : fmtBytes(f.size)}</td><td>${f.created ? dateTime(f.created) : '—'}</td><td>${f.kind === 'file' ? html`<button type="button" class="btn btn-small" data-dl="${f.id}" data-name="${f.name}">${icon('download')} Descarregar</button>` : ''}</td></tr>`) : html`<tr><td colspan="5">Pasta vazia.</td></tr>`
  }</tbody></table></div>` : ''}
  <h3>Carregar ficheiro</h3>
  <form id="g-upload" class="actions" novalidate>
    <label for="u-folder" class="sr-only">Pasta de destino</label><select id="u-folder" name="folder">${folderOptions(st.nodes.filter((n) => n.key !== 'root'), folder)}</select>
    <label for="u-area" class="sr-only">Descrição curta</label><input id="u-area" name="area" type="text" maxlength="30" placeholder="Descrição curta (ex.: comprovativo)" required>
    <label for="u-file" class="sr-only">Ficheiro</label><input id="u-file" name="file" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp,.mp3,.m4a,.wav,.ogg" required>
    <button type="submit" class="btn btn-primary">${icon('upload')} Carregar</button>
  </form>
  <p class="hint">Máximo 20 MB. O nome do ficheiro é gerado automaticamente (sem o nome original nem dados pessoais) e o mesmo conteúdo na mesma pasta não é guardado duas vezes. Os ficheiros ficam privados: só se descarregam aqui, com sessão de administrador.</p>
</section>`;
}

export function renderSecurity(staff, found, logs) {
  const roleSelect = (u) => html`<select data-role-for="${u.id}" aria-label="Perfil de ${u.full_name || 'utilizador'}">${['student', 'teacher', 'admin'].map((r) => html`<option value="${r}" ${r === u.user_type ? 'selected' : ''}>${ROLE[r]}</option>`)}</select> <button type="button" class="btn btn-small" data-role-save="${u.id}">Guardar</button>`;
  const row = (u) => html`<tr><td>${u.full_name || '(sem nome)'}</td><td>${pill(u.user_type === 'admin' ? 'ok' : 'muted', ROLE[u.user_type] || u.user_type)}</td><td>${roleSelect(u)}</td></tr>`;
  return html`<section class="card" aria-labelledby="sec-title">
  <h2 id="sec-title">Administradores e permissões</h2>
  <div class="table-wrap"><table class="table"><thead><tr><th>Nome</th><th>Perfil atual</th><th>Alterar</th></tr></thead><tbody>${staff.length ? staff.map(row) : html`<tr><td colspan="3">Sem registos.</td></tr>`}</tbody></table></div>
  <p class="hint">Não pode alterar o seu próprio perfil e tem de existir sempre pelo menos um administrador. Cada alteração fica registada.</p>
  <h3>Procurar outro utilizador</h3>
  <form id="g-find" class="actions" novalidate><label for="f-q" class="sr-only">Nome</label><input id="f-q" type="search" minlength="2" maxlength="60" placeholder="Nome do utilizador"><button type="submit" class="btn">Procurar</button></form>
  ${found ? html`<div class="table-wrap"><table class="table"><tbody>${found.length ? found.map(row) : html`<tr><td>Ninguém encontrado.</td></tr>`}</tbody></table></div>` : ''}
</section>
<section class="card" aria-labelledby="sess-title">
  <h2 id="sess-title">Sessões, tokens e ligações</h2>
  <p>Ligação Google e tokens: gere-se no separador <strong>Integrações Google</strong> (Testar, Desconectar/revogar). Os tokens ficam cifrados no servidor e nunca chegam ao navegador.</p>
  <p class="hint">A consulta de sessões ativas dos utilizadores ainda não está disponível: o Supabase não a expõe a esta aplicação.</p>
</section>
<section class="card" aria-labelledby="log-title"><h2 id="log-title">Registos de segurança e integração</h2>${logsTable(logs)}</section>`;
}

export const renderPhase5 = (name) => html`<section class="card"><h2>${name}</h2><p class="state state-empty">Ainda não implementado: faz parte da Fase 5 (integração Manus e Central de Comunicação). Não há nada para configurar aqui por agora.</p></section>`;

const TABS = [
  ['google', 'Integrações Google', 'link'], ['dados', 'Gestão de dados', 'chart'], ['armazenamento', 'Armazenamento', 'folder'],
  ['automacoes', 'Automações', 'refresh'], ['comunicacao', 'Comunicação', 'send'], ['seguranca', 'Segurança', 'cog'],
];

async function googlePanel(el) {
  let tab = 'google';
  let lastTest = null;
  let folder = 'root';
  let items = null;
  let found = null;
  const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.code === 'reauth_required' ? 'A autorização expirou. Vá a "Integrações Google" e volte a ligar.' : friendlyError(e), 'error'); } };

  const flash = () => {
    const q = new URLSearchParams((location.hash.split('?')[1] || ''));
    const g = q.get('google');
    if (g) {
      toast(q.get('m') || (g === 'ok' ? 'Ligação concluída.' : 'A ligação falhou.'), g === 'ok' ? 'success' : 'error');
      history.replaceState(null, '', `${location.pathname}${location.search}#/definicoes`);
    }
  };

  const shell = (inner) => html`<h2>Integração Google</h2>
<div class="tabs" role="tablist" aria-label="Secções das definições">${TABS.map(([id, label, ic]) => html`<button type="button" role="tab" class="tab" data-tab="${id}" aria-selected="${id === tab ? 'true' : 'false'}" tabindex="${id === tab ? '0' : '-1'}">${icon(ic)}<span>${label}</span></button>`)}</div>
<div id="tabpanel" role="tabpanel" class="tabpanel">${inner}</div>`;

  async function body() {
    if (tab === 'google') return renderStatus(await call('status'), lastTest);
    if (tab === 'dados') { const [ov, lg] = await Promise.all([call('data-overview'), call('logs')]); return renderData(ov, lg.logs); }
    if (tab === 'armazenamento') return renderStorage(await call('storage'), folder, items);
    if (tab === 'seguranca') { const [a, lg] = await Promise.all([call('admins'), call('logs')]); return renderSecurity(a.users, found, lg.logs); }
    return renderPhase5(tab === 'automacoes' ? 'Automações (Manus)' : 'Comunicação (e-mail)');
  }

  async function render() {
    mount(el, shell(loading()));
    let inner;
    try { inner = await body(); } catch (e) { inner = errorBox(friendlyError(e)); }
    mount(el, shell(inner));
    el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; items = null; found = null; render(); }));
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b)));
    el.querySelectorAll('[data-dl]').forEach((b) => b.addEventListener('click', guard(() => download(b.dataset.dl, b.dataset.name))));
    el.querySelectorAll('[data-role-save]').forEach((b) => b.addEventListener('click', guard(() => saveRole(b.dataset.roleSave))));
    el.querySelector('#g-folder')?.addEventListener('change', (ev) => { folder = ev.target.value; });
    el.querySelector('#g-upload')?.addEventListener('submit', guard((ev) => upload(ev)));
    el.querySelector('#g-find')?.addEventListener('submit', guard(async (ev) => { ev.preventDefault(); found = (await call(`users?q=${encodeURIComponent(el.querySelector('#f-q').value)}`)).users; render(); }));
  }

  async function saveRole(id) {
    const sel = el.querySelector(`[data-role-for="${CSS.escape(id)}"]`);
    if (!confirm(`Alterar o perfil para "${ROLE[sel.value]}"? Esta alteração muda o que a pessoa pode ver e fazer.`)) return;
    await call('admins', 'POST', { user_id: id, role: sel.value });
    toast('Perfil alterado.', 'success');
    found = null;
    render();
  }

  async function upload(ev) {
    ev.preventDefault();
    const f = ev.target;
    const file = f.querySelector('#u-file').files[0];
    if (!file) return toast('Escolha um ficheiro.', 'error');
    if (file.size > 20 * 1024 * 1024) return toast('O ficheiro excede 20 MB.', 'error');
    const fd = new FormData();
    fd.append('folder', f.querySelector('#u-folder').value);
    fd.append('area', f.querySelector('#u-area').value || 'ficheiro');
    fd.append('file', file);
    f.querySelector('[type="submit"]').disabled = true;
    try {
      const r = await call('upload', 'POST', fd);
      toast(r.created ? 'Ficheiro carregado.' : 'Esse ficheiro já existia nessa pasta (não foi duplicado).', 'success');
      folder = f.querySelector('#u-folder').value;
      items = (await call(`files?folder=${encodeURIComponent(folder)}`)).items;
    } finally { render(); }
  }

  const act = guard(async (btn) => {
    const what = btn.dataset.act;
    if (what === 'revoke' && !confirm('Desconectar o Google? Os ficheiros já criados no Drive não são apagados, mas a plataforma deixa de os poder gerir até voltar a ligar.')) return;
    if (what === 'sync-force' && !confirm('Reescrever todos os registos no Sheets (pelo ID, sem duplicar)? Pode demorar.')) return;
    el.querySelectorAll('[data-act]').forEach((b) => (b.disabled = true));
    try {
      if (what === 'start') { const { url } = await call('start', 'POST'); location.assign(url); return; }
      if (what === 'test') {
        const r = await call('test', 'POST'); lastTest = r.steps;
        toast(r.ok ? 'Teste real concluído.' : 'O teste falhou. Veja o resultado.', r.ok ? 'success' : 'error');
      } else if (what === 'bootstrap') {
        const r = await call('bootstrap', 'POST');
        lastTest = [
          { ok: true, name: 'Estrutura de pastas', detail: `${r.folders.created} novas de ${r.folders.total}` },
          { ok: true, name: 'Folha AFA — CENTRAL DE GESTÃO', detail: `${r.spreadsheet.created ? 'criada' : 'já existia'}; separadores acrescentados: ${r.tabsAdded.length}` },
        ];
        toast('Estrutura verificada/criada sem duplicações.', 'success');
      } else if (what === 'revoke') {
        const r = await call('revoke', 'POST'); lastTest = null;
        toast(r.revokedAtGoogle ? 'Desconectado e revogado no Google.' : 'Desconectado. O Google não confirmou a revogação; reveja myaccount.google.com/permissions.', 'success');
      } else if (what === 'sync' || what === 'sync-force') {
        const r = await call(`sync${what === 'sync-force' ? '?force=1' : ''}`, 'POST');
        toast(r.ok ? `Sincronizado: ${r.written} registos escritos.` : `Sincronizado com erros (${r.results.filter((x) => !x.ok).map((x) => x.tab).join(', ')}). Veja o histórico.`, r.ok ? 'success' : 'error');
      } else if (what === 'list') {
        folder = el.querySelector('#g-folder').value;
        items = (await call(`files?folder=${encodeURIComponent(folder)}`)).items;
      }
    } finally { await render(); }
  });

  await render();
  flash();
}


// ---------- Identidade e contactos (afetam o site todo) ----------
const SOCIAL = [['social_facebook', 'Facebook'], ['social_instagram', 'Instagram'], ['social_youtube', 'YouTube'], ['social_tiktok', 'TikTok'], ['social_linkedin', 'LinkedIn']];
async function contactsPanel(el) {
  const rows = await must(supabase.from('site_settings').select('key,value'));
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value ?? '']));
  const v = (k, d = '') => (s[k] !== undefined && s[k] !== '' ? s[k] : d);
  mount(el, html`<form id="ct-form" novalidate>
  <section class="card"><h2>Contactos da academia</h2>
    <p class="hint">Ao guardar, o número muda em todos os botões de WhatsApp, chamadas e textos do site, de uma só vez.</p>
    <div class="field"><label for="contact_whatsapp">WhatsApp (com indicativo, só números)</label><input id="contact_whatsapp" name="contact_whatsapp" inputmode="numeric" maxlength="15" placeholder="244972408872" value="${v('contact_whatsapp', '244972408872')}"></div>
    <div class="field"><label for="contact_phone">Telefone para chamadas (com indicativo, só números)</label><input id="contact_phone" name="contact_phone" inputmode="numeric" maxlength="15" placeholder="244930943387" value="${v('contact_phone', '244930943387')}"></div></section>
  <section class="card"><h2>Redes sociais</h2><p class="hint">Aparecem no rodapé de todas as páginas. Deixe vazio para não mostrar.</p>
    ${SOCIAL.map(([k, n]) => html`<div class="field"><label for="${k}">${n} (endereço https://…)</label><input id="${k}" name="${k}" maxlength="300" placeholder="https://…" value="${v(k)}"></div>`)}</section>
  <p class="form-error" id="ct-error" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">Guardar</button></div></form>`);
  const form = el.querySelector('#ct-form');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = el.querySelector('#ct-error'); err.textContent = '';
    const fd = new FormData(form);
    const out = {};
    for (const k of ['contact_whatsapp', 'contact_phone']) {
      const d = String(fd.get(k) || '').replace(/\D/g, '');
      if (d && (d.length < 9 || d.length > 15)) { err.textContent = 'Número inválido: use o indicativo e só números (ex.: 244972408872).'; return; }
      out[k] = d;
    }
    for (const [k, n] of SOCIAL) {
      const u = String(fd.get(k) || '').trim();
      if (u && !/^https:\/\//i.test(u)) { err.textContent = `${n}: o endereço tem de começar por https://`; return; }
      out[k] = u;
    }
    try {
      await must(supabase.from('site_settings').upsert(Object.entries(out).map(([key, value]) => ({ key, value })), { onConflict: 'key' }).select('key'));
      try { localStorage.setItem('afa-cms-contacts', JSON.stringify({ wa: out.contact_whatsapp, phone: out.contact_phone })); } catch { /* ok */ }
      toast('Guardado. O site já usa os novos contactos.', 'success');
    } catch (e) { err.textContent = friendlyError(e); }
  });
}

export async function settingsPage(el) {
  mount(el, html`<h1 id="page-title" tabindex="-1">Definições</h1>`);
  const host = document.createElement('div');
  el.appendChild(host);
  await tabs(host, [
    { label: 'Contactos e redes', render: (v) => contactsPanel(v) },
    { label: 'Integração Google', render: (v) => googlePanel(v) },
  ]);
}
