import { supabase } from './supabase.js';
import { html, raw, mount } from './html.js';
import { crudPage } from './crud.js';
import { money, dateTime, dateOnly, label, toOptions, friendlyError } from './format.js';
import { toast, loading, empty, errorBox, tile, pill } from './ui.js';
import { stagger } from './fx.js';
import { dashboardPage, performancePage } from './dashboard.js';
import { openFile } from './files.js';
import { messagesPage } from './chat.js';
import { classroomPage } from './classroom.js';
import { materialsHub } from './materials.js';
import { visitorsPage } from './visitors.js';
import { settingsPage } from './settings.js';
import { proofPage, communityPage, commsPage, libraryPage, exportPage, openProof } from './extras.js';
import { LOGIN_URL } from '../config.js';
import { AREAS, areasPage, areaFrame } from './areas.js';
import { BUSINESS_ROUTES } from './business.js';
import { SITE_ROUTES } from './site.js';
import { CLUB_ROUTES } from './club-admin.js';

const isAdmin = (ctx) => ctx.role === 'admin';
const dash = (v) => (v === null || v === undefined || v === '' ? '—' : v);

// ---------- carregadores de opções (listas de seleção) ----------
async function pick(query, toOpt) {
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(toOpt);
}
const optStudents = () =>
  pick(supabase.from('profiles').select('id, full_name').eq('user_type', 'student').order('full_name'), (p) => ({ value: p.id, label: p.full_name || '(sem nome)' }));
const optTeachers = () =>
  pick(supabase.from('profiles').select('id, full_name').in('user_type', ['teacher', 'admin']).order('full_name'), (p) => ({ value: p.id, label: p.full_name || '(sem nome)' }));
const optCourses = () =>
  pick(supabase.from('courses').select('id, name, language').order('name'), (c) => ({ value: c.id, label: `${c.name} (${c.language})` }));
const optEnrollments = () =>
  pick(
    supabase.from('enrollments').select('id, student:profiles!enrollments_student_id_fkey(full_name), course:courses!enrollments_course_id_fkey(name)').order('created_at', { ascending: false }).limit(500),
    (e) => ({ value: e.id, label: `${e.student?.full_name || '(sem nome)'} — ${e.course?.name || 'curso'}` })
  );

const MODALITIES = ['Presencial', 'Online', 'Híbrido'].map((v) => ({ value: v, label: v }));
const PAY_METHODS = ['Numerário', 'Transferência bancária', 'Multicaixa Express', 'Outro'].map((v) => ({ value: v, label: v }));
const FILE_TYPES = ['PDF', 'Documento', 'Apresentação', 'Áudio', 'Vídeo', 'Outro'].map((v) => ({ value: v, label: v }));

// ---------- páginas de listagem/gestão ----------
const profilesPage = crudPage({
  title: 'Alunos e utilizadores',
  table: 'profiles',
  select: '*',
  order: { column: 'created_at', ascending: false },
  intro: 'As contas são criadas no registo. Aqui pode corrigir os dados e definir o tipo de utilizador.',
  canCreate: false,
  canEdit: isAdmin,
  canDelete: isAdmin,
  deletable: (r, ctx) => r.id !== ctx.user.id,
  empty: 'Ainda não há utilizadores registados.',
  search: (r) => `${r.full_name} ${r.phone} ${r.location}`,
  filter: { label: 'Tipo', options: toOptions('user_type'), test: (r, v) => r.user_type === v },
  columns: [
    { label: 'Nome', cell: (r) => dash(r.full_name) },
    { label: 'Tipo', cell: (r) => label('user_type', r.user_type) },
    { label: 'Telefone', cell: (r) => dash(r.phone) },
    { label: 'Localidade', cell: (r) => dash(r.location) },
    { label: 'Registo', cell: (r) => dateTime(r.created_at) },
  ],
  fields: [
    { name: 'full_name', label: 'Nome completo', type: 'text', required: true, maxLength: 120 },
    { name: 'phone', label: 'Telefone', type: 'tel', maxLength: 30 },
    { name: 'location', label: 'Localidade', type: 'text', maxLength: 120 },
    { name: 'user_type', label: 'Tipo de utilizador', type: 'select', required: true, options: toOptions('user_type') },
  ],
  beforeSave: (v, row, ctx) => {
    if (row && row.id === ctx.user.id && v.user_type !== 'admin') {
      throw new Error('Não pode retirar a si próprio o perfil de administrador.');
    }
    return v;
  },
});

