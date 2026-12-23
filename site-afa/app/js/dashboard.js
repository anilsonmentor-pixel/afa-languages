// Painel inicial por perfil, com indicadores e gráficos.
import { supabase } from './supabase.js';
import { html, mount } from './html.js';
import { money, dateTime, label, friendlyError } from './format.js';
import { loading, empty, errorBox, tile, icon } from './ui.js';
import { greeting, animateCounts, stagger } from './fx.js';
import { areasStrip } from './areas.js';
import {
  chartCard, barChart, areaChart, donutChart, funnelChart, ringGauge,
  lastMonths, sumByMonth, countBy, compactMoney, hydrateCharts, initChartTips,
} from './charts.js';

const dash = (v) => (v === null || v === undefined || v === '' ? '—' : v);

async function count(table, apply) {
  let q = supabase.from(table).select('id', { count: 'exact', head: true });
  if (apply) q = apply(q);
  const { count: n, error } = await q;
  if (error) throw error;
  return n ?? 0;
}
async function rows(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

const HERO_SUB = {
  admin: 'Resumo da academia em tempo real. Toque num cartão para abrir a página correspondente.',
  teacher: 'As suas turmas, aulas e presenças num relance.',
  student: 'O seu percurso na academia: aulas, assiduidade e notas.',
};

function hero(ctx, actions) {
  const first = (ctx.profile.full_name || '').trim().split(/\s+/)[0] || 'bem-vindo';
  const today = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  return html`<section class="hero-band">
  <div class="hero-band-text"><p class="hero-date">${today}</p><h1 id="page-title" tabindex="-1">${greeting()}, ${first}</h1><p>${HERO_SUB[ctx.role] || ''}</p></div>
  ${actions.length ? html`<div class="hero-actions">${actions.map((a) => html`<a class="hero-action" href="${a.href}">${icon(a.icon)}<span>${a.label}</span></a>`)}</div>` : ''}
  <span class="hero-glow" aria-hidden="true"></span>
</section>`;
}

function upcomingList(lessons) {
  return chartCard(
    'Próximas aulas',
    'As cinco aulas seguintes no calendário.',
    lessons.length
      ? html`<ol class="timeline">${lessons.map((l) => {
          const d = l.starts_at ? new Date(l.starts_at) : null;
          return html`<li><span class="tl-date"><b>${d ? d.getDate() : '—'}</b><small>${d ? d.toLocaleDateString('pt-PT', { month: 'short' }) : ''}</small></span><span class="tl-body"><strong>${l.title}</strong><small>${dash(l.course?.name)} · ${dateTime(l.starts_at)}</small></span>${l.meeting_url && /^https?:\/\//i.test(l.meeting_url) ? html`<a class="btn btn-small" href="${l.meeting_url}" target="_blank" rel="noopener noreferrer">Entrar</a>` : ''}</li>`;
        })}</ol>`
      : empty('Não há aulas agendadas.')
  );
}

const ENR_TONES = { pending: 3, active: 1, completed: 0, cancelled: 2 };
const LEAD_TONES = { new: 1, contacted: 4, interested: 3, enrolled: 0, lost: 2 };

export async function dashboardPage(el, ctx) {
  mount(el, html`<h1 id="page-title" tabindex="-1">Início</h1>${loading()}`);
  const nowIso = new Date().toISOString();
  initChartTips();
  try {
    const nextLessonsQ = supabase
      .from('lessons')
      .select('id, title, starts_at, meeting_url, course:courses!lessons_course_id_fkey(name)')
      .gte('starts_at', nowIso)
      .order('starts_at', { ascending: true })
      .limit(5);

    let body;
    if (ctx.role === 'admin') {
      const months = lastMonths(6);
      const since = new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1).toISOString();
      const [students, courses, pendEnr, pendPay, newLeads, upcoming, pays, enrs, leads, att, next] = await Promise.all([
        count('profiles', (q) => q.eq('user_type', 'student')),
        count('courses', (q) => q.eq('active', true)),
        count('enrollments', (q) => q.eq('status', 'pending')),
        count('payments', (q) => q.eq('status', 'pending')),
        count('leads', (q) => q.eq('status', 'new')),
        count('lessons', (q) => q.gte('starts_at', nowIso)),
        rows(supabase.from('payments').select('amount, status, paid_at, created_at').gte('created_at', since).limit(2000)),
        rows(supabase.from('enrollments').select('status, created_at, course:courses!enrollments_course_id_fkey(name)').limit(2000)),
        rows(supabase.from('leads').select('status, source, created_at').limit(2000)),
        rows(supabase.from('attendance').select('status').limit(5000)),
        rows(nextLessonsQ),
      ]);
      const confirmed = pays.filter((p) => p.status === 'confirmed');
      const revenue = sumByMonth(confirmed.map((p) => ({ ...p, when: p.paid_at || p.created_at })), { dateKey: 'when', valueKey: 'amount', months });
      const revenueTotal = revenue.reduce((a, d) => a + d.value, 0);
      const pendingAmount = pays.filter((p) => p.status === 'pending').reduce((a, p) => a + Number(p.amount || 0), 0);
      const enrPerMonth = sumByMonth(enrs, { dateKey: 'created_at', months });
      const enrStatus = countBy(enrs, 'status', ['active', 'pending', 'completed', 'cancelled']).map((d) => ({ label: label('enrollment', d.key), value: d.value, tone: ENR_TONES[d.key] }));
      const leadFunnel = countBy(leads, 'status', ['new', 'contacted', 'interested', 'enrolled', 'lost']).map((d) => ({ label: label('lead', d.key), value: d.value, tone: LEAD_TONES[d.key] }));
      const fromSite = leads.filter((l) => l.source === 'website').length;
      const reg = att.filter((a) => a.status !== 'pending');
      const rate = reg.length ? (reg.filter((a) => a.status === 'present' || a.status === 'late').length / reg.length) * 100 : null;
      const byCourse = new Map();
      enrs.filter((e) => e.status === 'active').forEach((e) => byCourse.set(e.course?.name || 'Sem curso', (byCourse.get(e.course?.name || 'Sem curso') || 0) + 1));
      const courseBars = [...byCourse.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v], i) => ({ label: k, value: v, tone: i % 6 }));

      body = html`${hero(ctx, [
        { href: '#/inscricoes', icon: 'clipboard', label: 'Nova inscrição' },
        { href: '#/pagamentos', icon: 'card', label: 'Registar pagamento' },
        { href: '#/ficheiros', icon: 'cloud', label: 'Carregar ficheiro' },
      ])}
<div class="tiles">${[
        tile(students, 'Alunos', 'users', '#/alunos'),
        tile(courses, 'Cursos ativos', 'book', '#/cursos'),
        tile(pendEnr, 'Inscrições pendentes', 'clipboard', '#/inscricoes'),
        tile(pendPay, 'Pagamentos pendentes', 'card', '#/pagamentos'),
        tile(newLeads, 'Leads novos', 'target', '#/leads'),
        tile(upcoming, 'Aulas futuras', 'calendar', '#/aulas'),
      ]}</div>
<div class="chart-grid">
  ${chartCard('Receita confirmada', html`Últimos 6 meses · <b>${money(revenueTotal)}</b>${pendingAmount ? html` · <span class="muted-warn">${money(pendingAmount)} pendentes</span>` : ''}`, areaChart(revenue, { format: compactMoney, ariaLabel: 'Receita confirmada por mês' }), 'span-2')}
  ${chartCard('Assiduidade geral', 'Presentes e atrasados sobre as presenças registadas.', rate === null ? empty('Ainda não há presenças registadas.') : ringGauge(rate, 'Assiduidade'))}
  ${chartCard('Inscrições por estado', `${enrs.length} inscrições no total.`, donutChart(enrStatus, { centerLabel: 'Inscrições', ariaLabel: 'Inscrições por estado' }))}
  ${chartCard('Novas inscrições', 'Por mês, nos últimos 6 meses.', barChart(enrPerMonth, { ariaLabel: 'Novas inscrições por mês' }))}
  ${chartCard('Funil de leads', html`${fromSite} vieram do formulário do site.`, funnelChart(leadFunnel, { ariaLabel: 'Leads por estado' }))}
  ${chartCard('Alunos ativos por curso', 'Inscrições ativas em cada curso.', funnelChart(courseBars, { ariaLabel: 'Alunos ativos por curso' }), 'span-2')}
  ${upcomingList(next)}
</div>`;
    } else if (ctx.role === 'teacher') {
      const [upcoming, courses, att, next] = await Promise.all([
        count('lessons', (q) => q.gte('starts_at', nowIso)),
        count('courses'),
        rows(supabase.from('attendance').select('status').limit(5000)),
        rows(nextLessonsQ),
      ]);
      const attDist = countBy(att, 'status', ['present', 'late', 'absent', 'pending']).map((d, i) => ({ label: label('attendance', d.key), value: d.value, tone: [0, 3, 2, 4][i] }));
      body = html`${hero(ctx, [
        { href: '#/presencas', icon: 'check', label: 'Registar presenças' },
        { href: '#/ficheiros', icon: 'cloud', label: 'Carregar ficha' },
      ])}
<div class="tiles">${[tile(upcoming, 'Aulas futuras', 'calendar', '#/aulas'), tile(courses, 'Cursos que leciona', 'book', '#/cursos'), tile(att.length, 'Presenças registadas', 'check', '#/presencas')]}</div>
<div class="chart-grid">
  ${chartCard('Presenças nas suas aulas', 'Distribuição de todos os registos.', donutChart(attDist, { centerLabel: 'Registos', ariaLabel: 'Presenças por estado' }))}
  ${upcomingList(next)}
</div>`;
    } else {
      const [active, pendPay, upcoming, att, next] = await Promise.all([
        count('enrollments', (q) => q.eq('status', 'active')),
        count('payments', (q) => q.eq('status', 'pending')),
        count('lessons', (q) => q.gte('starts_at', nowIso)),
        rows(supabase.from('attendance').select('status, score, created_at, lesson:lessons!attendance_lesson_id_fkey(title, starts_at)').order('created_at', { ascending: true }).limit(200)),
        rows(nextLessonsQ),
      ]);
      const reg = att.filter((a) => a.status !== 'pending');
      const rate = reg.length ? (reg.filter((a) => a.status === 'present' || a.status === 'late').length / reg.length) * 100 : null;
      const scores = att.filter((a) => a.score !== null && a.score !== undefined).slice(-10).map((a, i) => ({ label: a.lesson?.starts_at ? new Date(a.lesson.starts_at).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) : `#${i + 1}`, value: Number(a.score) }));
      body = html`${hero(ctx, [
        { href: '#/aulas', icon: 'calendar', label: 'As minhas aulas' },
        { href: '#/ficheiros', icon: 'cloud', label: 'Materiais e fichas' },
      ])}
<div class="tiles">${[tile(active, 'Inscrições ativas', 'clipboard', '#/inscricoes'), tile(pendPay, 'Pagamentos pendentes', 'card', '#/pagamentos'), tile(upcoming, 'Aulas futuras', 'calendar', '#/aulas')]}</div>
<div class="chart-grid">
  ${chartCard('Assiduidade', 'Presenças sobre as aulas registadas.', rate === null ? empty('Ainda não há presenças registadas.') : ringGauge(rate, 'Assiduidade'))}
  ${chartCard('Evolução das notas', 'Últimas avaliações (0–100).', areaChart(scores, { max: 100, ariaLabel: 'Evolução das notas' }), 'span-2')}
  ${upcomingList(next)}
</div>`;
    }
    mount(el, html`${body}${areasStrip(ctx.role)}`);
    stagger(el, '.tile, .chart-card, .timeline li');
    animateCounts(el);
    hydrateCharts(el);
  } catch (e) {
    mount(el, html`<h1 id="page-title" tabindex="-1">Início</h1>${errorBox(friendlyError(e))}`);
  }
}

