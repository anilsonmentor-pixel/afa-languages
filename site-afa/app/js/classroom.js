// Sala de aula online: aulas do dia, videochamada (Google Meet, Zoom ou Jitsi, abre num
// separador novo), conversa da turma em tempo real, partilha de materiais e presenças.
import { supabase } from './supabase.js';
import { html, mount } from './html.js';
import { friendlyError, label, dateTime } from './format.js';
import { toast, loading, empty, errorBox, icon, pill } from './ui.js';
import { shake, confetti } from './fx.js';
import { openFile } from './files.js';
import { onLeave, hashParams } from './lifecycle.js';

const MIN = 60000;

// Estado de uma aula num dado momento: 'live' | 'soon' | 'today' | 'next' | 'ended'
export function lessonState(l, now = Date.now()) {
  const s = l.starts_at ? new Date(l.starts_at).getTime() : null;
  const e = l.ends_at ? new Date(l.ends_at).getTime() : s ? s + 90 * MIN : null;
  if (l.live_started_at && !l.live_ended_at) return 'live';
  if (l.live_ended_at && (!s || new Date(l.live_ended_at).getTime() >= s - 60 * MIN)) return 'ended';
  if (s && now >= s && now <= e) return 'live';
  if (e && now > e) return 'ended';
  if (s && s - now <= 15 * MIN) return 'soon';
  if (s && new Date(s).toDateString() === new Date(now).toDateString()) return 'today';
  return 'next';
}

export function countdown(iso, now = Date.now()) {
  const ms = new Date(iso).getTime() - now;
  if (!Number.isFinite(ms)) return '';
  if (ms <= 0) return 'agora';
  const m = Math.round(ms / MIN);
  if (m < 60) return `em ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `em ${h} h ${String(m % 60).padStart(2, '0')} min`;
  const d = Math.round(h / 24);
  return `em ${d} ${d === 1 ? 'dia' : 'dias'}`;
}

export function jitsiRoom(courseName, now = new Date()) {
  const slug = String(courseName || 'Aula')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '')
    .slice(0, 24);
  const rnd = Math.random().toString(36).slice(2, 8);
  return `https://meet.jit.si/AnilsonFluent-${slug}-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${rnd}`;
}

export function meetingKind(url) {
  if (!url) return '';
  if (/meet\.google\.com/i.test(url)) return 'Google Meet';
  if (/zoom\.us/i.test(url)) return 'Zoom';
  if (/jit\.si|jitsi/i.test(url)) return 'Jitsi Meet';
  if (/teams\.microsoft|teams\.live/i.test(url)) return 'Microsoft Teams';
  return 'Videochamada';
}

const STATE_PILL = {
  live: ['live', 'Em direto'],
  soon: ['soon', 'Vai começar'],
  today: ['today', 'Hoje'],
  next: ['next', 'Próxima'],
  ended: ['off', 'Terminada'],
};