const coursesPage = crudPage({
  title: (ctx) => (ctx.role === 'admin' ? 'Cursos' : 'Cursos disponíveis'),
  table: 'courses',
  select: '*',
  order: { column: 'name', ascending: true },
  newLabel: 'Novo curso',
  canCreate: isAdmin,
  canEdit: isAdmin,
  canDelete: isAdmin,
  empty: 'Ainda não há cursos.',
  search: (r) => `${r.name} ${r.language} ${r.modality}`,
  filter: {
    label: 'Estado',
    options: [{ value: 'on', label: 'Ativos' }, { value: 'off', label: 'Inativos' }],
    test: (r, v) => (v === 'on' ? r.active : !r.active),
  },
  columns: [
    { label: 'Curso', cell: (r) => r.name },
    { label: 'Idioma', cell: (r) => r.language },
    { label: 'Modalidade', cell: (r) => dash(r.modality) },
    { label: 'Mensalidade', cell: (r) => money(r.tuition_amount) },
    { label: 'Inscrição', cell: (r) => money(r.registration_amount) },
    { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Ativo') : pill('off', 'Inativo')) },
  ],
  fields: [
    { name: 'name', label: 'Nome do curso', type: 'text', required: true, maxLength: 120 },
    { name: 'language', label: 'Idioma', type: 'text', required: true, maxLength: 60 },
    { name: 'modality', label: 'Modalidade', type: 'select', options: MODALITIES },
    { name: 'description', label: 'Descrição', type: 'textarea' },
    { name: 'tuition_amount', label: 'Mensalidade (AOA)', type: 'number', required: true, min: 0, default: 0 },
    { name: 'registration_amount', label: 'Taxa de inscrição (AOA)', type: 'number', required: true, min: 0, default: 0 },
    { name: 'active', label: 'Curso ativo', type: 'checkbox', default: true },
  ],
});

const ENR_SELECT = '*, student:profiles!enrollments_student_id_fkey(full_name), course:courses!enrollments_course_id_fkey(name, language)';
const enrollmentsPage = crudPage({
  title: (ctx) => (ctx.role === 'student' ? 'As minhas inscrições' : 'Inscrições'),
  table: 'enrollments',
  select: ENR_SELECT,
  order: { column: 'created_at', ascending: false },
  newLabel: 'Nova inscrição',
  canCreate: isAdmin,
  canEdit: isAdmin,
  canDelete: isAdmin,
  empty: 'Ainda não há inscrições.',
  search: (r) => `${r.student?.full_name} ${r.course?.name} ${r.notes}`,
  filter: { label: 'Estado', options: toOptions('enrollment'), test: (r, v) => r.status === v },
  columns: [
    { label: 'Aluno', cell: (r) => dash(r.student?.full_name) },
    { label: 'Curso', cell: (r) => dash(r.course?.name) },
    { label: 'Estado', cell: (r) => pill(r.status, label('enrollment', r.status)) },
    { label: 'Início', cell: (r) => dateOnly(r.start_date) },
    { label: 'Notas', cell: (r) => dash(r.notes) },
  ],
  fields: [
    { name: 'student_id', label: 'Aluno', type: 'select', required: true, createOnly: true, options: optStudents },
    { name: 'course_id', label: 'Curso', type: 'select', required: true, createOnly: true, options: optCourses },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: toOptions('enrollment'), default: 'pending' },
    { name: 'start_date', label: 'Data de início', type: 'date' },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ],
});

const PAY_SELECT =
  '*, enrollment:enrollments!payments_enrollment_id_fkey(student:profiles!enrollments_student_id_fkey(full_name), course:courses!enrollments_course_id_fkey(name))';
