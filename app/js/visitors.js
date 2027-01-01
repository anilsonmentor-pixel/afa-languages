// Visitantes do site: quem entra (anónimo), por onde chega, o que vê e quem se torna
// lead (preencheu um formulário) e depois aluno (criou conta).
import { supabase } from './supabase.js';
import { html, mount } from './html.js';
import { friendlyError, label, dateTime } from './format.js';
import { loading, empty, errorBox, tile, pill, icon } from './ui.js';
import { stagger, animateCounts } from './fx.js';
import { chartCard, areaChart, barChart, donutChart, funnelChart, hydrateCharts, initChartTips } from './charts.js';

const PAGE_NAMES = {
  '/': 'Início', '/index.html': 'Início', '/cursos.html': 'Cursos', '/sobre.html': 'Sobre nós', '/modalidades.html': 'Modalidades',
  '/contacto.html': 'Contacto', '/atendimento.html': 'Atendimento', '/inscricao.html': 'Inscrição', '/login.html': 'Área do aluno',
  '/servicos.html': 'Serviços', '/curso-ingles.html': 'Curso de Inglês',
};

export function pageName(path) {
  const p = String(path || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const file = p.slice(p.lastIndexOf('/')) || '/';
  return PAGE_NAMES[file] || PAGE_NAMES[p] || file.replace(/^\//, '').replace(/\.html$/, '').replace(/[-_]/g, ' ') || 'Início';
}

// Origem: UTM > referência externa > direto
export function sourceOf(row) {
  if (row.utm_source) return String(row.utm_source).toLowerCase();
  const r = String(row.referrer || '');
  if (!r) return 'direto';
  let host = r;
  try { host = new URL(r).hostname; } catch { /* manter */ }
  host = host.replace(/^www\./, '').replace(/^m\./, '').replace(/^l\./, '').replace(/^lm\./, '');
  if (/facebook|fb\.com/.test(host)) return 'facebook';
  if (/instagram/.test(host)) return 'instagram';
  if (/google\./.test(host)) return 'google';
  if (/whatsapp|wa\.me/.test(host)) return 'whatsapp';
  if (/tiktok/.test(host)) return 'tiktok';
  if (/bing\./.test(host)) return 'bing';
  return host || 'direto';
}

export function dailySeries(rows, days, now = new Date()) {
  const keys = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  const visitors = new Map(keys.map((k) => [k, new Set()]));
  for (const r of rows) {
    const d = new Date(r.created_at);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    visitors.get(k)?.add(r.visitor_id);
  }
  return keys.map((k) => ({ label: `${k.slice(8)}/${k.slice(5, 7)}`, value: visitors.get(k).size }));
}

export function topCounts(items, n = 6) {
  const m = new Map();
  for (const x of items) m.set(x, (m.get(x) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ label: k, value: v }));
}

export function journeys(rows, leads) {
  const byV = new Map();
  for (const r of rows) {
    let j = byV.get(r.visitor_id);
    if (!j) {
      j = { visitor_id: r.visitor_id, first: r.created_at, last: r.created_at, pages: 0, clicks: 0, forms: 0, source: null, device: r.device, paths: [] };
      byV.set(r.visitor_id, j);
    }
    if (r.created_at < j.first) j.first = r.created_at;
    if (r.created_at > j.last) j.last = r.created_at;
    if (r.event === 'page') {
      j.pages++;
      j.paths.push([r.created_at, pageName(r.path)]);
    }
    if (r.event === 'whatsapp' || r.event === 'cta') j.clicks++;
    if (r.event === 'form_submit') j.forms++;
    if (!j.source || (j.source === 'direto' && sourceOf(r) !== 'direto')) j.source = sourceOf(r);
  }
  const leadBy = new Map(leads.filter((l) => l.visitor_id).map((l) => [l.visitor_id, l]));
  return [...byV.values()]
    .map((j) => ({ ...j, lead: leadBy.get(j.visitor_id) || null, paths: j.paths.sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((p) => p[1]) }))
    .sort((a, b) => (a.last < b.last ? 1 : -1));
}

const DEVICE = { mobile: 'Telemóvel', tablet: 'Tablet', desktop: 'Computador' };

export async function visitorsPage(el) {
  mount(el, html`<h1 id="page-title" tabindex="-1">Visitantes do site</h1>${loading()}`);
  initChartTips();
  let days = 30;

  async function render() {
    const since = new Date(Date.now() - days * 86400000).toISOString();
    const [v, f, l] = await Promise.all([
      supabase.from('site_visits').select('visitor_id, session_id, event, path, referrer, utm_source, device, created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(20000),
      supabase.rpc('visitor_funnel', { p_days: days }),
      supabase.from('leads').select('id, full_name, status, form, visitor_id, profile_id, created_at').gte('created_at', since).limit(2000),
    ]);
    const err = v.error || f.error || l.error;
    if (err) return mount(el, html`<h1 id="page-title" tabindex="-1">Visitantes do site</h1>${errorBox(friendlyError(err))}`);
    const rows = v.data || [];
    const leads = l.data || [];
    const fu = (f.data && f.data[0]) || { visitors: 0, visits: 0, leads: 0, inscricoes: 0, alunos: 0 };
    const pages = rows.filter((r) => r.event === 'page');
    const visitors = new Set(rows.map((r) => r.visitor_id)).size;
    const sessions = new Set(pages.map((r) => r.session_id).filter(Boolean)).size;
    const wa = rows.filter((r) => r.event === 'whatsapp').length;
    const conv = visitors ? Math.round((Number(fu.leads) / visitors) * 1000) / 10 : 0;
    const series = dailySeries(rows, Math.min(days, 30));
    const topPages = topCounts(pages.map((r) => pageName(r.path)), 7);
    const firstByV = new Map();
    [...rows].reverse().forEach((r) => { if (!firstByV.has(r.visitor_id)) firstByV.set(r.visitor_id, r); });
    const sources = topCounts([...firstByV.values()].map(sourceOf), 6).map((d, i) => ({ ...d, tone: i }));
    const devices = topCounts([...firstByV.values()].map((r) => DEVICE[r.device] || 'Outro'), 3).map((d, i) => ({ ...d, tone: i }));
    const funnel = [
      { label: 'Visitantes', value: Number(fu.visitors), tone: 0 },
      { label: 'Leads (fichas e pedidos)', value: Number(fu.leads), tone: 1 },
      { label: 'Fichas de inscrição', value: Number(fu.inscricoes), tone: 3 },
      { label: 'Alunos com conta', value: Number(fu.alunos), tone: 2 },
    ];
    const list = journeys(rows, leads).slice(0, 60);

    mount(
      el,
      html`<div class="page-head"><h1 id="page-title" tabindex="-1">Visitantes do site</h1>
  <label class="sr-only" for="vd">Período</label><select id="vd" class="period">${[7, 30, 90].map((d) => html`<option value="${d}" ${d === days ? html`selected` : ''}>Últimos ${d} dias</option>`)}</select></div>
<p class="intro">Cada pessoa que entra no site é contada como visitante (de forma anónima). Quem preenche um formulário passa a lead e quem cria conta passa a aluno. Quem tem "Não rastrear" ativo no browser não é contado.</p>
<div class="tiles">${tile(String(visitors), 'Visitantes únicos', 'eye')}${tile(String(pages.length), 'Páginas vistas', 'globe')}${tile(String(sessions), 'Visitas (sessões)', 'calendar')}${tile(String(wa), 'Cliques no WhatsApp', 'chat')}${tile(String(fu.leads), 'Leads', 'target', '#/leads')}${tile(`${conv}%`, 'Visitante → lead', 'chart')}</div>
<div class="chart-grid">
  ${chartCard('Visitantes por dia', `Últimos ${Math.min(days, 30)} dias`, areaChart(series, { ariaLabel: 'Visitantes por dia' }), 'span-2')}
  ${chartCard('Funil de conversão', 'Do primeiro clique à conta de aluno', funnelChart(funnel, { ariaLabel: 'Funil de conversão' }))}
  ${chartCard('Páginas mais vistas', '', barChart(topPages, { ariaLabel: 'Páginas mais vistas' }), 'span-2')}
  ${chartCard('De onde chegam', 'Primeira origem de cada visitante', donutChart(sources, { centerLabel: 'Visitantes', ariaLabel: 'Origem dos visitantes' }))}
  ${chartCard('Dispositivos', '', donutChart(devices, { centerLabel: 'Visitantes', ariaLabel: 'Dispositivos' }))}
</div>
<section class="chart-card" aria-labelledby="vj-title"><header class="chart-head"><h2 id="vj-title">Percurso dos visitantes</h2><p>Os mais recentes primeiro. Os que preencheram formulário aparecem com o nome.</p></header>
${list.length
  ? html`<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Visitante</th><th scope="col">Estado</th><th scope="col">Origem</th><th scope="col">Dispositivo</th><th scope="col">Páginas</th><th scope="col">Percurso</th><th scope="col">Última visita</th></tr></thead><tbody>${list.map((j) => html`<tr>
  <td data-label="Visitante">${j.lead ? html`<b>${j.lead.full_name}</b>` : html`<span class="muted">Anónimo · ${j.visitor_id.slice(0, 6)}</span>`}</td>
  <td data-label="Estado">${j.lead ? (j.lead.profile_id ? pill('ok', 'Aluno') : pill(j.lead.status, `Lead · ${label('lead', j.lead.status)}`)) : j.forms ? pill('soon', 'Formulário') : pill('next', 'Visitante')}</td>
  <td data-label="Origem">${j.source}</td>
  <td data-label="Dispositivo">${DEVICE[j.device] || '—'}</td>
  <td data-label="Páginas">${j.pages}${j.clicks ? html` · ${icon('chat')}${j.clicks}` : ''}</td>
  <td data-label="Percurso" class="journey-cell">${j.paths.slice(0, 6).join(' → ')}${j.paths.length > 6 ? ' …' : ''}</td>
  <td data-label="Última visita">${dateTime(j.last)}</td></tr>`)}</tbody></table></div>`
  : empty('Ainda não há visitas registadas neste período. Os dados começam a aparecer assim que o site atualizado estiver publicado.')}
</section>`
    );
    animateCounts(el);
    hydrateCharts(el);
    stagger(el, '.tile');
    el.querySelector('#vd').addEventListener('change', (e) => {
      days = Number(e.target.value) || 30;
      mount(el, html`<h1 id="page-title" tabindex="-1">Visitantes do site</h1>${loading()}`);
      render();
    });
  }
  await render();
}