export async function classroomPage(el, ctx) {
  const me = ctx.user.id;
  const staff = ctx.role === 'admin' || ctx.role === 'teacher';
  mount(el, html`<h1 id="page-title" tabindex="-1">Sala de aula</h1>${loading()}`);
  let lessons = [];
  let current = null;
  let chatRows = [];
  let mats = [];
  let chan = null;
  let tick = null;

  async function loadLessons() {
    const from = new Date(Date.now() - 2 * 86400000).toISOString();
    const to = new Date(Date.now() + 21 * 86400000).toISOString();
    const { data, error } = await supabase
      .from('lessons')
      .select('*, course:courses!lessons_course_id_fkey(id, name, modality), teacher:profiles!lessons_teacher_id_fkey(full_name)')
      .or(`and(starts_at.gte.${from},starts_at.lte.${to}),and(live_started_at.not.is.null,live_ended_at.is.null)`)
      .order('starts_at', { ascending: true })
      .limit(120);
    if (error) throw error;
    lessons = data || [];
  }
  try {
    await loadLessons();
  } catch (e) {
    mount(el, html`<h1 id="page-title" tabindex="-1">Sala de aula</h1>${errorBox(friendlyError(e))}`);
    return;
  }

  mount(
    el,
    html`<div class="page-head"><h1 id="page-title" tabindex="-1">Sala de aula</h1>${ctx.role === 'admin' ? html`<a class="btn" href="#/aulas">${icon('calendar')} Agendar aulas</a>` : ''}</div>
<p class="intro">${staff
      ? 'Abra a videochamada, inicie a aula, partilhe materiais e acompanhe as presenças. A conversa da turma fica guardada.'
      : 'Entre nas suas aulas online, converse com a turma e abra os materiais partilhados pelo professor. A presença é registada quando entra.'}</p>
<div class="room">
  <aside class="room-list" aria-label="Aulas"><div id="lesson-list"></div></aside>
  <section class="room-main" id="room-main"></section>
</div>`
  );
  const listEl = el.querySelector('#lesson-list');
  const mainEl = el.querySelector('#room-main');

  const canRun = (l) => ctx.role === 'admin' || (ctx.role === 'teacher' && l.teacher_id === me);

  function paintList() {
    if (!lessons.length) {
      return mount(listEl, empty(staff ? 'Não há aulas agendadas para as próximas semanas. Crie aulas na página Aulas.' : 'Ainda não há aulas agendadas para os seus cursos.'));
    }
    const groups = { live: [], soon: [], today: [], next: [], ended: [] };
    lessons.forEach((l) => groups[lessonState(l)].push(l));
    groups.ended.reverse();
    const titles = { live: 'A decorrer', soon: 'A começar', today: 'Mais tarde hoje', next: 'Próximas aulas', ended: 'Aulas recentes' };
    mount(
      listEl,
      html`${Object.entries(groups)
        .filter(([, v]) => v.length)
        .map(([k, v]) => html`<h2 class="room-group">${titles[k]}</h2><ul class="lesson-cards">${v.map((l) => {
          const st = lessonState(l);
          return html`<li><button type="button" class="lesson-card st-${st} ${current?.id === l.id ? 'is-active' : ''}" data-lesson="${l.id}">
  <span class="lc-time"><b>${l.starts_at ? new Date(l.starts_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '--:--'}</b><small>${l.starts_at ? new Date(l.starts_at).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' }) : ''}</small></span>
  <span class="lc-body"><strong>${l.title}</strong><small>${l.course?.name || 'Curso'}${l.course?.modality ? ` · ${l.course.modality}` : ''}</small></span>
  ${pill(STATE_PILL[st][0], st === 'soon' || st === 'next' || st === 'today' ? countdown(l.starts_at) : STATE_PILL[st][1])}
</button></li>`;
        })}</ul>`)}`
    );
  }

  function paintMain() {
    const l = current;
    if (!l) {
      return mount(mainEl, html`<div class="pane-empty">${icon('video')}<h2>Escolha uma aula</h2><p>As aulas a decorrer aparecem primeiro.</p></div>`);
    }
    const st = lessonState(l);
    const run = canRun(l);
    mount(
      mainEl,
      html`<div class="stage st-${st}">
  <div class="stage-top">
    ${pill(STATE_PILL[st][0], STATE_PILL[st][1])}
    <span class="stage-when">${dateTime(l.starts_at)}${l.ends_at ? ` – ${new Date(l.ends_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
  </div>
  <h2>${l.title}</h2>
  <p class="stage-sub">${l.course?.name || ''}${l.teacher?.full_name ? ` · Professor: ${l.teacher.full_name}` : ''}</p>
  ${l.description ? html`<p class="stage-desc">${l.description}</p>` : ''}
  <div class="stage-live" aria-hidden="true">${st === 'live' ? html`<span class="live-dot"></span> Aula em direto` : st === 'ended' ? 'Aula terminada' : html`Começa <b id="cd">${countdown(l.starts_at)}</b>`}</div>
  <div class="stage-actions">
    ${l.meeting_url
      ? html`<button type="button" class="btn btn-primary btn-lg" data-join>${icon('video')} Entrar na videochamada</button><span class="stage-kind">${meetingKind(l.meeting_url)} · abre num separador novo</span>`
      : html`<p class="stage-nolink">${run ? 'Esta aula ainda não tem ligação de videochamada. Crie uma sala ou cole a ligação do Google Meet ou Zoom abaixo.' : 'O professor ainda não colocou a ligação da videochamada. Esta página atualiza sozinha.'}</p>`}
  </div>
  ${run
    ? html`<details class="stage-setup" ${l.meeting_url ? '' : 'open'}><summary>Configurar videochamada</summary>
  <form id="link-form" class="link-form" novalidate>
    <label for="link-in">Ligação (Google Meet, Zoom, Teams ou Jitsi)</label>
    <div class="link-row"><input id="link-in" type="url" inputmode="url" placeholder="https://meet.google.com/abc-defg-hij" value="${l.meeting_url || ''}"><button type="submit" class="btn">Guardar</button></div>
    <p class="hint">Recomendado: Google Meet (sem limite de 5 minutos). Ou <button type="button" class="linklike" data-jitsi>criar uma sala Jitsi automaticamente</button>.</p>
  </form></details>
  <div class="stage-run">${l.live_started_at && !l.live_ended_at
      ? html`<button type="button" class="btn btn-danger" data-live="0">Terminar aula</button>`
      : html`<button type="button" class="btn btn-success" data-live="1">${icon('video')} Iniciar aula agora</button>`}</div>`
    : ''}
</div>
<div class="room-grid">
  <section class="room-chat" aria-labelledby="rc-title">
    <header><h2 id="rc-title">${icon('chat')} Conversa da turma</h2><small>${l.course?.name || ''}</small></header>
    <ul class="msgs" id="rc-msgs"><li class="msgs-empty"><p>A carregar…</p></li></ul>
    <form class="composer" id="rc-form" novalidate>
      <div class="composer-row">
        ${staff ? html`<label class="sr-only" for="rc-mat">Partilhar material</label><select id="rc-mat" class="rc-mat"><option value="">Partilhar material…</option></select>` : ''}
        <label class="sr-only" for="rc-body">Mensagem para a turma</label>
        <textarea id="rc-body" rows="1" maxlength="1000" placeholder="Escreva para a turma…"></textarea>
        <button type="submit" class="btn btn-primary composer-send" aria-label="Enviar">${icon('send')}</button>
      </div>
    </form>
  </section>
  ${staff
    ? html`<section class="room-side" aria-labelledby="ra-title"><header><h2 id="ra-title">${icon('users')} Presenças</h2><button type="button" class="btn btn-small" data-att-refresh>Atualizar</button></header><div id="ra-list">${loading()}</div><a class="btn btn-small" href="#/presencas">Editar presenças e notas</a></section>`
    : html`<section class="room-side" aria-labelledby="rm-title"><header><h2 id="rm-title">${icon('folder')} Materiais do curso</h2></header><div id="rm-list">${loading()}</div></section>`}
</div>`
    );
    wireMain();
    loadChat();
    loadMaterials();
    if (staff) loadAttendance();
  }

  async function loadChat() {
    const box = mainEl.querySelector('#rc-msgs');
    const { data, error } = await supabase
      .from('class_messages')
      .select('*')
      .eq('course_id', current.course_id)
      .order('created_at', { ascending: false })
      .limit(150);
    if (!box.isConnected) return;
    if (error) return mount(box, html`<li>${errorBox(friendlyError(error))}</li>`);
    chatRows = (data || []).reverse();
    paintChat();
  }

  function paintChat() {
    const box = mainEl.querySelector('#rc-msgs');
    if (!box) return;
    if (!chatRows.length) return mount(box, html`<li class="msgs-empty">${icon('chat')}<p>Ainda não há mensagens nesta turma.</p></li>`);
    const matById = new Map(mats.map((m) => [m.id, m]));
    mount(
      box,
      html`${chatRows.map((m) => {
        const mine = m.sender_id === me;
        const mat = m.material_id ? matById.get(m.material_id) : null;
        return html`<li class="msg ${mine ? 'msg-me' : 'msg-them'}"><div class="msg-bubble">
  ${mine ? '' : html`<b class="msg-name">${m.sender_name || 'Participante'}${m.sender_role && m.sender_role !== 'student' ? html` <em>${label('user_type', m.sender_role)}</em>` : ''}</b>`}
  ${m.material_id
    ? html`<span class="att"><span class="att-ico" aria-hidden="true">${icon('folder')}</span><span class="att-meta"><b>${mat?.title || m.body.replace(/^Material: /, '')}</b><small>Material partilhado</small></span>${mat?.file_path ? html`<button type="button" class="btn btn-small" data-open="${mat.file_path}">${icon('download')} Abrir</button>` : ''}</span>`
    : html`<p>${m.body}</p>`}
  <span class="msg-meta">${new Date(m.created_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}</span></div></li>`;
      })}`
    );
    box.scrollTop = box.scrollHeight;
  }

  async function loadMaterials() {
    const { data } = await supabase
      .from('materials')
      .select('id, title, file_path, file_type, is_published, course_id')
      .eq('course_id', current.course_id)
      .order('created_at', { ascending: false })
      .limit(100);
    mats = data || [];
    const sel = mainEl.querySelector('#rc-mat');
    if (sel) {
      const usable = mats.filter((m) => m.file_path && (ctx.role === 'admin' || m.is_published));
      mount(sel, html`<option value="">${usable.length ? 'Partilhar material…' : 'Sem materiais'}</option>${usable.map((m) => html`<option value="${m.id}">${m.title}${m.is_published ? '' : ' (será publicado)'}</option>`)}`);
    }
    const list = mainEl.querySelector('#rm-list');
    if (list) {
      const pub = mats.filter((m) => m.file_path);
      mount(list, pub.length
        ? html`<ul class="mini-files">${pub.map((m) => html`<li><span>${icon('file')}${m.title}</span><button type="button" class="btn btn-small" data-open="${m.file_path}">Abrir</button></li>`)}</ul>`
        : empty('O professor ainda não publicou materiais.'));
    }
    if (chatRows.length) paintChat();
  }

  async function loadAttendance() {
    const box = mainEl.querySelector('#ra-list');
    if (!box) return;
    const [enr, att] = await Promise.all([
      supabase.from('enrollments').select('student_id, student:profiles!enrollments_student_id_fkey(full_name)').eq('course_id', current.course_id).in('status', ['active', 'completed', 'pending']),
      supabase.from('attendance').select('student_id, status, created_at').eq('lesson_id', current.id),
    ]);
    if (!box.isConnected) return;
    if (enr.error || att.error) return mount(box, errorBox(friendlyError(enr.error || att.error)));
    const by = new Map((att.data || []).map((a) => [a.student_id, a]));
    const seen = new Set();
    const rows = (enr.data || []).filter((s) => !seen.has(s.student_id) && seen.add(s.student_id));
    const present = rows.filter((s) => ['present', 'late'].includes(by.get(s.student_id)?.status)).length;
    mount(
      box,
      rows.length
        ? html`<p class="att-sum"><b>${present}</b> de ${rows.length} alunos entraram</p><ul class="att-list">${rows.map((s) => {
            const a = by.get(s.student_id);
            return html`<li><span class="chat-avatar sm" aria-hidden="true">${(s.student?.full_name || '?').trim()[0] || '?'}</span><span>${s.student?.full_name || 'Aluno'}</span>${pill(a?.status || 'pending', label('attendance', a?.status || 'pending'))}</li>`;
          })}</ul>`
        : empty('Ainda não há alunos inscritos neste curso.')
    );
  }

  function wireMain() {
    const l = current;
    mainEl.querySelector('[data-join]')?.addEventListener('click', async () => {
      const w = window.open('about:blank', '_blank');
      if (ctx.role === 'student') {
        const { data, error } = await supabase.rpc('join_lesson', { p_lesson: l.id });
        if (!error && (data === 'present' || data === 'late')) toast(data === 'late' ? 'Presença registada (com atraso).' : 'Presença registada. Boa aula.', 'success');
      }
      if (w) {
        w.opener = null;
        w.location.href = l.meeting_url;
      } else location.assign(l.meeting_url);
    });
    const form = mainEl.querySelector('#link-form');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const v = form.querySelector('#link-in').value.trim();
      if (v && !/^https:\/\/\S+\.\S+/.test(v)) {
        toast('A ligação tem de começar por https://', 'error');
        return shake(form);
      }
      await saveLink(v);
    });
    mainEl.querySelector('[data-jitsi]')?.addEventListener('click', () => saveLink(jitsiRoom(l.course?.name)));
    mainEl.querySelector('[data-live]')?.addEventListener('click', async (ev) => {
      const live = ev.currentTarget.dataset.live === '1';
      const b = ev.currentTarget;
      b.disabled = true;
      const { error } = await supabase.rpc('set_lesson_live', { p_lesson: l.id, p_live: live });
      b.disabled = false;
      if (error) return toast(friendlyError(error), 'error');
      Object.assign(l, live ? { live_started_at: new Date().toISOString(), live_ended_at: null } : { live_ended_at: new Date().toISOString() });
      if (live) {
        toast('Aula iniciada. Os alunos já veem que está em direto.', 'success');
        confetti(b);
        await supabase.from('class_messages').insert({ course_id: l.course_id, body: `A aula "${l.title}" começou. Entrem pela sala de aula.`.slice(0, 1000) });
      } else toast('Aula terminada.', 'success');
      paintList();
      paintMain();
    });
    mainEl.querySelector('[data-att-refresh]')?.addEventListener('click', loadAttendance);

    const cform = mainEl.querySelector('#rc-form');
    const body = cform.querySelector('#rc-body');
    const sel = cform.querySelector('#rc-mat');
    body.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        cform.requestSubmit();
      }
    });
    cform.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const text = body.value.trim();
      const matId = sel?.value || '';
      if (!text && !matId) return shake(cform);
      const btn = cform.querySelector('.composer-send');
      btn.disabled = true;
      if (matId) {
        const m = mats.find((x) => x.id === matId);
        if (m && !m.is_published && ctx.role === 'admin') {
          const up = await supabase.from('materials').update({ is_published: true }).eq('id', m.id).select('id');
          if (!up.error && up.data?.length) m.is_published = true;
        }
        const { error } = await supabase.from('class_messages').insert({ course_id: current.course_id, body: `Material: ${m?.title || 'ficheiro'}`.slice(0, 1000), material_id: matId });
        if (error) toast(friendlyError(error), 'error');
        sel.value = '';
      }
      if (text) {
        const { error } = await supabase.from('class_messages').insert({ course_id: current.course_id, body: text });
        if (error) {
          btn.disabled = false;
          return toast(friendlyError(error), 'error');
        }
        body.value = '';
      }
      btn.disabled = false;
      body.focus();
    });
  }

  async function saveLink(url) {
    const { error } = await supabase.rpc('set_lesson_meeting', { p_lesson: current.id, p_url: url || null });
    if (error) return toast(error.message?.includes('invalid_url') ? 'Ligação inválida. Use um endereço https://' : friendlyError(error), 'error');
    current.meeting_url = url || null;
    toast(url ? 'Ligação da videochamada guardada.' : 'Ligação removida.', 'success');
    paintMain();
  }

  function subscribe() {
    if (chan) supabase.removeChannel(chan);
    if (!current) return;
    const l = current;
    chan = supabase
      .channel(`room-${l.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'class_messages', filter: `course_id=eq.${l.course_id}` }, (p) => {
        if (current?.id !== l.id || chatRows.some((x) => x.id === p.new.id)) return;
        chatRows.push(p.new);
        if (p.new.material_id && !mats.some((m) => m.id === p.new.material_id)) loadMaterials();
        else paintChat();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lessons', filter: `id=eq.${l.id}` }, (p) => {
        if (current?.id !== l.id) return;
        const before = lessonState(l) + (l.meeting_url || '');
        Object.assign(l, { meeting_url: p.new.meeting_url, live_started_at: p.new.live_started_at, live_ended_at: p.new.live_ended_at, starts_at: p.new.starts_at, ends_at: p.new.ends_at, title: p.new.title });
        if (lessonState(l) + (l.meeting_url || '') !== before) {
          if (lessonState(l) === 'live' && !staff) toast('A aula começou.', 'success');
          paintList();
          paintMain();
        }
      })
      .subscribe();
  }

  function select(id) {
    const l = lessons.find((x) => x.id === id);
    if (!l) return;
    current = l;
    history.replaceState(null, '', `#/sala?aula=${id}`);
    paintList();
    paintMain();
    subscribe();
    if (matchMedia('(max-width: 800px)').matches) mainEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  listEl.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-lesson]');
    if (b) select(b.dataset.lesson);
  });
  mainEl.addEventListener('click', (ev) => {
    const o = ev.target.closest('[data-open]');
    if (o) openFile(o.dataset.open);
  });

  tick = setInterval(() => {
    paintList();
    const cd = mainEl.querySelector('#cd');
    if (current && cd) {
      const st = lessonState(current);
      if (st === 'live' || st === 'ended') paintMain();
      else cd.textContent = countdown(current.starts_at);
    }
  }, 30000);
  onLeave(() => {
    clearInterval(tick);
    if (chan) supabase.removeChannel(chan);
  });

  paintList();
  const wanted = hashParams().get('aula');
  const order = ['live', 'soon', 'today', 'next', 'ended'];
  const first = wanted && lessons.find((l) => l.id === wanted)
    ? wanted
    : [...lessons].sort((a, b) => order.indexOf(lessonState(a)) - order.indexOf(lessonState(b)))[0]?.id;
  if (first) select(first);
  else paintMain();
}
