// AFA ENGLISH CLUB — painel de administração (só administradores; a RLS da base de dados é quem decide).
// Membros, planos e preços, materiais, salas e sessões, desafios, eventos, moderação, certificados, comunicados, grupos e definições.
import { supabase } from './supabase.js';
import { html, raw, mount } from './html.js';
import { friendlyError, dateTime as fmtDateTime } from './format.js';
import { toast, pill, tile } from './ui.js';
import { listView, formDialog, confirmBox, tabs, must, uploadPublic } from './business.js';
import { allThemes, normalizeCfg, pickId, FX_TYPES, ARTS, PATTERNS, SETTING_KEY } from '../../club/seasons.js';
import { BUCKET, storageUrl } from '../../assets/cms-core.js';

const H1 = (t) => html`<h1 id="page-title" tabindex="-1">${t}</h1>`;
const opts = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));
const LEVELS = { beginner: 'Iniciante (A1)', elementary: 'Elementar (A2)', intermediate: 'Intermédio (B1)', upper_intermediate: 'Intermédio alto (B2)', advanced: 'Avançado (C1+)' };
const LEVELS_ALL = { all: 'Todos os níveis', ...LEVELS };
const CATS = { grammar: 'Gramática', vocabulary: 'Vocabulário', listening: 'Compreensão oral', speaking: 'Conversação', reading: 'Leitura', writing: 'Escrita', pronunciation: 'Pronúncia', business: 'Inglês de negócios' };
const KINDS = { video: 'Vídeo', document: 'Documento / PDF', ebook: 'E-book', exercise: 'Exercício', article: 'Artigo' };
const ACCESS = { free: 'Gratuito (Free)', premium: 'Premium' };
const bad = (m) => Object.assign(new Error(m), { userFacing: true });
const dt = (v) => (v ? fmtDateTime(v) : '—');
const trim = (p, keys) => { for (const k of keys) p[k] = (p[k] ?? '').toString().trim() || null; };
const slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const httpsOnly = (v, label) => { if (v && !/^https:\/\/\S+$/.test(v)) throw bad(`${label}: use um endereço que comece por https://`); };

// Carrega perfis (nome) para mostrar nomes em vez de códigos.
async function profileMap() {
  const rows = await must(supabase.from('profiles').select('id,full_name,user_type').order('full_name'));
  return { rows, byId: Object.fromEntries(rows.map((r) => [r.id, r.full_name || 'Sem nome'])) };
}

// Gestor genérico: lista + criar/editar/eliminar sobre uma tabela.
async function manage(host, c) {
  const pk = c.pk || 'id';
  const load = () => (c.load ? c.load() : must(supabase.from(c.table).select('*').order(c.order || 'created_at', { ascending: c.asc ?? false })));
  const refresh = async () => view.set(await load());
  const edit = (row) => formDialog({
    title: row ? c.editTitle(row) : c.newLabel,
    row: row && c.toForm ? c.toForm(row) : row,
    fields: typeof c.fields === 'function' ? c.fields(row) : c.fields,
    beforeSave: c.beforeSave,
    save: async (p, old) => {
      const extra = c.split ? c.split(p) : {};
      let saved;
      if (old) saved = (await must(supabase.from(c.table).update(p).eq(pk, old[pk]).select()))[0];
      else saved = (await must(supabase.from(c.table).insert(p).select()))[0];
      if (c.after) await c.after(saved, extra, old);
    },
    onDone: refresh,
  });
  const actions = [
    ...(c.rowActions ? c.rowActions(refresh) : []),
    { key: 'edit', label: 'Editar', fn: edit },
    ...(c.noDelete ? [] : [{
      key: 'del', label: 'Eliminar', danger: true,
      fn: async (r) => {
        if (!(await confirmBox(c.delText ? c.delText(r) : 'Eliminar este registo? Esta ação não pode ser desfeita.', 'Eliminar'))) return;
        try { await must(supabase.from(c.table).delete().eq(pk, r[pk]).select()); toast('Eliminado.', 'success'); await refresh(); } catch (e) { toast(friendlyError(e), 'error'); }
      },
    }]),
  ];
  const view = listView(host, {
    rows: await load(), newLabel: c.noNew ? undefined : c.newLabel, onNew: c.noNew ? undefined : () => edit(null), empty: c.empty,
    search: c.search, filters: c.filters, columns: c.columns, actions, exportCols: c.exportCols, exportName: c.exportName,
  });
}

// ---------------- ESTATÍSTICAS ----------------
const STAT_LABELS = {
  members: 'Membros', members_total: 'Membros', premium: 'Membros Premium', premium_members: 'Membros Premium', free: 'Membros Free', free_members: 'Membros Free',
  active_members: 'Membros ativos', content: 'Materiais', contents: 'Materiais', content_total: 'Materiais', sessions: 'Sessões', events: 'Eventos', challenges: 'Desafios',
  posts: 'Publicações', comments: 'Comentários', reports_open: 'Denúncias abertas', pending_moderation: 'A aguardar moderação', certificates: 'Certificados',
  submissions_pending: 'Entregas por corrigir', points_total: 'Pontos atribuídos', signups: 'Inscrições', new_members_7d: 'Novos membros (7 dias)',
};
async function statsTab(host) {
  const s = await must(supabase.rpc('club_admin_stats'));
  const flat = [];
  const walk = (o, pre = '') => Object.entries(o || {}).forEach(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, `${pre}${k}_`);
    else if (!Array.isArray(v)) flat.push([`${pre}${k}`, v]);
  });
  walk(s);
  mount(host, html`<p class="hint">Resumo em tempo real do Clube.</p><div class="tiles">${flat.map(([k, v]) => tile(v ?? 0, STAT_LABELS[k] || k.replace(/_/g, ' '), 'chart'))}</div>`);
}

// ---------------- MEMBROS ----------------
async function membersTab(host) {
  const plans = await must(supabase.from('club_plans').select('*').order('sort_order'));
  const planName = Object.fromEntries(plans.map((p) => [p.id, p.name]));
  const { rows: profs, byId } = await profileMap();
  const load = () => must(supabase.from('club_memberships').select('*').order('created_at', { ascending: false }));
  const STATUS = { active: 'Ativo', pending: 'Pendente', expired: 'Expirado', cancelled: 'Cancelado' };
  const refresh = async () => view.set(await load());
  const edit = async (row) => {
    const taken = new Set((await load()).map((m) => m.profile_id));
    formDialog({
      title: row ? `Membro: ${byId[row.profile_id]}` : 'Adicionar membro ao Clube', row,
      fields: [
        ...(row ? [] : [{ name: 'profile_id', label: 'Pessoa', type: 'select', required: true, options: profs.filter((p) => !taken.has(p.id)).map((p) => ({ value: p.id, label: p.full_name || 'Sem nome' })) }]),
        { name: 'plan_id', label: 'Plano', type: 'select', required: true, options: plans.map((p) => ({ value: p.id, label: p.name })) },
        { name: 'status', label: 'Estado', type: 'select', required: true, options: opts(STATUS), default: 'active' },
        { name: 'expires_at', label: 'Válido até (vazio = sem fim)', type: 'datetime', hint: 'Premium expirado passa automaticamente a Free.' },
        { name: 'notes', label: 'Notas internas', type: 'textarea', maxLength: 500 },
      ],
      beforeSave: (p) => trim(p, ['notes']),
      save: async (p, old) => {
        if (old) await must(supabase.from('club_memberships').update(p).eq('profile_id', old.profile_id).select());
        else await must(supabase.from('club_memberships').insert(p).select());
      },
      onDone: refresh,
    });
  };
  const view = listView(host, {
    rows: await load(), newLabel: 'Adicionar membro', onNew: () => edit(null), empty: 'Ainda não há membros. Os alunos entram sozinhos em /club/ ou pode adicioná-los aqui.',
    search: (r) => `${byId[r.profile_id] || ''}`,
    filters: [{ label: 'Plano', options: plans.map((p) => ({ value: p.id, label: p.name })), test: (r, v) => r.plan_id === v }, { label: 'Estado', options: opts(STATUS), test: (r, v) => r.status === v }],
    columns: [
      { label: 'Membro', cell: (r) => html`<b>${byId[r.profile_id] || '—'}</b>` },
      { label: 'Plano', cell: (r) => (plans.find((p) => p.id === r.plan_id)?.is_premium ? pill('ok', planName[r.plan_id]) : pill('off', planName[r.plan_id] || '—')) },
      { label: 'Estado', cell: (r) => STATUS[r.status] || r.status },
      { label: 'Nível', cell: (r) => LEVELS[r.level] || r.level },
      { label: 'Válido até', cell: (r) => dt(r.expires_at) },
      { label: 'Desde', cell: (r) => dt(r.started_at) },
    ],
    actions: [
      { key: 'edit', label: 'Alterar plano / estado', fn: edit },
      { key: 'rm', label: 'Remover do Clube', danger: true, fn: async (r) => {
        if (!(await confirmBox(`Remover ${byId[r.profile_id]} do Clube? Os pontos e certificados mantêm-se.`, 'Remover'))) return;
        try { await must(supabase.from('club_memberships').delete().eq('profile_id', r.profile_id).select()); toast('Removido.', 'success'); await refresh(); } catch (e) { toast(friendlyError(e), 'error'); }
      } },
    ],
    exportCols: [{ label: 'Nome', get: (r) => byId[r.profile_id] }, { label: 'Plano', get: (r) => planName[r.plan_id] }, { label: 'Estado', get: (r) => r.status }, { label: 'Válido até', get: (r) => r.expires_at || '' }],
    exportName: 'membros-clube',
  });
}

