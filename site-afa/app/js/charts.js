// Gráficos leves, sem bibliotecas: barras, área, anel (donut) e funil.
// Gera HTML/SVG com escape automático (html``). Os tamanhos são aplicados depois por
// hydrateCharts(), através de propriedades CSS, porque a CSP bloqueia estilos inline.
// Nada acede ao DOM ao importar (testável em Node).
import { html, raw } from './html.js';
import { reducedMotion } from './fx.js';

const pct = (v, max) => (max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0);
const fmtNum = (n) => Number(n || 0).toLocaleString('pt-PT', { maximumFractionDigits: 1 });

export function chartCard(title, sub, body, extraClass = '') {
  return html`<section class="chart-card ${extraClass}"><header class="chart-head"><h2>${title}</h2>${sub ? html`<p>${sub}</p>` : ''}</header>${body}</section>`;
}

export const noData = (text = 'Ainda não há dados suficientes para este gráfico.') =>
  html`<div class="chart-empty"><span class="chart-empty-ico" aria-hidden="true"></span><p>${text}</p></div>`;

// Barras verticais. data: [{ label, value }]
export function barChart(data, { format = fmtNum, ariaLabel = 'Gráfico de barras' } = {}) {
  if (!data.length || data.every((d) => !d.value)) return noData();
  const raw = Math.max(...data.map((d) => d.value)) * 1.12;
  const max = data.every((d) => Number.isInteger(d.value)) && raw < 1000 ? Math.max(4, Math.ceil(raw / 4) * 4) : raw;
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  return html`<div class="bars" role="img" aria-label="${ariaLabel}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}">
  <div class="bars-grid" aria-hidden="true">${ticks.map((t) => html`<span><em>${format(max * t)}</em></span>`)}</div>
  <div class="bars-cols">${data.map(
    (d, i) => html`<div class="bar-col"><div class="bar" data-v="${pct(d.value, max)}" data-i="${i}" data-tip="${d.label}: ${format(d.value)}" tabindex="0"><span class="bar-val">${format(d.value)}</span></div><span class="bar-label">${d.label}</span></div>`
  )}</div>
</div>`;
}

// Linha com área preenchida. data: [{ label, value }]
export function areaChart(data, { format = fmtNum, ariaLabel = 'Gráfico de evolução', max: fixedMax } = {}) {
  if (data.length < 2 || data.every((d) => !d.value)) return noData();
  const max = fixedMax ?? Math.max(...data.map((d) => d.value)) * 1.15;
  const W = 100;
  const H = 100;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * W, H - pct(d.value, max)]);
  // Curva suave (Catmull-Rom → Bézier)
  let line = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const clampY = (y) => Math.min(H, Math.max(0, y));
    const lo = Math.max(p1[1], p2[1]);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(lo, clampY(p1[1] + (p2[1] - p0[1]) / 6))];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(lo, clampY(p2[1] - (p3[1] - p1[1]) / 6))];
    line += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  const area = `${line} L${W},${H} L0,${H} Z`;
  const every = data.length > 12 ? Math.ceil(data.length / 7) : 1;
  const gid = `g${Math.random().toString(36).slice(2, 8)}`;
  return html`<div class="area" role="img" aria-label="${ariaLabel}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}">
  <div class="area-plot">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" class="area-stop-a"/><stop offset="100%" class="area-stop-b"/></linearGradient></defs>
      <line x1="0" y1="25" x2="100" y2="25" class="area-grid"/><line x1="0" y1="50" x2="100" y2="50" class="area-grid"/><line x1="0" y1="75" x2="100" y2="75" class="area-grid"/>
      <path d="${area}" fill="url(#${gid})" class="area-fill"/>
      <path d="${line}" class="area-line"/>
    </svg>
    ${data.map((d, i) => html`<span class="area-dot" data-x="${pts[i][0]}" data-y="${pts[i][1]}" data-i="${i}" data-tip="${d.label}: ${format(d.value)}" tabindex="0"></span>`)}
  </div>
  <div class="area-labels" aria-hidden="true">${data.map((d, i) => html`<span>${i % every === 0 || i === data.length - 1 ? d.label : ''}</span>`)}</div>
</div>`;
}

// Anel. data: [{ label, value, tone }] — tone: 0..5 (cores da marca)
export function donutChart(data, { center, centerLabel, format = fmtNum, ariaLabel = 'Distribuição' } = {}) {
  const total = data.reduce((a, d) => a + (d.value || 0), 0);
  if (!total) return noData();
  const R = 15.915; // circunferência = 100
  let offset = 25; // começa no topo
  const segs = data
    .filter((d) => d.value > 0)
    .map((d, i) => {
      const share = (d.value / total) * 100;
      const seg = html`<circle class="donut-seg tone-${d.tone ?? i}" cx="21" cy="21" r="${R}" stroke-dasharray="${share.toFixed(3)} ${(100 - share).toFixed(3)}" stroke-dashoffset="${offset.toFixed(3)}" data-i="${i}" data-tip="${d.label}: ${format(d.value)} (${Math.round(share)}%)" tabindex="0"/>`;
      offset -= share;
      return seg;
    });
  return html`<div class="donut-wrap" role="img" aria-label="${ariaLabel}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}">
  <div class="donut">
    <svg viewBox="0 0 42 42" aria-hidden="true"><circle class="donut-track" cx="21" cy="21" r="${R}"/>${segs}</svg>
    <div class="donut-center"><strong>${center ?? format(total)}</strong><span>${centerLabel ?? 'Total'}</span></div>
  </div>
  <ul class="legend">${data.map((d, i) => html`<li><i class="tone-${d.tone ?? i}"></i><span>${d.label}</span><b>${format(d.value)}</b></li>`)}</ul>
</div>`;
}

