// Conversas privadas entre a academia e cada aluno (e professores), com envio de ficheiros.
// Quem pode falar com quem é decidido na base de dados (private.can_message).
import { supabase } from './supabase.js';
import { html, mount } from './html.js';
import { friendlyError, label } from './format.js';
import { toast, loading, empty, errorBox, icon } from './ui.js';
import { shake } from './fx.js';
import { fileSize } from './charts.js';
import { openFile, safeName, validateFile, ALLOWED_MIME, kindOf } from './files.js';
import { refreshUnread } from './inbox.js';
import { onLeave, hashParams } from './lifecycle.js';
import { STORAGE_BUCKET } from '../config.js';

export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

// "14:05", "ontem", "12/10"
export function shortWhen(iso, now = new Date()) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  if (diff === 1) return 'ontem';
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
}

export function dayLabel(iso, now = new Date()) {
  const d = new Date(iso);
  const w = shortWhen(iso, now);
  if (/^\d{2}:\d{2}$/.test(w)) return 'Hoje';
  if (w === 'ontem') return 'Ontem';
  return d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
}

const ROLE_ORDER = { admin: 0, teacher: 1, student: 2 };

export async function messagesPage(el, ctx) {
  const me = ctx.user.id;
  mount(el, html`<h1 id="page-title" tabindex="-1">Conversas</h1>${loading()}`);
  let threads = [];
  let current = null; // contacto aberto
  let msgs = [];
  const thumbs = new Map();

  async function loadThreads() {
    const { data, error } = await supabase.rpc('chat_threads');
    if (error) throw error;
    threads = (data || []).sort((a, b) => {
      if (a.last_at && b.last_at) return new Date(b.last_at) - new Date(a.last_at);
      if (a.last_at || b.last_at) return a.last_at ? -1 : 1;
      return (ROLE_ORDER[a.user_type] ?? 3) - (ROLE_ORDER[b.user_type] ?? 3) || String(a.full_name).localeCompare(b.full_name, 'pt');
    });
  }
  try {
    await loadThreads();
  } catch (e) {
    mount(el, html`<h1 id="page-title" tabindex="-1">Conversas</h1>${errorBox(friendlyError(e))}`);
    return;
  }

  const intro = ctx.role === 'student'
    ? 'Fale diretamente com a academia e com os seus professores. Pode enviar fichas, trabalhos, áudios e imagens.'
    : 'Converse com cada aluno em privado e envie ficheiros (fichas, áudios, imagens, PDF).';
  mount(
    el,
    html`<div class="page-head"><h1 id="page-title" tabindex="-1">Conversas</h1></div>
<p class="intro">${intro}</p>
<div class="chat" id="chat">
  <aside class="chat-list" aria-label="Contactos">
    <div class="chat-search"><label class="sr-only" for="cq">Pesquisar contacto</label><input type="search" id="cq" placeholder="Pesquisar aluno ou professor…" autocomplete="off"></div>
    <ul id="threads" class="threads"></ul>
  </aside>
  <section class="chat-pane" id="pane" aria-live="polite"></section>
</div>`
  );
  const chatEl = el.querySelector('#chat');
  const listEl = el.querySelector('#threads');
  const paneEl = el.querySelector('#pane');
  const qEl = el.querySelector('#cq');

  function paintThreads() {
    const term = qEl.value.trim().toLowerCase();
    const shown = threads.filter((t) => !term || `${t.full_name} ${label('user_type', t.user_type)}`.toLowerCase().includes(term));
    if (!threads.length) {
      return mount(listEl, html`<li class="threads-empty">${ctx.role === 'student' ? 'Ainda não há contactos. Assim que a sua inscrição for ativada, poderá falar com a academia.' : 'Ainda não há alunos com quem conversar.'}</li>`);
    }
    if (!shown.length) return mount(listEl, html`<li class="threads-empty">Nenhum contacto encontrado.</li>`);
    mount(
      listEl,
      html`${shown.map((t) => html`<li><button type="button" class="thread ${current?.contact_id === t.contact_id ? 'is-active' : ''}" data-contact="${t.contact_id}" ${current?.contact_id === t.contact_id ? html`aria-current="true"` : ''}>
  <span class="chat-avatar tone-bg-${ROLE_ORDER[t.user_type] ?? 4}" aria-hidden="true">${initialsOf(t.full_name)}</span>
  <span class="thread-body"><span class="thread-top"><strong>${t.full_name}</strong><small>${shortWhen(t.last_at)}</small></span>
  <span class="thread-sub">${t.last_body ? html`${t.last_from_me ? 'Você: ' : ''}${t.last_body}` : html`<em>${label('user_type', t.user_type)} · iniciar conversa</em>`}</span></span>
  ${Number(t.unread) > 0 ? html`<b class="thread-badge" aria-label="${t.unread} por ler">${t.unread}</b>` : ''}
</button></li>`)}`
    );
  }

  function bubble(m) {
    const mine = m.sender_id === me;
    const att = m.attachment_path
      ? (() => {
          const k = kindOf(m.attachment_mime, m.attachment_name);
          const isImg = k === 'Imagem';
          return html`<span class="att ${isImg ? 'att-img' : ''}">
  ${isImg ? html`<img alt="${m.attachment_name || 'Imagem'}" data-thumb="${m.attachment_path}" width="220" height="150">` : html`<span class="att-ico" aria-hidden="true">${icon('file')}</span>`}
  <span class="att-meta"><b>${m.attachment_name || 'Ficheiro'}</b><small>${k} · ${fileSize(m.attachment_size)}</small></span>
  <button type="button" class="btn btn-small" data-open="${m.attachment_path}">${icon('download')} Abrir</button>
</span>`;
        })()
      : '';
    const hideBody = m.attachment_path && /^Ficheiro: /.test(m.body || '');
    return html`<li class="msg ${mine ? 'msg-me' : 'msg-them'}" data-id="${m.id}">
  <div class="msg-bubble">${att}${hideBody ? '' : html`<p>${m.body}</p>`}
  <span class="msg-meta">${new Date(m.created_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}${mine ? html` · <span class="msg-read" data-read="${m.read_at ? '1' : '0'}">${m.read_at ? 'Lida' : 'Enviada'}</span>` : ''}</span></div>
</li>`;
  }

  function paintMessages(scroll = true) {
    const box = paneEl.querySelector('#msgs');
    if (!box) return;
    if (!msgs.length) {
      mount(box, html`<li class="msgs-empty">${icon('chat')}<p>Ainda não há mensagens. Escreva a primeira.</p></li>`);
      return;
    }
    let lastDay = '';
    const parts = [];
    for (const m of msgs) {
      const d = dayLabel(m.created_at);
      if (d !== lastDay) {
        parts.push(html`<li class="msg-day"><span>${d}</span></li>`);
        lastDay = d;
      }
      parts.push(bubble(m));
    }
    mount(box, html`${parts}`);
    loadThumbs(box);
    if (scroll) box.scrollTop = box.scrollHeight;
  }

  async function loadThumbs(box) {
    for (const img of box.querySelectorAll('img[data-thumb]')) {
      const path = img.dataset.thumb;
      let url = thumbs.get(path);
      if (!url) {
        const { data } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(path, 3600);
        url = data?.signedUrl;
        if (url) thumbs.set(path, url);
      }
      if (url) img.src = url;
    }
  }

  async function markRead() {
    if (!current) return;
    const unread = msgs.some((m) => m.recipient_id === me && !m.read_at);
    if (!unread) return;
    await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('recipient_id', me).eq('sender_id', current.contact_id).is('read_at', null);
    msgs.forEach((m) => { if (m.recipient_id === me && !m.read_at) m.read_at = new Date().toISOString(); });
    const t = threads.find((x) => x.contact_id === current.contact_id);
    if (t) t.unread = 0;
    paintThreads();
    refreshUnread();
  }

  async function openContact(id) {
    const t = threads.find((x) => x.contact_id === id);
    if (!t) return;
    current = t;
    chatEl.classList.add('has-open');
    history.replaceState(null, '', `#/mensagens?c=${id}`);
    paintThreads();
    mount(
      paneEl,
      html`<header class="pane-head">
  <button type="button" class="btn btn-small btn-icon pane-back" data-back aria-label="Voltar aos contactos">←</button>
  <span class="chat-avatar tone-bg-${ROLE_ORDER[t.user_type] ?? 4}" aria-hidden="true">${initialsOf(t.full_name)}</span>
  <div><h2>${t.full_name}</h2><small>${label('user_type', t.user_type)}</small></div>
</header>
<ul class="msgs" id="msgs">${html`<li class="msgs-empty"><p>A carregar…</p></li>`}</ul>
<form class="composer" id="composer" novalidate>
  <div class="composer-file" id="cfile" hidden></div>
  <div class="composer-row">
    <label class="btn btn-icon composer-attach" for="catt" title="Anexar ficheiro">${icon('clip')}<span class="sr-only">Anexar ficheiro</span></label>
    <input type="file" id="catt" class="sr-only" accept="${ALLOWED_MIME.join(',')}">
    <label class="sr-only" for="cbody">Mensagem</label>
    <textarea id="cbody" rows="1" maxlength="2000" placeholder="Escreva uma mensagem…"></textarea>
    <button type="submit" class="btn btn-primary composer-send" aria-label="Enviar">${icon('send')}<span class="hide-sm">Enviar</span></button>
  </div>
  <div class="up-progress" id="cprog" hidden><span></span></div>
</form>`
    );
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${me},recipient_id.eq.${id}),and(sender_id.eq.${id},recipient_id.eq.${me})`)
      .order('created_at', { ascending: true })
      .limit(300);
    if (current?.contact_id !== id) return;
    if (error) return mount(paneEl.querySelector('#msgs'), html`<li>${errorBox(friendlyError(error))}</li>`);
    msgs = data || [];
    paintMessages();
    markRead();
    wireComposer();
    paneEl.querySelector('#cbody').focus({ preventScroll: true });
  }

  function wireComposer() {
    const form = paneEl.querySelector('#composer');
    const body = form.querySelector('#cbody');
    const fileIn = form.querySelector('#catt');
    const fileBox = form.querySelector('#cfile');
    const prog = form.querySelector('#cprog');
    let chosen = null;
    const grow = () => {
      body.style.height = 'auto';
      body.style.height = `${Math.min(160, body.scrollHeight)}px`;
    };
    body.addEventListener('input', grow);
    body.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        form.requestSubmit();
      }
    });
    const clearFile = () => {
      chosen = null;
      fileIn.value = '';
      fileBox.hidden = true;
      mount(fileBox, '');
    };
    fileIn.addEventListener('change', () => {
      const f = fileIn.files?.[0];
      const err = validateFile(f);
      if (err) {
        clearFile();
        toast(err, 'error');
        return shake(form);
      }
      chosen = f;
      fileBox.hidden = false;
      mount(fileBox, html`${icon('file')}<span>${f.name} · ${fileSize(f.size)}</span><button type="button" class="btn btn-small" data-clear>Remover</button>`);
      fileBox.querySelector('[data-clear]').addEventListener('click', clearFile);
    });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const text = body.value.trim();
      if (!text && !chosen) return shake(form);
      if (text.length > 2000) return toast('A mensagem é demasiado longa (máximo 2000 caracteres).', 'error');
      const btn = form.querySelector('.composer-send');
      btn.disabled = true;
      const row = { sender_id: me, recipient_id: current.contact_id, body: text || `Ficheiro: ${chosen.name}`.slice(0, 2000) };
      if (chosen) {
        prog.hidden = false;
        const path = `chat/${me}/${Date.now()}-${safeName(chosen.name)}`;
        const up = await supabase.storage.from(STORAGE_BUCKET).upload(path, chosen, { contentType: chosen.type, upsert: false });
        prog.hidden = true;
        if (up.error) {
          btn.disabled = false;
          toast(/mime|type/i.test(up.error.message || '') ? 'Tipo de ficheiro não aceite.' : friendlyError(up.error), 'error');
          return shake(form);
        }
        Object.assign(row, { attachment_path: path, attachment_name: chosen.name.slice(0, 200), attachment_mime: chosen.type.slice(0, 120), attachment_size: chosen.size });
      }
      const { data, error } = await supabase.from('messages').insert(row).select('*').single();
      btn.disabled = false;
      if (error) {
        toast(friendlyError(error), 'error');
        return shake(form);
      }
      body.value = '';
      grow();
      clearFile();
      msgs.push(data);
      paintMessages();
      const t = threads.find((x) => x.contact_id === current.contact_id);
      if (t) Object.assign(t, { last_body: data.body, last_at: data.created_at, last_from_me: true });
      threads.sort((a, b) => new Date(b.last_at || 0) - new Date(a.last_at || 0));
      paintThreads();
      body.focus();
    });
  }

  function showPlaceholder() {
    mount(paneEl, html`<div class="pane-empty">${icon('chat')}<h2>Escolha uma conversa</h2><p>Selecione um contacto à esquerda para ver as mensagens e enviar ficheiros.</p></div>`);
  }

  // eventos
  el.addEventListener('click', (ev) => {
    const c = ev.target.closest('[data-contact]');
    if (c) return openContact(c.dataset.contact);
    if (ev.target.closest('[data-back]')) {
      current = null;
      chatEl.classList.remove('has-open');
      history.replaceState(null, '', '#/mensagens');
      paintThreads();
      return showPlaceholder();
    }
    const o = ev.target.closest('[data-open]');
    if (o) openFile(o.dataset.open);
  });
  qEl.addEventListener('input', paintThreads);

  const onNew = (e) => {
    const m = e.detail;
    const t = threads.find((x) => x.contact_id === m.sender_id);
    if (t) Object.assign(t, { last_body: m.body, last_at: m.created_at, last_from_me: false, unread: Number(t.unread || 0) + 1 });
    else loadThreads().then(paintThreads).catch(() => {});
    threads.sort((a, b) => new Date(b.last_at || 0) - new Date(a.last_at || 0));
    if (current && m.sender_id === current.contact_id && !msgs.some((x) => x.id === m.id)) {
      msgs.push(m);
      paintMessages();
      markRead();
    } else paintThreads();
  };
  const onRead = (e) => {
    const m = msgs.find((x) => x.id === e.detail.id);
    if (!m || !e.detail.read_at) return;
    m.read_at = e.detail.read_at;
    const r = paneEl.querySelector(`[data-id="${m.id}"] .msg-read`);
    if (r) {
      r.textContent = 'Lida';
      r.dataset.read = '1';
    }
  };
  window.addEventListener('academy:message', onNew);
  window.addEventListener('academy:message-read', onRead);
  onLeave(() => {
    window.removeEventListener('academy:message', onNew);
    window.removeEventListener('academy:message-read', onRead);
  });

  paintThreads();
  const wanted = hashParams().get('c');
  if (wanted && threads.some((t) => t.contact_id === wanted)) openContact(wanted);
  else if (threads.length && matchMedia('(min-width: 801px)').matches && threads[0].last_at) openContact(threads[0].contact_id);
  else showPlaceholder();
}

export { empty };