const paymentsPage = crudPage({
  title: (ctx) => (ctx.role === 'student' ? 'Os meus pagamentos' : 'Pagamentos'),
  table: 'payments',
  select: PAY_SELECT,
  order: { column: 'created_at', ascending: false },
  newLabel: 'Registar pagamento',
  intro: (ctx) =>
    ctx.role === 'admin'
      ? 'Registo manual de pagamentos (transferência, Multicaixa Express ou numerário). Não há cobrança automática.'
      : 'Consulte o estado e o histórico dos seus pagamentos.',
  canCreate: isAdmin,
  canEdit: isAdmin,
  canDelete: isAdmin,
  empty: 'Ainda não há pagamentos registados.',
  search: (r) => `${r.enrollment?.student?.full_name} ${r.enrollment?.course?.name} ${r.payment_method}`,
  filter: { label: 'Estado', options: toOptions('payment'), test: (r, v) => r.status === v },
  columns: [
    { label: 'Aluno', cell: (r) => dash(r.enrollment?.student?.full_name) },
    { label: 'Curso', cell: (r) => dash(r.enrollment?.course?.name) },
    { label: 'Valor', cell: (r) => money(r.amount, r.currency) },
    { label: 'Método', cell: (r) => dash(r.payment_method) },
    { label: 'Estado', cell: (r) => pill(r.status, label('payment', r.status)) },
    { label: 'Pago em', cell: (r) => dateTime(r.paid_at) },
    { label: 'Comprovativo', cell: (r) => (r.proof_file_path ? html`<button type="button" class="btn btn-small" data-proof="${r.id}">Ver</button>` : '—') },
  ],
  fields: [
    { name: 'enrollment_id', label: 'Inscrição (aluno — curso)', type: 'select', required: true, createOnly: true, options: optEnrollments },
    { name: 'amount', label: 'Valor', type: 'number', required: true, exclusiveMin: 0 },
    { name: 'currency', label: 'Moeda (3 letras)', type: 'text', required: true, maxLength: 3, default: 'AOA' },
    { name: 'payment_method', label: 'Método de pagamento', type: 'select', options: PAY_METHODS },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: toOptions('payment'), default: 'pending' },
    { name: 'paid_at', label: 'Data do pagamento', type: 'datetime' },
  ],
  beforeSave: (v) => {
    if (v.currency) v.currency = v.currency.toUpperCase();
    if (!/^[A-Z]{3}$/.test(v.currency || '')) throw new Error('A moeda deve ter 3 letras (ex.: AOA).');
    if (v.status === 'confirmed' && !v.paid_at) v.paid_at = new Date().toISOString();
    return v;
  },
});