// ---------------- PLANOS ----------------
const plansTab = (host) => manage(host, {
  table: 'club_plans', order: 'sort_order', asc: true, newLabel: 'Novo plano', noDelete: true,
  empty: 'Sem planos.', editTitle: (r) => `Plano: ${r.name}`,
  search: (r) => `${r.name} ${r.slug}`,
  toForm: (r) => ({ ...r, benefits_text: (r.benefits || []).join('\n') }),
  fields: (row) => [
    { name: 'name', label: 'Nome do plano', type: 'text', required: true, maxLength: 80 },
    ...(row ? [] : [{ name: 'slug', label: 'Identificador (letras minúsculas e hífens)', type: 'text', required: true, maxLength: 40 }]),
    { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 600 },
    { name: 'price', label: 'Preço', type: 'number', min: 0, hint: 'Defina o preço quando decidir. Vazio = "preço a definir"; 0 = gratuito.' },
    { name: 'currency', label: 'Moeda', type: 'text', maxLength: 8, default: 'Kz' },
    { name: 'billing', label: 'Cobrança', type: 'select', required: true, options: opts({ free: 'Gratuito', monthly: 'Mensal', quarterly: 'Trimestral', yearly: 'Anual', one_time: 'Pagamento único' }), default: 'monthly' },
    { name: 'benefits_text', label: 'Benefícios (um por linha, máx. 12)', type: 'textarea', maxLength: 1500 },
    { name: 'is_premium', label: 'Plano Premium (dá acesso a conteúdos Premium)', type: 'checkbox', default: false },
    { name: 'active', label: 'Disponível', type: 'checkbox', default: true },
    { name: 'sort_order', label: 'Ordem', type: 'number', default: 10, min: 0 },
  ],
  beforeSave: (p, old) => {
    trim(p, ['description']);
    p.currency = (p.currency || 'Kz').trim();
    p.benefits = String(p.benefits_text || '').split('\n').map((x) => x.trim()).filter(Boolean);
    if (p.benefits.length > 12) throw bad('Máximo de 12 benefícios.');
    delete p.benefits_text;
    if (!old) { p.slug = slug(p.slug); if (!/^[a-z0-9-]{2,40}$/.test(p.slug)) throw bad('Identificador inválido.'); }
    p.sort_order = p.sort_order ?? 10;
  },
  columns: [
    { label: 'Plano', cell: (r) => html`<b>${r.name}</b><br><small>${r.slug}</small>` },
    { label: 'Preço', cell: (r) => (r.price == null ? 'A definir' : Number(r.price) === 0 ? 'Gratuito' : `${Number(r.price).toLocaleString('pt-PT')} ${r.currency}`) },
    { label: 'Cobrança', cell: (r) => ({ free: 'Gratuito', monthly: 'Mensal', quarterly: 'Trimestral', yearly: 'Anual', one_time: 'Único' }[r.billing]) },
    { label: 'Tipo', cell: (r) => (r.is_premium ? pill('ok', 'Premium') : pill('off', 'Free')) },
    { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Disponível') : pill('off', 'Oculto')) },
  ],
});

// ---------------- MATERIAIS ----------------
const contentTab = (host) => manage(host, {
  table: 'club_content', newLabel: 'Novo material', empty: 'Ainda não há materiais. Crie o primeiro com "Novo material".',
  editTitle: (r) => `Material: ${r.title}`, bucket: 'club-files',
  search: (r) => `${r.title} ${r.description || ''}`,
  filters: [{ label: 'Nível', options: opts(LEVELS), test: (r, v) => r.level === v }, { label: 'Categoria', options: opts(CATS), test: (r, v) => r.category === v }, { label: 'Acesso', options: opts(ACCESS), test: (r, v) => r.access === v }],
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true, maxLength: 160 },
    { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 1500 },
    { name: 'kind', label: 'Tipo', type: 'select', required: true, options: opts(KINDS), default: 'document' },
    { name: 'level', label: 'Nível', type: 'select', required: true, options: opts(LEVELS), default: 'beginner' },
    { name: 'category', label: 'Categoria', type: 'select', required: true, options: opts(CATS), default: 'grammar' },
    { name: 'access', label: 'Acesso', type: 'select', required: true, options: opts(ACCESS), default: 'free' },
    { name: 'url', label: 'Ligação (vídeo/artigo externo, https://…)', type: 'text', maxLength: 500 },
    { name: 'file_path', label: 'Ficheiro (PDF, imagem, áudio… até 10 MB; privado)', type: 'file', folder: 'materiais' },
    { name: 'body', label: 'Texto do artigo / exercício (opcional)', type: 'textarea', maxLength: 8000 },
    { name: 'sort_order', label: 'Ordem', type: 'number', default: 100, min: 0 },
    { name: 'published', label: 'Publicado (visível aos membros)', type: 'checkbox', default: true },
  ],
  beforeSave: (p) => { trim(p, ['description', 'url', 'body']); httpsOnly(p.url, 'Ligação'); p.sort_order = p.sort_order ?? 100; if (!p.url && !p.file_path && !p.body) throw bad('Indique uma ligação, um ficheiro ou um texto.'); },
  columns: [
    { label: 'Material', cell: (r) => html`<b>${r.title}</b><br><small>${KINDS[r.kind]}</small>` },
    { label: 'Nível', cell: (r) => LEVELS[r.level] },
    { label: 'Categoria', cell: (r) => CATS[r.category] },
    { label: 'Acesso', cell: (r) => (r.access === 'premium' ? pill('ok', 'Premium') : pill('off', 'Free')) },
    { label: 'Estado', cell: (r) => (r.published ? pill('ok', 'Publicado') : pill('off', 'Rascunho')) },
  ],
});