// Desempenho do aluno: anel de assiduidade, evolução das notas e tabela.
export async function performancePage(el) {
  mount(el, html`<h1 id="page-title" tabindex="-1">O meu desempenho</h1>${loading()}`);
  initChartTips();
  try {
    const data = await rows(
      supabase
        .from('attendance')
        .select('id, status, score, notes, created_at, lesson:lessons!attendance_lesson_id_fkey(title, starts_at)')
        .order('created_at', { ascending: false })
        .limit(200)
    );
    if (!data.length) {
      mount(el, html`<h1 id="page-title" tabindex="-1">O meu desempenho</h1>${empty('Ainda não há presenças nem notas registadas.')}`);
      return;
    }
    const registered = data.filter((r) => r.status !== 'pending');
    const attended = registered.filter((r) => r.status === 'present' || r.status === 'late').length;
    const rate = registered.length ? Math.round((attended / registered.length) * 100) : null;
    const scored = data.filter((r) => r.score !== null && r.score !== undefined);
    const avg = scored.length ? (scored.reduce((a, b) => a + Number(b.score), 0) / scored.length).toFixed(1) : null;
    const series = [...scored].reverse().slice(-12).map((r, i) => ({ label: r.lesson?.starts_at ? new Date(r.lesson.starts_at).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) : `#${i + 1}`, value: Number(r.score) }));
    const dist = countBy(data, 'status', ['present', 'late', 'absent', 'pending']).map((d, i) => ({ label: label('attendance', d.key), value: d.value, tone: [0, 3, 2, 4][i] }));
    mount(
      el,
      html`<h1 id="page-title" tabindex="-1">O meu desempenho</h1>
<div class="tiles">${tile(rate === null ? '—' : `${rate}%`, 'Assiduidade', 'check')}${tile(avg ?? '—', 'Nota média', 'chart')}${tile(registered.length, 'Aulas registadas', 'calendar')}</div>
<div class="chart-grid">
  ${chartCard('Evolução das notas', 'Últimas avaliações (0–100).', areaChart(series, { max: 100, ariaLabel: 'Evolução das notas' }), 'span-2')}
  ${chartCard('Presenças', 'Distribuição por estado.', donutChart(dist, { centerLabel: 'Aulas', ariaLabel: 'Presenças por estado' }))}
</div>
<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Aula</th><th scope="col">Data</th><th scope="col">Presença</th><th scope="col">Nota</th><th scope="col">Observações</th></tr></thead><tbody>${data.map((r) => html`<tr><td data-label="Aula">${dash(r.lesson?.title)}</td><td data-label="Data">${dateTime(r.lesson?.starts_at)}</td><td data-label="Presença">${label('attendance', r.status)}</td><td data-label="Nota">${r.score === null || r.score === undefined ? '—' : html`<span class="score"><span class="score-bar" data-v="${Number(r.score)}"></span><b>${r.score}</b></span>`}</td><td data-label="Observações">${dash(r.notes)}</td></tr>`)}</tbody></table></div>`
    );
    stagger(el, '.tile, .chart-card, tbody tr');
    animateCounts(el);
    hydrateCharts(el);
  } catch (e) {
    mount(el, html`<h1 id="page-title" tabindex="-1">O meu desempenho</h1>${errorBox(friendlyError(e))}`);
  }
}