const LESSON_SELECT = '*, course:courses!lessons_course_id_fkey(name), teacher:profiles!lessons_teacher_id_fkey(full_name)';
const lessonsPage = crudPage({
  title: (ctx) => (ctx.role === 'admin' ? 'Aulas' : 'As minhas aulas'),
  table: 'lessons',
  select: LESSON_SELECT,
  order: { column: 'starts_at', ascending: false },
  newLabel: 'Nova aula',
  canCreate: isAdmin,
  canEdit: isAdmin,
  canDelete: isAdmin,
  empty: 'Ainda não há aulas.',
  search: (r) => `${r.title} ${r.course?.name} ${r.teacher?.full_name}`,
  columns: [
    { label: 'Aula', cell: (r) => r.title },
    { label: 'Curso', cell: (r) => dash(r.course?.name) },
    { label: 'Professor', cell: (r) => dash(r.teacher?.full_name) },
    { label: 'Início', cell: (r) => dateTime(r.starts_at) },
    { label: 'Fim', cell: (r) => dateTime(r.ends_at) },
    {
      label: 'Ligação',
      cell: (r) => (r.meeting_url && /^https?:\/\//i.test(r.meeting_url) ? html`<a href="${r.meeting_url}" target="_blank" rel="noopener noreferrer">Entrar</a>` : '—'),
    },
  ],
  fields: [
    { name: 'course_id', label: 'Curso', type: 'select', required: true, options: optCourses },
    { name: 'title', label: 'Título', type: 'text', required: true, maxLength: 160 },
    { name: 'description', label: 'Descrição', type: 'textarea' },
    { name: 'starts_at', label: 'Início', type: 'datetime' },
    { name: 'ends_at', label: 'Fim', type: 'datetime' },
    { name: 'meeting_url', label: 'Ligação da aula online', type: 'url' },
    { name: 'teacher_id', label: 'Professor', type: 'select', options: optTeachers },
  ],
  beforeSave: (v) => {
    if (v.starts_at && v.ends_at && new Date(v.ends_at) <= new Date(v.starts_at)) {
      throw new Error('O fim da aula tem de ser posterior ao início.');
    }
    return v;
  },
});

const FORM_LABEL = { inscricao: 'Ficha de inscrição', atendimento: 'Pedido de atendimento' };
const leadsPage = crudPage({
  title: 'Leads e conversões',
  table: 'leads',
  select: '*, profile:profiles!leads_profile_id_fkey(full_name)',
  order: { column: 'created_at', ascending: false },
  newLabel: 'Novo lead',
  intro: 'Quem preenche um formulário do site entra aqui automaticamente como lead. Quando cria conta na Área do aluno com o mesmo email ou telefone, passa a "Inscrito" e fica ligado ao aluno. Nenhuma mensagem é enviada automaticamente.',
  canCreate: isAdmin,
  canEdit: isAdmin,
  canDelete: isAdmin,
  empty: 'Ainda não há leads.',
  search: (r) => `${r.full_name} ${r.phone} ${r.email} ${r.source} ${r.interested_course} ${r.modality}`,
  filter: { label: 'Estado', options: toOptions('lead'), test: (r, v) => r.status === v },
  columns: [
    { label: 'Nome', cell: (r) => html`<b>${r.full_name}</b>${r.email ? html`<br><small class="muted">${r.email}</small>` : ''}` },
    { label: 'Telefone', cell: (r) => dash(r.phone) },
    { label: 'Origem', cell: (r) => html`${dash(r.source)}${r.form ? html`<br><small class="muted">${FORM_LABEL[r.form] || r.form}</small>` : ''}` },
    { label: 'Interesse', cell: (r) => html`${dash(r.interested_course)}${r.modality ? html`<br><small class="muted">${r.modality}</small>` : ''}` },
    { label: 'Estado', cell: (r) => pill(r.status, label('lead', r.status)) },
    { label: 'Entrada', cell: (r) => dateTime(r.created_at) },
    {
      label: 'Conversão',
      cell: (r) =>
        r.profile_id
          ? html`<span class="lead-acts">${pill('ok', 'Aluno com conta')}<a class="btn btn-small" href="#/mensagens?c=${r.profile_id}">Conversar</a><button type="button" class="btn btn-small" data-lead-enroll="${r.id}">Inscrever no curso</button></span>`
          : html`<span class="lead-acts">${r.phone ? html`<button type="button" class="btn btn-small btn-success" data-lead-invite="${r.id}">Convidar (WhatsApp)</button>` : ''}</span>`,
    },
  ],
  fields: [
    { name: 'full_name', label: 'Nome', type: 'text', required: true, maxLength: 120 },
    { name: 'phone', label: 'Telefone', type: 'tel', maxLength: 30 },
    { name: 'email', label: 'Email', type: 'email', maxLength: 160 },
    { name: 'source', label: 'Origem (ex.: WhatsApp, indicação)', type: 'text', maxLength: 80 },
    { name: 'interested_course', label: 'Curso de interesse', type: 'text', maxLength: 120 },
    { name: 'modality', label: 'Modalidade', type: 'select', options: MODALITIES },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: toOptions('lead'), default: 'new' },
    { name: 'follow_up_at', label: 'Próximo contacto', type: 'datetime' },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ],
});

// Número para wa.me: só dígitos; números angolanos de 9 dígitos ganham o indicativo 244.
export function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9 && d.startsWith('9')) d = `244${d}`;
  return d.length >= 9 ? d : '';
}