// ---------------- SALAS ----------------
const roomsTab = (host) => manage(host, {
  table: 'club_rooms', newLabel: 'Nova sala', empty: 'Ainda não há salas de conversação.', editTitle: (r) => `Sala: ${r.name}`,
  search: (r) => `${r.name} ${r.topic || ''}`,
  fields: [
    { name: 'name', label: 'Nome da sala', type: 'text', required: true, maxLength: 100 },
    { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 600 },
    { name: 'topic', label: 'Tema', type: 'text', maxLength: 80 },
    { name: 'level', label: 'Nível', type: 'select', required: true, options: opts(LEVELS_ALL), default: 'all' },
    { name: 'access', label: 'Acesso', type: 'select', required: true, options: opts(ACCESS), default: 'free' },
    { name: 'moderator_name', label: 'Moderador(a) / professor(a)', type: 'text', maxLength: 80 },
    { name: 'active', label: 'Ativa', type: 'checkbox', default: true },
  ],
  beforeSave: (p) => trim(p, ['description', 'topic', 'moderator_name']),
  columns: [
    { label: 'Sala', cell: (r) => html`<b>${r.name}</b><br><small>${r.topic || ''}</small>` },
    { label: 'Nível', cell: (r) => LEVELS_ALL[r.level] },
    { label: 'Moderador', cell: (r) => r.moderator_name || '—' },
    { label: 'Acesso', cell: (r) => (r.access === 'premium' ? pill('ok', 'Premium') : pill('off', 'Free')) },
    { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Ativa') : pill('off', 'Inativa')) },
  ],
});

// Janela de presenças (sessões e eventos). Marcar presença atribui pontos automaticamente.
async function attendanceDialog(kind, row, names) {
  const T = kind === 'session' ? { t: 'club_session_signups', k: 'session_id' } : { t: 'club_event_signups', k: 'event_id' };
  const dlg = document.createElement('dialog');
  document.body.appendChild(dlg);
  const paint = async () => {
    const rows = await must(supabase.from(T.t).select('*').eq(T.k, row.id).order('created_at'));
    mount(dlg, html`<div class="form"><h2>Inscritos: ${row.title}</h2>${rows.length ? html`<ul class="plain">${rows.map((s) => html`<li style="display:flex;gap:12px;align-items:center;justify-content:space-between;padding:6px 0"><span>${names[s.profile_id] || '—'}</span><button type="button" class="btn btn-small" data-p="${s.profile_id}" data-a="${s.attended ? '0' : '1'}">${s.attended ? '✓ Presente (desfazer)' : 'Marcar presença'}</button></li>`)}</ul>` : html`<p>Ainda sem inscrições.</p>`}<p class="hint">Ao marcar presença, o membro recebe os pontos definidos em Definições.</p><div class="actions"><button type="button" class="btn" data-close>Fechar</button></div></div>`);
    dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
    dlg.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await must(supabase.from(T.t).update({ attended: b.dataset.a === '1' }).eq(T.k, row.id).eq('profile_id', b.dataset.p).select()); await paint(); } catch (e) { toast(friendlyError(e), 'error'); b.disabled = false; }
    }));
  };
  dlg.addEventListener('close', () => dlg.remove());
  await paint();
  dlg.showModal();
}

// ---------------- SESSÕES ----------------
async function sessionsTab(host) {
  const rooms = await must(supabase.from('club_rooms').select('id,name').order('name'));
  const { byId } = await profileMap();
  const roomName = Object.fromEntries(rooms.map((r) => [r.id, r.name]));
  const counts = async () => Object.fromEntries((await must(supabase.rpc('club_signup_counts'))).filter((c) => c.kind === 'session').map((c) => [c.ref_id, Number(c.signups)]));
  let cnt = await counts();
  const SS = { scheduled: 'Agendada', done: 'Realizada', cancelled: 'Cancelada' };
  return manage(host, {
    table: 'club_sessions', order: 'starts_at', asc: false, newLabel: 'Nova sessão', empty: rooms.length ? 'Ainda não há sessões.' : 'Crie primeiro uma sala no separador "Salas".',
    editTitle: (r) => `Sessão: ${r.title}`, search: (r) => `${r.title} ${roomName[r.room_id] || ''}`,
    filters: [{ label: 'Estado', options: opts(SS), test: (r, v) => r.status === v }],
    load: async () => {
      cnt = await counts();
      const ss = await must(supabase.from('club_sessions').select('*').order('starts_at', { ascending: false }));
      const links = await must(supabase.from('club_session_links').select('*'));
      const m = Object.fromEntries(links.map((l) => [l.session_id, l.meeting_url]));
      return ss.map((s) => ({ ...s, meeting_url: m[s.id] || '' }));
    },
    fields: [
      { name: 'room_id', label: 'Sala', type: 'select', required: true, options: rooms.map((r) => ({ value: r.id, label: r.name })) },
      { name: 'title', label: 'Título da sessão', type: 'text', required: true, maxLength: 120 },
      { name: 'starts_at', label: 'Início', type: 'datetime', required: true },
      { name: 'ends_at', label: 'Fim', type: 'datetime', required: true },
      { name: 'capacity', label: 'Vagas (vazio = sem limite)', type: 'number', min: 1 },
      { name: 'moderator_name', label: 'Moderador(a)', type: 'text', maxLength: 80 },
      { name: 'meeting_url', label: 'Ligação da reunião (Zoom/Meet, https://…)', type: 'text', maxLength: 500, hint: 'Só os inscritos conseguem ver esta ligação.' },
      { name: 'status', label: 'Estado', type: 'select', required: true, options: opts(SS), default: 'scheduled' },
    ],
    beforeSave: (p) => {
      trim(p, ['moderator_name', 'meeting_url']); httpsOnly(p.meeting_url, 'Ligação da reunião');
      if (p.ends_at && p.starts_at && new Date(p.ends_at) <= new Date(p.starts_at)) throw bad('O fim tem de ser depois do início.');
    },
    split: (p) => { const e = { meeting_url: p.meeting_url }; delete p.meeting_url; return e; },
    after: async (saved, extra) => {
      if (extra.meeting_url) await must(supabase.from('club_session_links').upsert({ session_id: saved.id, meeting_url: extra.meeting_url, updated_at: new Date().toISOString() }).select());
      else await must(supabase.from('club_session_links').delete().eq('session_id', saved.id).select());
    },
    rowActions: () => [{ key: 'att', label: 'Inscritos / presenças', fn: (r) => attendanceDialog('session', r, byId) }],
    columns: [
      { label: 'Sessão', cell: (r) => html`<b>${r.title}</b><br><small>${roomName[r.room_id] || ''}</small>` },
      { label: 'Quando', cell: (r) => dt(r.starts_at) },
      { label: 'Inscritos', cell: (r) => `${cnt[r.id] || 0}${r.capacity ? ` / ${r.capacity}` : ''}` },
      { label: 'Estado', cell: (r) => SS[r.status] },
    ],
  });
}

// ---------------- DESAFIOS ----------------
const CH_KINDS = { speaking: 'Conversação', vocabulary: 'Vocabulário', grammar: 'Gramática', pronunciation: 'Pronúncia', daily: 'Diário', fluency: 'Fluência', other: 'Outro' };
const CH_STATUS = { draft: 'Rascunho', published: 'Publicado', closed: 'Encerrado' };
const challengesTab = (host) => manage(host, {
  table: 'club_challenges', newLabel: 'Novo desafio', empty: 'Ainda não há desafios.', editTitle: (r) => `Desafio: ${r.title}`,
  search: (r) => r.title, filters: [{ label: 'Estado', options: opts(CH_STATUS), test: (r, v) => r.status === v }],
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true, maxLength: 120 },
    { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 1500 },
    { name: 'kind', label: 'Tipo', type: 'select', required: true, options: opts(CH_KINDS), default: 'daily' },
    { name: 'duration_days', label: 'Duração (dias)', type: 'number', required: true, min: 1, max: 365, default: 7 },
    { name: 'starts_at', label: 'Início', type: 'datetime' },
    { name: 'ends_at', label: 'Fim', type: 'datetime' },
    { name: 'access', label: 'Acesso', type: 'select', required: true, options: opts(ACCESS), default: 'free' },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: opts(CH_STATUS), default: 'draft', hint: 'Só "Publicado" é visto pelos membros (e gera notificação).' },
  ],
  beforeSave: (p) => trim(p, ['description']),
  columns: [
    { label: 'Desafio', cell: (r) => html`<b>${r.title}</b><br><small>${CH_KINDS[r.kind]} · ${r.duration_days} dias</small>` },
    { label: 'Período', cell: (r) => `${dt(r.starts_at)} → ${dt(r.ends_at)}` },
    { label: 'Acesso', cell: (r) => (r.access === 'premium' ? pill('ok', 'Premium') : pill('off', 'Free')) },
    { label: 'Estado', cell: (r) => (r.status === 'published' ? pill('ok', 'Publicado') : pill('off', CH_STATUS[r.status])) },
  ],
});

async function tasksTab(host) {
  const chs = await must(supabase.from('club_challenges').select('id,title').order('created_at', { ascending: false }));
  const nm = Object.fromEntries(chs.map((c) => [c.id, c.title]));
  return manage(host, {
    table: 'club_challenge_tasks', order: 'day_number', asc: true, newLabel: 'Nova tarefa', empty: chs.length ? 'Ainda não há tarefas.' : 'Crie primeiro um desafio.',
    editTitle: (r) => `Tarefa: ${r.title}`, search: (r) => `${r.title} ${nm[r.challenge_id] || ''}`,
    filters: [{ label: 'Desafio', options: chs.map((c) => ({ value: c.id, label: c.title })), test: (r, v) => r.challenge_id === v }],
    fields: [
      { name: 'challenge_id', label: 'Desafio', type: 'select', required: true, options: chs.map((c) => ({ value: c.id, label: c.title })) },
      { name: 'day_number', label: 'Dia', type: 'number', required: true, min: 1, default: 1 },
      { name: 'title', label: 'Título da tarefa', type: 'text', required: true, maxLength: 120 },
      { name: 'instructions', label: 'Instruções', type: 'textarea', maxLength: 2000 },
      { name: 'points', label: 'Pontos (0–100)', type: 'number', required: true, min: 0, max: 100, default: 10 },
    ],
    beforeSave: (p) => trim(p, ['instructions']),
    columns: [
      { label: 'Desafio', cell: (r) => nm[r.challenge_id] || '—' },
      { label: 'Dia', cell: (r) => r.day_number },
      { label: 'Tarefa', cell: (r) => html`<b>${r.title}</b>` },
      { label: 'Pontos', cell: (r) => r.points },
    ],
  });
}