// Barras horizontais (funil). data: [{ label, value, tone }]
export function funnelChart(data, { format = fmtNum, ariaLabel = 'Funil' } = {}) {
  const max = Math.max(0, ...data.map((d) => d.value));
  if (!max) return noData();
  return html`<ul class="funnel" role="img" aria-label="${ariaLabel}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}">${data.map(
    (d, i) => html`<li><span class="funnel-label">${d.label}</span><span class="funnel-track"><span class="funnel-bar tone-${d.tone ?? i}" data-v="${pct(d.value, max)}" data-i="${i}" data-tip="${d.label}: ${format(d.value)}"></span></span><b>${format(d.value)}</b></li>`
  )}</ul>`;
}

// Anel de progresso simples (0–100).
export function ringGauge(value, label) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  return html`<div class="gauge" role="img" aria-label="${label}: ${Math.round(v)}%"><svg viewBox="0 0 42 42" aria-hidden="true"><circle class="donut-track" cx="21" cy="21" r="15.915"/><circle class="gauge-seg" cx="21" cy="21" r="15.915" data-g="${v.toFixed(2)} ${(100 - v).toFixed(2)}" stroke-dashoffset="25"/></svg><div class="donut-center">${v > 0 && v < 1 ? html`<strong>&lt;1%</strong>` : html`<strong data-count="${Math.round(v)}" data-suffix="%">${Math.round(v)}%</strong>`}<span>${label}</span></div></div>`;
}

// ---------- agregações (puras, testáveis) ----------
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function lastMonths(n, now = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: MONTHS[d.getMonth()] });
  }
  return out;
}

export function sumByMonth(rows, { dateKey, valueKey, months }) {
  const map = new Map(months.map((m) => [m.key, 0]));
  for (const r of rows) {
    const raw = r[dateKey];
    if (!raw) continue;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) continue;
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (map.has(k)) map.set(k, map.get(k) + (valueKey ? Number(r[valueKey]) || 0 : 1));
  }
  return months.map((m) => ({ label: m.label, value: map.get(m.key) }));
}

export function countBy(rows, key, order) {
  const m = new Map(order.map((k) => [k, 0]));
  for (const r of rows) if (m.has(r[key])) m.set(r[key], m.get(r[key]) + 1);
  return order.map((k) => ({ key: k, value: m.get(k) }));
}

export const compactMoney = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} M Kz`;
  if (v >= 1e3) return `${(v / 1e3).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} mil Kz`;
  return `${Math.round(v).toLocaleString('pt-PT')} Kz`;
};

export const fileSize = (b) => {
  const n = Number(b) || 0;
  if (n >= 1073741824) return `${(n / 1073741824).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} GB`;
  if (n >= 1048576) return `${(n / 1048576).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
};

// ---------- ativação no browser ----------
// Aplica tamanhos/posições e dispara as animações de entrada quando o gráfico fica visível.
export function hydrateCharts(root) {
  root.querySelectorAll('[data-v]').forEach((el) => el.style.setProperty('--v', `${el.dataset.v}%`));
  root.querySelectorAll('[data-i]').forEach((el) => el.style.setProperty('--d', `${Number(el.dataset.i) * 70}ms`));
  root.querySelectorAll('[data-g]').forEach((el) => el.style.setProperty('--g', el.dataset.g));
  root.querySelectorAll('.area-dot').forEach((el) => {
    el.style.left = `${el.dataset.x}%`;
    el.style.top = `${el.dataset.y}%`;
  });
  const cards = root.querySelectorAll('.chart-card, .bars, .area, .donut-wrap, .funnel, .gauge');
  if (reducedMotion() || typeof IntersectionObserver !== 'function') {
    cards.forEach((c) => c.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }),
    { threshold: 0.2 }
  );
  cards.forEach((c) => io.observe(c));
}

// Dica flutuante partilhada para todos os gráficos (um só ouvinte global).
let tipReady = false;
export function initChartTips() {
  if (tipReady || typeof document === 'undefined') return;
  tipReady = true;
  const tip = document.getElementById('chart-tip');
  if (!tip) return;
  const show = (el, x, y) => {
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.left = `${Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2))}px`;
    tip.style.top = `${Math.max(8, y - 44)}px`;
  };
  document.addEventListener('pointermove', (ev) => {
    const el = ev.target.closest?.('[data-tip]');
    if (!el) return void (tip.hidden = true);
    show(el, ev.clientX, ev.clientY);
  });
  document.addEventListener('focusin', (ev) => {
    const el = ev.target.closest?.('[data-tip]');
    if (!el) return void (tip.hidden = true);
    const r = el.getBoundingClientRect();
    show(el, r.left + r.width / 2, r.top);
  });
  document.addEventListener('scroll', () => (tip.hidden = true), true);
}

export { raw };