export function signupLink(lead, base = typeof location !== 'undefined' ? location.href : 'https://example.com/app/') {
  const u = new URL(LOGIN_URL, base);
  const q = new URLSearchParams();
  if (lead.full_name) q.set('nome', lead.full_name);
  if (lead.email) q.set('email', lead.email);
  if (lead.phone) q.set('telefone', lead.phone);
  u.hash = `criar?${q.toString()}`;
  return u.href;
}

async function leadAction(ev) {
  const inv = ev.target.closest('[data-lead-invite]');
  const enr = ev.target.closest('[data-lead-enroll]');
  if (!inv && !enr) return;
  const id = (inv || enr).dataset.leadInvite || (inv || enr).dataset.leadEnroll;
  const { data: lead, error } = await supabase.from('leads').select('*').eq('id', id).maybeSingle();
  if (error || !lead) return toast(error ? friendlyError(error) : 'Lead não encontrado.', 'error');
  if (inv) {
    const n = waNumber(lead.phone);
    if (!n) return toast('Este número de telefone não parece válido para WhatsApp.', 'error');
    const first = String(lead.full_name || '').trim().split(/\s+/)[0] || '';
    const text = `Olá ${first}, obrigado pelo interesse na Anilson Fluent Academy. Para concluir a inscrição e aceder às aulas online, crie a sua conta de aluno aqui: ${signupLink(lead)}`;
    window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    if (lead.status === 'new') await supabase.from('leads').update({ status: 'contacted', updated_at: new Date().toISOString() }).eq('id', lead.id);
    return;
  }
  // Inscrever o aluno (conta já ligada) no curso de interesse
  const { data: courses } = await supabase.from('courses').select('id, name, language, modality, active').eq('active', true);
  const wantLang = String(lead.interested_course || '').toLowerCase();
  const c = (courses || [])
    .filter((x) => wantLang.includes(String(x.language || '').toLowerCase().split(' ')[0]))
    .sort((a, b) => Number(String(b.modality).toLowerCase() === String(lead.modality).toLowerCase()) - Number(String(a.modality).toLowerCase() === String(lead.modality).toLowerCase()))[0];
  if (!c) return toast('Não encontrei um curso ativo para este interesse. Crie a inscrição na página Inscrições.', 'error');
  const { data: existing } = await supabase.from('enrollments').select('id, status').eq('student_id', lead.profile_id).eq('course_id', c.id).limit(1);
  if (existing?.length) {
    toast(`Este aluno já tem inscrição em ${c.name} (${label('enrollment', existing[0].status)}).`, 'info');
    location.hash = '#/inscricoes';
    return;
  }
  const ins = await supabase.from('enrollments').insert({ student_id: lead.profile_id, course_id: c.id, status: 'pending', notes: `Criada a partir do lead (${lead.modality || c.modality || 'modalidade por definir'})` }).select('id');
  if (ins.error) return toast(friendlyError(ins.error), 'error');
  await supabase.from('leads').update({ status: 'enrolled', converted_at: lead.converted_at || new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', lead.id);
  toast(`Inscrição pendente criada em ${c.name}${c.modality ? ` (${c.modality})` : ''}. Ative-a quando confirmar o pagamento.`, 'success');
  location.hash = '#/inscricoes';
}

// ---------- registo de presenças (administrador e professor) ----------
async function attendancePage(el, ctx) {
  mount(el, html`<h1 id="page-title" tabindex="-1">Presenças</h1>${loading()}`);
  let lessons;
  try {
    const { data, error } = await supabase
      .from('lessons')
      .select('id, title, starts_at, course_id, course:courses!lessons_course_id_fkey(name)')
      .order('starts_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    lessons = data || [];
  } catch (e) {
    mount(el, html`<h1 id="page-title" tabindex="-1">Presenças</h1>${errorBox(friendlyError(e))}`);
    return;
  }
  if (!lessons.length) {
    mount(el, html`<h1 id="page-title" tabindex="-1">Presenças</h1>${empty('Não há aulas disponíveis para registar presenças.')}`);
    return;
  }
  mount(
    el,
    html`<h1 id="page-title" tabindex="-1">Presenças</h1>
<div class="toolbar"><label for="lesson-sel">Aula</label>
<select id="lesson-sel"><option value="" disabled selected>Selecione uma aula…</option>${lessons.map((l) => html`<option value="${l.id}">${dateTime(l.starts_at)} — ${l.title} (${dash(l.course?.name)})</option>`)}</select></div>
<div id="att-area">${empty('Selecione uma aula para ver os alunos inscritos.')}</div>`
  );
  const area = el.querySelector('#att-area');
  const sel = el.querySelector('#lesson-sel');

  sel.addEventListener('change', async () => {
    const lesson = lessons.find((l) => l.id === sel.value);
    if (!lesson) return;
    mount(area, loading());
    try {
      const [enr, att] = await Promise.all([
        supabase
          .from('enrollments')
          .select('student_id, student:profiles!enrollments_student_id_fkey(full_name)')
          .eq('course_id', lesson.course_id)
          .in('status', ['active', 'completed']),
        supabase.from('attendance').select('*').eq('lesson_id', lesson.id),
      ]);
      if (enr.error) throw enr.error;
      if (att.error) throw att.error;
      const byStudent = new Map((att.data || []).map((a) => [a.student_id, a]));
      const students = enr.data || [];
      if (!students.length) {
        mount(area, empty('Não há alunos com inscrição ativa neste curso.'));
        return;
      }
      mount(
        area,
        html`<form id="att-form" novalidate><div class="table-wrap"><table class="table"><thead><tr><th scope="col">Aluno</th><th scope="col">Estado</th><th scope="col">Nota (0–100)</th><th scope="col">Observações</th></tr></thead><tbody>${students.map((s) => {
          const a = byStudent.get(s.student_id);
          const cur = a?.status || 'pending';
          return html`<tr data-student="${s.student_id}" data-att="${a?.id || ''}"><td data-label="Aluno">${dash(s.student?.full_name)}</td>
<td data-label="Estado"><label class="sr-only" for="st-${s.student_id}">Estado de ${s.student?.full_name}</label><select id="st-${s.student_id}" name="status">${toOptions('attendance').map((o) => html`<option value="${o.value}" ${o.value === cur ? raw('selected') : ''}>${o.label}</option>`)}</select></td>
<td data-label="Nota"><label class="sr-only" for="sc-${s.student_id}">Nota de ${s.student?.full_name}</label><input id="sc-${s.student_id}" name="score" type="number" min="0" max="100" step="any" value="${a?.score ?? ''}"></td>
<td data-label="Observações"><label class="sr-only" for="nt-${s.student_id}">Observações sobre ${s.student?.full_name}</label><input id="nt-${s.student_id}" name="notes" type="text" maxlength="300" value="${a?.notes ?? ''}"></td></tr>`;
        })}</tbody></table></div><p class="form-error" id="att-error" role="alert"></p><div class="actions"><button type="submit" class="btn btn-primary">Guardar presenças</button></div></form>`
      );
      const form = area.querySelector('#att-form');
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const errLine = form.querySelector('#att-error');
        errLine.textContent = '';
        const jobs = [];
        for (const tr of form.querySelectorAll('tbody tr')) {
          const status = tr.querySelector('[name="status"]').value;
          const scoreRaw = tr.querySelector('[name="score"]').value.trim();
          const notes = tr.querySelector('[name="notes"]').value.trim() || null;
          const score = scoreRaw === '' ? null : Number(scoreRaw);
          if (score !== null && (!Number.isFinite(score) || score < 0 || score > 100)) {
            errLine.textContent = 'As notas têm de estar entre 0 e 100.';
            tr.querySelector('[name="score"]').focus();
            return;
          }
          const attId = tr.dataset.att;
          const payload = { status, score, notes };
          if (attId) jobs.push(supabase.from('attendance').update(payload).eq('id', attId).select('id'));
          else if (status !== 'pending' || score !== null || notes) {
            jobs.push(supabase.from('attendance').insert({ ...payload, lesson_id: lesson.id, student_id: tr.dataset.student }).select('id'));
          }
        }
        const btn = form.querySelector('[type="submit"]');
        btn.disabled = true;
        const results = await Promise.all(jobs);
        btn.disabled = false;
        const failed = results.find((r) => r.error || !r.data?.length);
        if (failed) {
          errLine.textContent = failed.error ? friendlyError(failed.error) : 'Algum registo não foi guardado (sem permissão).';
          return;
        }
        toast('Presenças guardadas.', 'success');
        sel.dispatchEvent(new Event('change'));
      });
    } catch (e) {
      mount(area, errorBox(friendlyError(e)));
    }
  });
}

// ---------- rotas ----------
export const ROUTES = [
  { path: 'inicio', icon: 'home', title: 'Início', roles: ['admin', 'teacher', 'student'], render: dashboardPage },
  { path: 'sala', icon: 'video', title: 'Sala de aula', roles: ['admin', 'teacher', 'student'], render: classroomPage },
  { path: 'mensagens', icon: 'chat', title: 'Conversas', roles: ['admin', 'teacher', 'student'], render: messagesPage, badge: 'unread' },
  { path: 'alunos', icon: 'users', title: 'Alunos', roles: ['admin'], render: profilesPage },
  { path: 'cursos', icon: 'book', title: 'Cursos', roles: ['admin', 'student', 'teacher'], render: coursesPage },
  { path: 'inscricoes', icon: 'clipboard', title: 'Inscrições', roles: ['admin', 'student', 'teacher'], render: enrollmentsPage },
  { path: 'aulas', icon: 'calendar', title: 'Aulas', roles: ['admin', 'teacher', 'student'], render: lessonsPage },
  { path: 'presencas', icon: 'check', title: 'Presenças', roles: ['admin', 'teacher'], render: attendancePage },
  { path: 'desempenho', icon: 'chart', title: 'Desempenho', roles: ['student'], render: performancePage },
  { path: 'pagamentos', icon: 'card', title: 'Pagamentos', roles: ['admin', 'student'], render: paymentsPage },
  { path: 'comprovativo', icon: 'upload', title: 'Enviar comprovativo', roles: ['student'], render: proofPage },
  { path: 'comunidade', icon: 'users', title: 'AFA Community', roles: ['admin', 'teacher', 'student'], render: communityPage },
  { path: 'biblioteca', icon: 'bag', title: 'Biblioteca AFA Store', roles: ['admin', 'student'], render: libraryPage },
  { path: 'comunicacao', icon: 'send', title: 'Comunicação', roles: ['admin'], render: commsPage },
  { path: 'exportar', icon: 'download', title: 'Exportar (Excel)', roles: ['admin', 'teacher'], render: exportPage },
  { path: 'materiais', icon: 'folder', title: 'Materiais', roles: ['admin', 'teacher', 'student'], render: materialsHub },
  { path: 'leads', icon: 'target', title: 'Leads', roles: ['admin'], render: leadsPage },
  { path: 'visitantes', icon: 'eye', title: 'Visitantes', roles: ['admin'], render: visitorsPage },
  { path: 'definicoes', icon: 'cog', title: 'Definições', roles: ['admin'], render: settingsPage },
  // Áreas integradas da Academia (abertas dentro do software, grupo próprio no menu)
  { path: 'areas', icon: 'grid', title: 'Todas as áreas', roles: ['admin', 'teacher', 'student'], render: areasPage, group: 'Áreas da Academia' },
  ...SITE_ROUTES,
  ...CLUB_ROUTES,
  ...BUSINESS_ROUTES,
  ...AREAS.map((a) => ({ path: a.path, icon: a.icon, title: a.title, roles: a.roles, render: areaFrame(a), group: 'Áreas da Academia', frame: true })),
];

export const routesFor = (role) => ROUTES.filter((r) => r.roles.includes(role));

// Botão "Abrir" na lista de materiais (ficheiro privado, ligação temporária).
if (typeof document !== 'undefined') {
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('[data-open-file]');
    if (b) openFile(b.dataset.openFile);
    const pr = ev.target.closest?.('[data-proof]');
    if (pr) openProof(pr.dataset.proof).catch((e) => toast(e.message, 'error'));
    leadAction(ev);
  });
}