async function submissionsTab(host) {
  const { byId } = await profileMap();
  const tasks = await must(supabase.from('club_challenge_tasks').select('id,title,points,challenge_id'));
  const tk = Object.fromEntries(tasks.map((t) => [t.id, t]));
  const ST = { submitted: 'Por corrigir', approved: 'Aprovada', rejected: 'Rejeitada' };
  const load = () => must(supabase.from('club_submissions').select('*').order('created_at', { ascending: false }));
  const refresh = async () => view.set(await load());
  const review = (row) => formDialog({
    title: `Corrigir: ${byId[row.profile_id] || ''}`, row: { ...row, status: row.status === 'submitted' ? 'approved' : row.status, points_awarded: row.points_awarded || tk[row.task_id]?.points || 0 },
    extra: () => html`<p><b>${tk[row.task_id]?.title || ''}</b></p><blockquote style="white-space:pre-wrap;border-left:3px solid #ccd;padding-left:12px">${row.answer}</blockquote>`,
    fields: [
      { name: 'status', label: 'Decisão', type: 'select', required: true, options: [{ value: 'approved', label: 'Aprovar' }, { value: 'rejected', label: 'Rejeitar' }, { value: 'submitted', label: 'Deixar por corrigir' }] },
      { name: 'points_awarded', label: 'Pontos a atribuir (0–100)', type: 'number', required: true, min: 0, max: 100 },
      { name: 'feedback', label: 'Comentário para o membro', type: 'textarea', maxLength: 1000 },
    ],
    beforeSave: (p) => { trim(p, ['feedback']); if (p.status !== 'approved') p.points_awarded = 0; },
    save: async (p, old) => { const { data: u } = await supabase.auth.getUser(); await must(supabase.from('club_submissions').update({ ...p, reviewed_by: u.user?.id, reviewed_at: new Date().toISOString() }).eq('id', old.id).select()); },
    onDone: refresh,
  });
  const view = listView(host, {
    rows: await load(), empty: 'Ainda não há entregas.', search: (r) => `${byId[r.profile_id] || ''} ${r.answer}`,
    filters: [{ label: 'Estado', options: opts(ST), test: (r, v) => r.status === v }],
    columns: [
      { label: 'Membro', cell: (r) => html`<b>${byId[r.profile_id] || '—'}</b>` },
      { label: 'Tarefa', cell: (r) => tk[r.task_id]?.title || '—' },
      { label: 'Resposta', cell: (r) => (r.answer.length > 90 ? `${r.answer.slice(0, 90)}…` : r.answer) },
      { label: 'Estado', cell: (r) => (r.status === 'approved' ? pill('ok', `Aprovada (+${r.points_awarded})`) : r.status === 'rejected' ? pill('off', 'Rejeitada') : pill('warn', 'Por corrigir')) },
      { label: 'Enviada', cell: (r) => dt(r.created_at) },
    ],
    actions: [{ key: 'rev', label: 'Corrigir', fn: review }],
  });
}

// ---------------- EVENTOS ----------------
const EV_KINDS = { speaking_session: 'Sessão de conversação', webinar: 'Webinar', workshop: 'Workshop', debate: 'Debate', competition: 'Competição', english_day: 'English Day', networking: 'Networking' };
const EV_STATUS = { draft: 'Rascunho', published: 'Publicado', cancelled: 'Cancelado', done: 'Realizado' };
async function eventsTab(host) {
  const { byId } = await profileMap();
  let cnt = {};
  const counts = async () => { cnt = Object.fromEntries((await must(supabase.rpc('club_signup_counts'))).filter((c) => c.kind === 'event').map((c) => [c.ref_id, Number(c.signups)])); };
  await counts();
  return manage(host, {
    table: 'club_events', order: 'starts_at', asc: false, newLabel: 'Novo evento', empty: 'Ainda não há eventos.', editTitle: (r) => `Evento: ${r.title}`,
    search: (r) => r.title, filters: [{ label: 'Estado', options: opts(EV_STATUS), test: (r, v) => r.status === v }],
    load: async () => {
      await counts();
      const ev = await must(supabase.from('club_events').select('*').order('starts_at', { ascending: false }));
      const links = await must(supabase.from('club_event_links').select('*'));
      const m = Object.fromEntries(links.map((l) => [l.event_id, l.url]));
      return ev.map((e) => ({ ...e, meeting_url: m[e.id] || '' }));
    },
    fields: [
      { name: 'title', label: 'Título', type: 'text', required: true, maxLength: 160 },
      { name: 'kind', label: 'Tipo', type: 'select', required: true, options: opts(EV_KINDS), default: 'webinar' },
      { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 4000 },
      { name: 'starts_at', label: 'Início', type: 'datetime', required: true },
      { name: 'ends_at', label: 'Fim', type: 'datetime' },
      { name: 'location_text', label: 'Local (ou "Online")', type: 'text', maxLength: 200 },
      { name: 'meeting_url', label: 'Ligação online (https://…)', type: 'text', maxLength: 500, hint: 'Só os inscritos veem esta ligação.' },
      { name: 'capacity', label: 'Vagas (vazio = sem limite)', type: 'number', min: 1 },
      { name: 'access', label: 'Acesso', type: 'select', required: true, options: opts(ACCESS), default: 'free' },
      { name: 'status', label: 'Estado', type: 'select', required: true, options: opts(EV_STATUS), default: 'draft', hint: 'Só "Publicado" é visto pelos membros (e gera notificação).' },
    ],
    beforeSave: (p, old) => {
      trim(p, ['description', 'location_text', 'meeting_url']); httpsOnly(p.meeting_url, 'Ligação online');
      if (p.ends_at && new Date(p.ends_at) <= new Date(p.starts_at)) throw bad('O fim tem de ser depois do início.');
      if (!old) p.slug = `${slug(p.title)}-${Math.random().toString(36).slice(2, 7)}`;
    },
    split: (p) => { const e = { meeting_url: p.meeting_url }; delete p.meeting_url; return e; },
    after: async (saved, extra) => {
      if (extra.meeting_url) await must(supabase.from('club_event_links').upsert({ event_id: saved.id, url: extra.meeting_url, updated_at: new Date().toISOString() }).select());
      else await must(supabase.from('club_event_links').delete().eq('event_id', saved.id).select());
    },
    rowActions: () => [{ key: 'att', label: 'Inscritos / presenças', fn: (r) => attendanceDialog('event', r, byId) }],
    columns: [
      { label: 'Evento', cell: (r) => html`<b>${r.title}</b><br><small>${EV_KINDS[r.kind]}</small>` },
      { label: 'Quando', cell: (r) => dt(r.starts_at) },
      { label: 'Inscritos', cell: (r) => `${cnt[r.id] || 0}${r.capacity ? ` / ${r.capacity}` : ''}` },
      { label: 'Acesso', cell: (r) => (r.access === 'premium' ? pill('ok', 'Premium') : pill('off', 'Free')) },
      { label: 'Estado', cell: (r) => EV_STATUS[r.status] },
    ],
  });
}

// ---------------- COMUNICADOS ----------------
const announcementsTab = (host) => manage(host, {
  table: 'club_announcements', newLabel: 'Novo comunicado', empty: 'Ainda não há comunicados.', editTitle: (r) => `Comunicado: ${r.title}`,
  search: (r) => `${r.title} ${r.body}`,
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true, maxLength: 120 },
    { name: 'body', label: 'Mensagem', type: 'textarea', required: true, maxLength: 1500 },
    { name: 'pinned', label: 'Fixar no topo do Clube', type: 'checkbox', default: false },
    { name: 'expires_at', label: 'Esconder a partir de (opcional)', type: 'datetime' },
    { name: 'published', label: 'Publicado (notifica os membros)', type: 'checkbox', default: true },
  ],
  columns: [
    { label: 'Comunicado', cell: (r) => html`<b>${r.title}</b><br><small>${r.body.length > 80 ? `${r.body.slice(0, 80)}…` : r.body}</small>` },
    { label: 'Fixado', cell: (r) => (r.pinned ? 'Sim' : 'Não') },
    { label: 'Estado', cell: (r) => (r.published ? pill('ok', 'Publicado') : pill('off', 'Rascunho')) },
    { label: 'Criado', cell: (r) => dt(r.created_at) },
  ],
});

// ---------------- GRUPOS ----------------
const groupsTab = (host) => manage(host, {
  table: 'club_groups', newLabel: 'Novo grupo', empty: 'Ainda não há grupos de comunidade.', editTitle: (r) => `Grupo: ${r.name}`, search: (r) => r.name,
  fields: [
    { name: 'name', label: 'Nome do grupo', type: 'text', required: true, maxLength: 80 },
    { name: 'description', label: 'Descrição', type: 'textarea', maxLength: 400 },
    { name: 'level', label: 'Nível', type: 'select', required: true, options: opts(LEVELS_ALL), default: 'all' },
    { name: 'active', label: 'Ativo', type: 'checkbox', default: true },
  ],
  beforeSave: (p) => trim(p, ['description']),
  columns: [
    { label: 'Grupo', cell: (r) => html`<b>${r.name}</b><br><small>${r.description || ''}</small>` },
    { label: 'Nível', cell: (r) => LEVELS_ALL[r.level] },
    { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Ativo') : pill('off', 'Inativo')) },
  ],
});

// ---------------- MODERAÇÃO ----------------
async function moderationTab(host) {
  const load = async () => {
    const [reports, posts, comments] = await Promise.all([
      must(supabase.from('club_reports').select('*').eq('status', 'open').order('created_at', { ascending: false })),
      must(supabase.from('club_posts').select('*').neq('status', 'published').order('created_at', { ascending: false })),
      must(supabase.from('club_comments').select('*').neq('status', 'published').order('created_at', { ascending: false })),
    ]);
    const pid = [...new Set(reports.map((r) => r.post_id).filter(Boolean))];
    const cid = [...new Set(reports.map((r) => r.comment_id).filter(Boolean))];
    const rp = pid.length ? await must(supabase.from('club_posts').select('*').in('id', pid)) : [];
    const rc = cid.length ? await must(supabase.from('club_comments').select('*').in('id', cid)) : [];
    const P = Object.fromEntries(rp.map((x) => [x.id, x])); const C = Object.fromEntries(rc.map((x) => [x.id, x]));
    return [
      ...reports.map((r) => { const t = r.post_id ? { ...P[r.post_id], tbl: 'club_posts' } : { ...C[r.comment_id], tbl: 'club_comments' }; return { key: `r${r.id}`, type: 'Denúncia', reason: r.reason, report: r, target: t, author: t.author_name, body: t.body, state: t.status, at: r.created_at }; }),
      ...posts.map((x) => ({ key: `p${x.id}`, type: 'Publicação retida', reason: x.status === 'pending' ? 'Palavra bloqueada' : 'Oculta', target: { ...x, tbl: 'club_posts' }, author: x.author_name, body: x.body, state: x.status, at: x.created_at })),
      ...comments.map((x) => ({ key: `c${x.id}`, type: 'Comentário retido', reason: x.status === 'pending' ? 'Palavra bloqueada' : 'Oculto', target: { ...x, tbl: 'club_comments' }, author: x.author_name, body: x.body, state: x.status, at: x.created_at })),
    ];
  };
  const refresh = async () => view.set(await load());
  const setStatus = async (r, status) => {
    try {
      if (r.target?.id) await must(supabase.from(r.target.tbl).update({ status }).eq('id', r.target.id).select());
      if (r.report) await must(supabase.from('club_reports').update({ status: 'resolved' }).eq('id', r.report.id).select());
      toast('Feito.', 'success'); await refresh();
    } catch (e) { toast(friendlyError(e), 'error'); }
  };
  const view = listView(host, {
    rows: await load(), empty: 'Nada para moderar. 🎉', search: (r) => `${r.author || ''} ${r.body || ''}`,
    columns: [
      { label: 'Tipo', cell: (r) => r.type }, { label: 'Motivo', cell: (r) => r.reason },
      { label: 'Autor', cell: (r) => r.author || '—' },
      { label: 'Conteúdo', cell: (r) => (r.body ? (r.body.length > 140 ? `${r.body.slice(0, 140)}…` : r.body) : '(já eliminado)') },
      { label: 'Quando', cell: (r) => dt(r.at) },
    ],
    actions: [
      { key: 'pub', label: 'Aprovar / manter visível', fn: (r) => setStatus(r, 'published') },
      { key: 'hide', label: 'Ocultar', fn: (r) => setStatus(r, 'hidden') },
      { key: 'dismiss', label: 'Fechar denúncia', fn: async (r) => { if (!r.report) return toast('Esta linha não tem denúncia.', 'info'); try { await must(supabase.from('club_reports').update({ status: 'resolved' }).eq('id', r.report.id).select()); await refresh(); } catch (e) { toast(friendlyError(e), 'error'); } } },
      { key: 'del', label: 'Eliminar', danger: true, fn: async (r) => { if (!r.target?.id || !(await confirmBox('Eliminar este conteúdo definitivamente?', 'Eliminar'))) return; try { await must(supabase.from(r.target.tbl).delete().eq('id', r.target.id).select()); await refresh(); } catch (e) { toast(friendlyError(e), 'error'); } } },
    ],
  });
}

// ---------------- CERTIFICADOS ----------------
async function certsTab(host) {
  const { rows: profs } = await profileMap();
  const load = () => must(supabase.from('club_certificates').select('*').order('issued_at', { ascending: false }));
  const refresh = async () => view.set(await load());
  const KIND = { participation: 'Participação', completion: 'Conclusão' };
  const issue = () => formDialog({
    title: 'Emitir certificado',
    fields: [
      { name: 'profile_id', label: 'Membro', type: 'select', required: true, options: profs.map((p) => ({ value: p.id, label: p.full_name || 'Sem nome' })) },
      { name: 'kind', label: 'Tipo', type: 'select', required: true, options: opts(KIND), default: 'participation' },
      { name: 'title', label: 'Título no certificado', type: 'text', required: true, maxLength: 160, default: 'AFA English Club — Certificado' },
      { name: 'force', label: 'Emitir mesmo sem cumprir os critérios (exceção do administrador)', type: 'checkbox', default: false, hint: 'Critérios por omissão: ver Definições.' },
    ],
    save: async (p) => {
      const { data, error } = await supabase.rpc('club_issue_certificate', { p_profile: p.profile_id, p_kind: p.kind, p_title: p.title.trim(), p_force: p.force });
      if (error) throw bad(error.message.replace(/^.*?:\s*/, ''));
      toast(`Certificado emitido. Código: ${data?.[0]?.code || ''}`, 'success');
    },
    onDone: refresh,
  });
  const byId = Object.fromEntries(profs.map((p) => [p.id, p.full_name]));
  const view = listView(host, {
    rows: await load(), newLabel: 'Emitir certificado', onNew: issue, empty: 'Ainda não foram emitidos certificados.',
    search: (r) => `${r.student_name} ${r.code} ${r.title}`,
    columns: [
      { label: 'Código', cell: (r) => html`<code>${r.code}</code>` }, { label: 'Membro', cell: (r) => html`<b>${r.student_name || byId[r.profile_id]}</b>` },
      { label: 'Título', cell: (r) => r.title }, { label: 'Tipo', cell: (r) => KIND[r.kind] }, { label: 'Emitido', cell: (r) => dt(r.issued_at) },
      { label: 'Estado', cell: (r) => (r.revoked ? pill('off', 'Revogado') : pill('ok', 'Válido')) },
    ],
    actions: [
      { key: 'open', label: 'Abrir / validar', fn: (r) => window.open(`../club/verify.html?code=${encodeURIComponent(r.code)}`, '_blank', 'noopener') },
      { key: 'rev', label: 'Revogar / restaurar', fn: async (r) => { try { await must(supabase.from('club_certificates').update({ revoked: !r.revoked }).eq('id', r.id).select()); await refresh(); } catch (e) { toast(friendlyError(e), 'error'); } } },
    ],
  });
}

// ---------------- PAGAMENTOS ----------------
async function paymentsTab(host) {
  const { byId } = await profileMap();
  const plans = await must(supabase.from('club_plans').select('id,name,billing'));
  const pn = Object.fromEntries(plans.map((p) => [p.id, p]));
  const ST = { pending: 'Por confirmar', confirmed: 'Confirmado', rejected: 'Recusado' };
  const load = () => must(supabase.from('club_orders').select('*').order('created_at', { ascending: false }));
  const refresh = async () => view.set(await load());
  const confirm = (row) => formDialog({
    title: `Confirmar pagamento de ${byId[row.profile_id] || ''}`, row: { months: '' },
    extra: () => html`<p>Plano <b>${pn[row.plan_id]?.name || ''}</b> · ${row.amount != null ? `${Number(row.amount).toLocaleString('pt-PT')} ${row.currency}` : 'valor não indicado'} · ${row.method}</p><p class="hint">Confira o comprovativo antes de confirmar. O Premium é ativado de imediato e o membro é notificado.</p>`,
    fields: [{ name: 'months', label: 'Meses de Premium (vazio = duração do plano)', type: 'number', min: 1, max: 36 }],
    save: async (p) => { await must(supabase.rpc('club_confirm_order', { p_order: row.id, p_months: p.months ? Math.round(p.months) : null })); },
    onDone: refresh,
  });
  const reject = (row) => formDialog({
    title: 'Recusar pagamento', row: { note: '' }, fields: [{ name: 'note', label: 'Motivo (o membro vê esta mensagem)', type: 'textarea', maxLength: 300 }],
    save: async (p) => { await must(supabase.rpc('club_reject_order', { p_order: row.id, p_note: p.note || null })); }, onDone: refresh,
  });
  const view = listView(host, {
    rows: await load(), empty: 'Ainda não há pagamentos. Quando um membro enviar um comprovativo, aparece aqui.',
    search: (r) => `${byId[r.profile_id] || ''} ${r.reference || ''}`,
    filters: [{ label: 'Estado', options: opts(ST), test: (r, v) => r.status === v }],
    columns: [
      { label: 'Membro', cell: (r) => html`<b>${byId[r.profile_id] || '—'}</b>` },
      { label: 'Plano', cell: (r) => pn[r.plan_id]?.name || '—' },
      { label: 'Valor', cell: (r) => (r.amount != null ? `${Number(r.amount).toLocaleString('pt-PT')} ${r.currency}` : '—') },
      { label: 'Método', cell: (r) => r.method }, { label: 'Referência', cell: (r) => r.reference || '—' },
      { label: 'Estado', cell: (r) => (r.status === 'confirmed' ? pill('ok', 'Confirmado') : r.status === 'rejected' ? pill('off', 'Recusado') : pill('warn', 'Por confirmar')) },
      { label: 'Enviado', cell: (r) => dt(r.created_at) },
    ],
    actions: [
      { key: 'proof', label: 'Ver comprovativo', fn: async (r) => {
        if (!r.proof_path) return toast('Este pedido não tem comprovativo.', 'info');
        const { data, error } = await supabase.storage.from('club-proofs').createSignedUrl(r.proof_path, 300);
        if (error) return toast(friendlyError(error), 'error');
        window.open(data.signedUrl, '_blank', 'noopener');
      } },
      { key: 'ok', label: 'Confirmar e ativar', fn: (r) => (r.status === 'pending' ? confirm(r) : toast('Este pedido já foi tratado.', 'info')) },
      { key: 'no', label: 'Recusar', danger: true, fn: (r) => (r.status === 'pending' ? reject(r) : toast('Este pedido já foi tratado.', 'info')) },
    ],
  });
}

// ---------------- DEFINIÇÕES ----------------
async function settingsTab(host) {
  const rows = await must(supabase.from('club_settings').select('key,value'));
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const num = (k, label, hint) => html`<div class="field"><label for="s-${k}">${label}</label><input id="s-${k}" name="${k}" type="number" min="0" max="100000" step="1" value="${s[k] ?? ''}" required>${hint ? html`<small class="hint">${hint}</small>` : ''}</div>`;
  mount(host, html`<form id="cs-form" novalidate>
    <section class="card"><h2>Pontos</h2><p class="hint">Pontos atribuídos automaticamente. Contam para o ranking e para os certificados.</p>
      ${num('points_content', 'Pontos por material concluído')}${num('points_session', 'Pontos por presença numa sessão de conversação')}${num('points_event', 'Pontos por presença num evento')}</section>
    <section class="card"><h2>Certificados</h2>
      ${num('cert_completion_min_points', 'Pontos mínimos para certificado de conclusão')}${num('cert_participation_min_activities', 'Atividades mínimas para certificado de participação', 'Sessões, eventos ou materiais concluídos.')}</section>
    <section class="card"><h2>Comunidade</h2>
      ${num('posts_per_hour', 'Máximo de publicações/comentários por membro por hora', 'Proteção contra spam.')}
      <div class="field"><label for="s-blocked">Palavras bloqueadas (uma por linha)</label><textarea id="s-blocked" name="blocked_words" rows="5">${(s.blocked_words || []).join('\n')}</textarea><small class="hint">Publicações com estas palavras ficam retidas em Moderação até as aprovar.</small></div></section>
    <section class="card"><h2>Dados de pagamento do Premium</h2><p class="hint">Aparecem na página pública do Club e na janela de pagamento dos membros.</p>
      <div class="field"><label for="s-payi">Dados (IBAN, titular, banco… um por linha)</label><textarea id="s-payi" name="pay_instructions" rows="4" maxlength="600">${s.pay_instructions || ''}</textarea></div>
      <div class="field"><label for="s-payw">WhatsApp (só números, com indicativo)</label><input id="s-payw" name="pay_whatsapp" maxlength="20" value="${s.pay_whatsapp || ''}"></div>
      <div class="field"><label for="s-payn">Nota para o membro</label><textarea id="s-payn" name="pay_note" rows="2" maxlength="300">${s.pay_note || ''}</textarea></div></section>
    <p class="form-error" id="cs-err" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">Guardar definições</button></div></form>`);
  const form = host.querySelector('#cs-form');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = host.querySelector('#cs-err'); err.textContent = '';
    const fd = new FormData(form);
    const out = [];
    for (const k of ['points_content', 'points_session', 'points_event', 'cert_completion_min_points', 'cert_participation_min_activities', 'posts_per_hour']) {
      const n = Number(fd.get(k));
      if (!Number.isInteger(n) || n < 0 || n > 100000) { err.textContent = 'Use números inteiros entre 0 e 100000.'; return; }
      out.push({ key: k, value: n, updated_at: new Date().toISOString() });
    }
    out.push({ key: 'pay_instructions', value: String(fd.get('pay_instructions') || '').trim(), updated_at: new Date().toISOString() }, { key: 'pay_whatsapp', value: String(fd.get('pay_whatsapp') || '').replace(/\D/g, ''), updated_at: new Date().toISOString() }, { key: 'pay_note', value: String(fd.get('pay_note') || '').trim(), updated_at: new Date().toISOString() });
    out.push({ key: 'blocked_words', value: String(fd.get('blocked_words') || '').split('\n').map((x) => x.trim().toLowerCase()).filter(Boolean), updated_at: new Date().toISOString() });
    try { await must(supabase.from('club_settings').upsert(out, { onConflict: 'key' }).select()); toast('Definições guardadas.', 'success'); } catch (e) { err.textContent = friendlyError(e); }
  });
}

// ---------------- APARÊNCIA (estações, efeitos, cores, calendário) ----------------
// Guarda tudo em site_settings.club_theme (JSON). O Club lê esta definição ao abrir. Sem programar.
async function themeTab(host) {
  const rows = await must(supabase.from('site_settings').select('value').eq('key', SETTING_KEY));
  let cfg; try { cfg = normalizeCfg(rows[0] ? JSON.parse(rows[0].value) : null); } catch { cfg = normalizeCfg(null); }
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let editId = pickId(cfg);
  const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sel = (path, o, v) => `<select data-p="${path}">${Object.entries(o).map(([k, l]) => `<option value="${E(k)}" ${k === v ? 'selected' : ''}>${E(l)}</option>`).join('')}</select>`;
  const txt = (label, path, v, ph = '', area = false) => `<div class="field"><label>${label}</label>${area ? `<textarea data-p="${path}" rows="3" maxlength="400" placeholder="${E(ph)}">${E(v)}</textarea>` : `<input data-p="${path}" maxlength="200" value="${E(v)}" placeholder="${E(ph)}">`}</div>`;
  const num = (label, path, v, min, max, step) => `<div class="field"><label>${label}</label><input data-p="${path}" data-n="1" type="number" min="${min}" max="${max}" step="${step}" value="${v ?? ''}"></div>`;
  const clr = (label, path, v) => `<div class="field"><label>${label}</label><input data-p="${path}" type="color" value="${E(v)}" style="width:100%;height:42px;padding:3px"></div>`;
  const chk = (label, path, v) => `<label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" data-p="${path}" data-b="1" ${v ? 'checked' : ''}> ${label}</label>`;
  const setPath = (o, path, val) => { const k = path.split('.'); let c = o; for (let i = 0; i < k.length - 1; i++) { if (c[k[i]] === undefined) c[k[i]] = /^\d+$/.test(k[i + 1]) ? [] : {}; c = c[k[i]]; } c[k[k.length - 1]] = val; };
  const isCustom = () => !!cfg.custom[editId];
  const editable = () => { if (isCustom()) return cfg.custom[editId]; if (!cfg.themes[editId]) cfg.themes[editId] = clone(allThemes(cfg)[editId]); return cfg.themes[editId]; };

  const draw = () => {
    const all = allThemes(cfg); const t = all[editId] || all.padrao; if (!all[editId]) editId = 'padrao';
    const fx = [0, 1].map((i) => ({ type: 'none', count: 40, speed: 1, size: 1, wind: 0, color: '', chars: '', ...(t.fx?.[i] || {}) }));
    const names = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, `${v.emoji || ''} ${v.label}`]));
    const fxBox = (i) => `<div class="card" style="margin:0"><h3 style="margin:0 0 8px">Efeito ${i + 1}${i ? ' (opcional)' : ''}</h3><div class="field"><label>Tipo</label>${sel(`fx.${i}.type`, FX_TYPES, fx[i].type)}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">${num('Quantidade', `fx.${i}.count`, fx[i].count, 0, 200, 1)}${num('Velocidade', `fx.${i}.speed`, fx[i].speed, 0.3, 3, 0.1)}${num('Tamanho', `fx.${i}.size`, fx[i].size, 0.5, 2.5, 0.1)}${num('Vento', `fx.${i}.wind`, fx[i].wind, -2, 2, 0.1)}</div>
      ${txt('Cor (vazio = automática)', `fx.${i}.color`, fx[i].color, '#ffffff')}${txt('Emojis (só para "Emojis a cair" e "Folhas")', `fx.${i}.chars`, fx[i].chars, '🎁⭐🎄')}</div>`;
    host.innerHTML = `<style>#th-form input[type=radio],#th-form input[type=checkbox]{width:auto;display:inline-block;margin:0}#th-sched input{width:90px}#th-sched select{width:auto;min-width:230px}#th-form .row>select{width:auto}</style><form id="th-form" novalidate>
    <section class="card"><h2>1 · Qual estação mostrar?</h2>
      <p class="hint">Escolha <b>Automático</b> para o Club mudar sozinho nas datas do calendário (secção 3), ou <b>Fixo</b> para forçar uma estação já.</p>
      <div class="row" style="gap:18px;flex-wrap:wrap;align-items:center">
        <label style="font-weight:600"><input type="radio" name="mode" value="auto" ${cfg.mode === 'auto' ? 'checked' : ''} data-mode> Automático (pelo calendário)</label>
        <label style="font-weight:600"><input type="radio" name="mode" value="manual" ${cfg.mode === 'manual' ? 'checked' : ''} data-mode> Fixo:</label>
        <select data-p="@active" ${cfg.mode === 'manual' ? '' : 'disabled'}>${Object.entries(names).map(([k, l]) => `<option value="${E(k)}" ${k === cfg.active ? 'selected' : ''}>${E(l)}</option>`).join('')}</select>
        ${chk('Efeitos animados (neve, confetis…) ligados', '@fxOn', cfg.fxOn !== false)}</div>
      <h3 style="margin-top:14px">Onde aplicar</h3>
      <div class="row" style="gap:18px;flex-wrap:wrap"><label style="font-weight:600"><input type="checkbox" checked disabled> AFA English Club (sempre)</label>${chk('Site público (início, cursos, contacto…)', '@scope.site', cfg.scope.site !== false)}${chk('Painel da Academia', '@scope.app', cfg.scope.app !== false)}${chk('Loja e Sala de Jogos', '@scope.shop', cfg.scope.shop !== false)}${chk('Mudar também as cores (não só os efeitos)', '@scope.colors', cfg.scope.colors !== false)}</div>
      <p class="hint">Na guirlanda e na faixa de aviso: aparecem no Club e no site público. No painel e na loja só entram efeitos discretos.</p>
      <p class="hint" style="margin-top:10px">Agora está a ser mostrado: <b>${E(names[pickId(cfg)])}</b></p></section>
    <section class="card"><h2>2 · Editar uma estação</h2>
      <div class="row" style="gap:10px;flex-wrap:wrap"><div class="field" style="min-width:240px;margin:0"><label>Estação a editar</label><select id="th-edit">${Object.entries(names).map(([k, l]) => `<option value="${E(k)}" ${k === editId ? 'selected' : ''}>${E(l)}</option>`).join('')}</select></div>
        <button type="button" class="btn" id="th-new">+ Nova estação (cópia desta)</button>
        ${isCustom() ? '<button type="button" class="btn btn-danger" id="th-del">Apagar esta estação</button>' : '<button type="button" class="btn" id="th-reset">Repor original</button>'}</div>
      ${isCustom() ? `<div style="display:grid;grid-template-columns:90px 1fr;gap:8px;margin-top:8px">${txt('Emoji', 'emoji', t.emoji, '🎃')}${txt('Nome da estação', 'label', t.label, 'Ex.: Black Friday')}</div>` : ''}
      <h3 style="margin-top:16px">Cores</h3>
      <div id="th-pv" style="height:70px;border-radius:18px;margin-bottom:10px;background:linear-gradient(135deg,${t.c.pri},${t.c.pri2});border:4px solid ${t.c.card};box-shadow:0 0 0 3px ${t.c.acc};display:flex;align-items:center;padding:0 18px;color:#fff;font-weight:800">${E(t.emoji)} ${E(t.label)}<span style="margin-left:auto;background:${t.c.acc2};padding:5px 14px;border-radius:99px;font-size:.8rem">Pré-visualização</span></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">${clr('Fundo da página', 'c.bg', t.c.bg)}${clr('Fundo (degradê)', 'c.bg2', t.c.bg2)}${clr('Cartões', 'c.card', t.c.card)}${clr('Texto', 'c.ink', t.c.ink)}${clr('Texto suave', 'c.mut', t.c.mut)}${clr('Cor principal (menu, herói)', 'c.pri', t.c.pri)}${clr('Cor secundária', 'c.pri2', t.c.pri2)}${clr('Destaque 1 (dourado…)', 'c.acc', t.c.acc)}${clr('Destaque 2 (vermelho…)', 'c.acc2', t.c.acc2)}</div>
      <h3 style="margin-top:16px">Topo da página inicial</h3>
      <p class="hint">No título use <code>{nome}</code> para o nome do membro, <code>*palavra*</code> para destacar e Enter para mudar de linha.</p>
      ${txt('Etiqueta pequena', 'hero.kicker', t.hero.kicker)}${txt('Título', 'hero.title', t.hero.title, '', true)}${txt('Texto', 'hero.text', t.hero.text, '', true)}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px"><div class="field"><label>Ilustração</label>${sel('hero.art', ARTS, t.hero.art)}</div><div class="field"><label>Padrão do fundo</label>${sel('deco.pattern', PATTERNS, t.deco.pattern)}</div></div>
      <div class="field"><label>Foto de fundo do topo (opcional — substitui a ilustração)</label>${txt('', 'hero.image', t.hero.image, 'https://… ou carregue um ficheiro abaixo')}<input type="file" id="th-img" accept="image/jpeg,image/png,image/webp"><small class="hint">JPG, PNG ou WebP até 3 MB. Deixe o endereço vazio para voltar à ilustração.</small></div>
      <h3 style="margin-top:16px">Decoração</h3>
      <div class="row" style="gap:18px;flex-wrap:wrap">${chk('Guirlanda de luzes no topo', 'deco.garland', t.deco.garland)}${chk('Neve acumulada em baixo', 'deco.frost', t.deco.frost)}</div>
      ${txt('Faixa de aviso por cima da página (vazio = sem faixa)', 'deco.ribbon', t.deco.ribbon, '🎁 Promoção de Natal…')}${txt('Ligação da faixa (https://…, opcional)', 'deco.ribbonUrl', t.deco.ribbonUrl, 'https://wa.me/…')}
      <h3 style="margin-top:16px">Efeitos animados</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px">${fxBox(0)}${fxBox(1)}</div></section>
    <section class="card"><h2>3 · Calendário automático</h2>
      <p class="hint">Datas no formato <b>MM-DD</b> (mês-dia). Vale a primeira linha que incluir o dia de hoje; fora destas datas aparece o "Padrão". Os períodos podem passar o fim do ano (ex.: 12-27 a 01-06). A Páscoa muda todos os anos: ajuste as datas.</p>
      <div id="th-sched">${cfg.schedule.map((r, i) => `<div class="row" style="gap:8px;margin-bottom:6px;flex-wrap:wrap"><select data-s="${i}.theme">${Object.entries(names).map(([k, l]) => `<option value="${E(k)}" ${k === r.theme ? 'selected' : ''}>${E(l)}</option>`).join('')}</select><input data-s="${i}.from" value="${E(r.from)}" maxlength="5" size="6" placeholder="12-01" aria-label="De"><span>até</span><input data-s="${i}.to" value="${E(r.to)}" maxlength="5" size="6" placeholder="12-26" aria-label="Até"><button type="button" class="btn" data-sdel="${i}">Remover</button></div>`).join('')}</div>
      <button type="button" class="btn" id="th-sadd">+ Adicionar período</button></section>
    <p class="form-error" id="th-err" role="alert"></p>
    <div class="actions" style="position:sticky;bottom:10px;background:var(--white,#fff);padding:10px;border-radius:14px;box-shadow:0 6px 24px #0002"><button type="button" class="btn" id="th-prev">👁 Pré-visualizar no Club</button><button class="btn btn-primary" type="submit">Guardar e publicar</button></div></form>`;
    wire();
  };

  const wire = () => {
    const form = host.querySelector('#th-form'); const err = host.querySelector('#th-err');
    form.addEventListener('input', (ev) => {
      const el = ev.target; const p = el.dataset.p; const s = el.dataset.s;
      if (s) { const [i, k] = s.split('.'); cfg.schedule[Number(i)][k] = el.value.trim(); return; }
      if (!p) return;
      const val = el.dataset.b ? el.checked : el.dataset.n ? Number(el.value) : el.value;
      if (p.startsWith('@')) { setPath(cfg, p.slice(1), val); return; }
      setPath(editable(), p, val);
      if (p.startsWith('c.')) { const c = allThemes(cfg)[editId].c; const pv = host.querySelector('#th-pv'); pv.style.background = `linear-gradient(135deg,${c.pri},${c.pri2})`; pv.style.borderColor = c.card; pv.style.boxShadow = `0 0 0 3px ${c.acc}`; pv.lastElementChild.style.background = c.acc2; }
    });
    form.addEventListener('change', (ev) => {
      const el = ev.target;
      if (el.matches('[data-mode]')) { cfg.mode = el.value; draw(); }
      else if (el.dataset.p === '@active') cfg.active = el.value;
      else if (el.dataset.p === 'fx.0.type' || el.dataset.p === 'fx.1.type' || el.dataset.p === 'hero.art' || el.dataset.p === 'deco.pattern') { /* já guardado */ }
    });
    host.querySelector('#th-edit').addEventListener('change', (ev) => { editId = ev.target.value; draw(); });
    host.querySelector('#th-new').addEventListener('click', () => {
      const base = clone(allThemes(cfg)[editId]); const id = `custom${Date.now().toString(36)}`;
      cfg.custom[id] = { ...base, label: 'Nova estação', emoji: '✨' }; editId = id; draw(); toast('Estação criada. Dê-lhe um nome e edite as cores e efeitos.', 'success');
    });
    host.querySelector('#th-del')?.addEventListener('click', () => { if (!confirm('Apagar esta estação?')) return; delete cfg.custom[editId]; cfg.schedule = cfg.schedule.filter((r) => r.theme !== editId); if (cfg.active === editId) cfg.active = 'padrao'; editId = 'padrao'; draw(); });
    host.querySelector('#th-reset')?.addEventListener('click', () => { delete cfg.themes[editId]; draw(); toast('Estação reposta (guarde para publicar).', 'success'); });
    host.querySelector('#th-sadd').addEventListener('click', () => { cfg.schedule.push({ theme: editId, from: '01-01', to: '01-07' }); draw(); });
    host.querySelectorAll('[data-sdel]').forEach((b) => b.addEventListener('click', () => { cfg.schedule.splice(Number(b.dataset.sdel), 1); draw(); }));
    host.querySelector('#th-img').addEventListener('change', async (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 3 * 1024 * 1024) { err.textContent = 'Use JPG, PNG ou WebP até 3 MB.'; ev.target.value = ''; return; }
      err.textContent = 'A enviar a imagem…';
      try { const path = await uploadPublic(f, 'club', BUCKET); editable().hero.image = storageUrl(path); err.textContent = ''; draw(); toast('Imagem carregada. Guarde para publicar.', 'success'); } catch (e) { err.textContent = friendlyError(e); }
    });
    const check = () => {
      for (const r of cfg.schedule) if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(r.from) || !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(r.to)) return 'Calendário: use datas MM-DD (ex.: 12-25).';
      for (const t of [...Object.values(cfg.themes), ...Object.values(cfg.custom)]) { const im = t.hero?.image; if (im && !/^https:\/\/\S+$/.test(im)) return 'A foto de fundo tem de começar por https://'; const rb = t.deco?.ribbonUrl; if (rb && !/^https:\/\/\S+$/.test(rb)) return 'A ligação da faixa tem de começar por https://'; }
      return '';
    };
    host.querySelector('#th-prev').addEventListener('click', () => {
      const m = check(); if (m) { err.textContent = m; return; } err.textContent = '';
      try { localStorage.setItem('afa-club-preview', JSON.stringify({ ...cfg, mode: 'manual', active: editId })); } catch { /* */ }
      window.open('../club/?preview=1', '_blank', 'noopener');
    });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); const m = check(); if (m) { err.textContent = m; return; } err.textContent = '';
      const json = JSON.stringify(cfg);
      if (json.length > 55000) { err.textContent = 'Definição demasiado grande. Apague estações que não usa.'; return; }
      try { await must(supabase.from('site_settings').upsert([{ key: SETTING_KEY, value: json }], { onConflict: 'key' }).select('key')); toast('Aparência publicada. Os membros veem ao abrir o Club.', 'success'); } catch (e) { err.textContent = friendlyError(e); }
    });
  };
  draw();
}

// ---------------- PÁGINA ----------------
export async function clubAdminPage(el) {
  mount(el, html`${H1('AFA English Club')}<p class="hint">Gestão completa do Clube. Os membros entram em <a href="../club/" target="_blank" rel="noopener">/club/</a> com a mesma conta da Academia.</p><div id="club-tabs"></div>`);
  tabs(el.querySelector('#club-tabs'), [
    { label: 'Resumo', render: statsTab }, { label: '🎨 Aparência', render: themeTab }, { label: 'Membros', render: membersTab }, { label: 'Pagamentos', render: paymentsTab }, { label: 'Planos e preços', render: plansTab },
    { label: 'Materiais', render: contentTab }, { label: 'Salas', render: roomsTab }, { label: 'Sessões', render: sessionsTab },
    { label: 'Desafios', render: challengesTab }, { label: 'Tarefas', render: tasksTab }, { label: 'Entregas', render: submissionsTab },
    { label: 'Eventos', render: eventsTab }, { label: 'Comunicados', render: announcementsTab }, { label: 'Grupos', render: groupsTab },
    { label: 'Moderação', render: moderationTab }, { label: 'Certificados', render: certsTab }, { label: 'Definições', render: settingsTab },
  ]);
}

export const CLUB_ROUTES = [
  { path: 'club', icon: 'target', title: 'AFA English Club', roles: ['admin'], render: clubAdminPage, group: 'AFA ENGLISH CLUB' },
];
