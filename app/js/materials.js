// Materiais + hospedagem num só lugar:
//  - "Materiais do curso": carregar ficheiros para cada curso, publicar/ocultar, apagar;
//  - "Documentos e fichas": a área de ficheiros (relatórios, fichas de professores);
//  - "Armazenamento" (administração): espaço usado, por área e tipo, ficheiros órfãos.
import { supabase } from './supabase.js';
import { html, mount } from './html.js';
import { dateTime, friendlyError } from './format.js';
import { toast, loading, empty, errorBox, icon, pill } from './ui.js';
import { stagger, confetti, shake, animateCounts } from './fx.js';
import { chartCard, donutChart, barChart, ringGauge, fileSize, hydrateCharts, initChartTips } from './charts.js';
import { filesPage, openFile, safeName, validateFile, ALLOWED_MIME, kindOf, confirmDelete, deleteRecordAndFile } from './files.js';
import { hashParams } from './lifecycle.js';
import { STORAGE_BUCKET, STORAGE_LIMIT_MB, STORAGE_QUOTA_MB } from '../config.js';

const KIND_TONE = { PDF: 2, Imagem: 1, Áudio: 3, 'Folha de cálculo': 0, Apresentação: 5, Documento: 4, Outro: 4 };
const KIND_TO_TYPE = { PDF: 'PDF', Documento: 'Documento', 'Folha de cálculo': 'Documento', Apresentação: 'Apresentação', Áudio: 'Áudio', Imagem: 'Outro', Outro: 'Outro' };
const AREA_LABEL = { materials: 'Materiais', documents: 'Documentos', chat: 'Conversas', payments: 'Comprovativos', raiz: 'Outros' };
const AREA_TONE = { materials: 0, documents: 1, chat: 5, payments: 3, raiz: 4 };

// Resumo do armazenamento (puro, testável)
export function summarizeStorage(rows) {
  const byArea = new Map();
  const byKind = new Map();
  let total = 0;
  for (const r of rows) {
    const size = Number(r.size_bytes) || 0;
    total += size;
    const a = AREA_LABEL[r.area] ? r.area : 'raiz';
    byArea.set(a, (byArea.get(a) || 0) + size);
    const k = kindOf(r.mime_type, r.name);
    byKind.set(k, (byKind.get(k) || 0) + size);
  }
  const orphans = rows.filter((r) => !r.linked_to);
  return { total, count: rows.length, byArea, byKind, orphans };
}

export async function materialsHub(el, ctx) {
  const admin = ctx.role === 'admin';
  const tabs = [
    { id: 'curso', label: 'Materiais do curso', icon: 'folder' },
    { id: 'docs', label: ctx.role === 'student' ? 'Fichas' : 'Documentos e fichas', icon: 'file' },
    ...(admin ? [{ id: 'espaco', label: 'Armazenamento', icon: 'cloud' }] : []),
  ];
  const wanted = hashParams().get('tab');
  let active = tabs.some((t) => t.id === wanted) ? wanted : 'curso';
  mount(
    el,
    html`<div class="page-head"><h1 id="page-title" tabindex="-1">Materiais${admin ? ' e hospedagem' : ''}</h1></div>
<p class="intro">${admin
      ? 'Carregue os materiais de cada curso e controle aqui todo o espaço de hospedagem: o que está guardado, quanto ocupa e o que já não está a ser usado.'
      : ctx.role === 'teacher'
        ? 'Materiais dos cursos que leciona e fichas que pode carregar para os seus alunos.'
        : 'Materiais e fichas publicados para os cursos em que está inscrito.'}</p>
<div class="tabs" role="tablist" aria-label="Secções de materiais">${tabs.map((t) => html`<button type="button" role="tab" id="tab-${t.id}" class="tab" data-tab="${t.id}" aria-controls="tabpanel" aria-selected="${t.id === active ? 'true' : 'false'}" tabindex="${t.id === active ? '0' : '-1'}">${icon(t.icon)}<span>${t.label}</span></button>`)}</div>
<div id="tabpanel" role="tabpanel" class="tabpanel"></div>`
  );
  const panel = el.querySelector('#tabpanel');
  initChartTips();

  async function show(id) {
    active = id;
    el.querySelectorAll('[data-tab]').forEach((b) => {
      const on = b.dataset.tab === id;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `tab-${id}`);
    history.replaceState(null, '', `#/materiais${id === 'curso' ? '' : `?tab=${id}`}`);
    const box = document.createElement('div'); // contentor novo: sem ouvintes antigos
    box.className = 'tab-in';
    panel.replaceChildren(box);
    if (id === 'curso') return courseMaterials(box, ctx);
    if (id === 'docs') return filesPage(box, ctx, { embedded: true });
    if (id === 'espaco') return storagePanel(box, ctx, () => show('espaco'));
  }
  el.querySelector('.tabs').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tab]');
    if (b && b.dataset.tab !== active) show(b.dataset.tab);
  });
  el.querySelector('.tabs').addEventListener('keydown', (ev) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
    const i = tabs.findIndex((t) => t.id === active);
    const n = tabs[(i + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    show(n.id).then(() => el.querySelector(`[data-tab="${n.id}"]`)?.focus());
  });
  await show(active);
}

// ---------- materiais do curso ----------
async function courseMaterials(el, ctx) {
  const admin = ctx.role === 'admin';
  mount(el, loading());
  let rows = [];
  let courses = [];
  async function load() {
    const [m, c] = await Promise.all([
      supabase.from('materials').select('*, course:courses!materials_course_id_fkey(name, modality)').order('created_at', { ascending: false }).limit(500),
      admin ? supabase.from('courses').select('id, name, language, modality').order('name') : Promise.resolve({ data: [] }),
    ]);
    if (m.error) throw m.error;
    if (c.error) throw c.error;
    rows = m.data || [];
    courses = c.data || [];
  }
  try {
    await load();
  } catch (e) {
    return mount(el, errorBox(friendlyError(e)));
  }
  mount(
    el,
    html`${admin
      ? html`<section class="upload-card" aria-labelledby="mup-title">
  <h2 id="mup-title">Carregar material</h2>
  <form id="mup-form" novalidate>
    <label class="dropzone" id="mdz" for="mup-file">
      <input id="mup-file" type="file" accept="${ALLOWED_MIME.join(',')}" class="sr-only">
      <span class="dz-ico" aria-hidden="true">${icon('upload')}</span>
      <span class="dz-text"><b>Arraste o ficheiro para aqui</b> ou clique para escolher</span>
      <span class="dz-hint">PDF, Word, Excel, PowerPoint, imagem ou áudio · até ${STORAGE_LIMIT_MB} MB</span>
      <span class="dz-file" id="mdz-file" hidden></span>
    </label>
    <div class="up-grid">
      <div class="field"><label for="mup-title-in">Título <span aria-hidden="true">*</span></label><input id="mup-title-in" maxlength="160" required></div>
      <div class="field"><label for="mup-course">Curso <span aria-hidden="true">*</span></label><select id="mup-course" required><option value="" disabled selected>Selecione…</option>${courses.map((c) => html`<option value="${c.id}">${c.name}${c.modality ? ` — ${c.modality}` : ''}</option>`)}</select></div>
      <div class="field up-desc"><label for="mup-desc">Descrição</label><input id="mup-desc" maxlength="1000"></div>
    </div>
    <label class="check"><input type="checkbox" id="mup-pub" checked> Publicar já para os alunos do curso</label>
    <div class="up-progress" id="mup-prog" hidden><span></span></div>
    <p class="form-error" id="mup-error" role="alert"></p>
    <div class="actions"><button type="submit" class="btn btn-primary" id="mup-btn">${icon('upload')} Carregar material</button></div>
  </form>
</section>`
      : ''}
<div class="toolbar">
  <label class="sr-only" for="mq">Pesquisar materiais</label><input type="search" id="mq" placeholder="Pesquisar materiais…" autocomplete="off">
  <span class="count" id="mcount" role="status"></span>
</div>
<div id="mlist"></div>`
  );
  const listEl = el.querySelector('#mlist');
  const qEl = el.querySelector('#mq');
  const countEl = el.querySelector('#mcount');

  function paint() {
    const term = qEl.value.trim().toLowerCase();
    const shown = rows.filter((r) => !term || `${r.title} ${r.description} ${r.course?.name} ${r.file_name}`.toLowerCase().includes(term));
    countEl.textContent = `${shown.length} de ${rows.length}`;
    if (!rows.length) return mount(listEl, empty(admin ? 'Ainda não há materiais. Carregue o primeiro acima.' : 'Ainda não há materiais publicados para os seus cursos.'));
    if (!shown.length) return mount(listEl, empty('Nenhum material corresponde à pesquisa.'));
    mount(
      listEl,
      html`<ul class="file-grid">${shown.map((r) => {
        const k = r.mime_type ? kindOf(r.mime_type, r.file_name) : r.file_type || 'Outro';
        return html`<li class="file-card">
  <span class="file-ico tone-bg-${KIND_TONE[k] ?? 4}" aria-hidden="true">${icon('folder')}<em>${k === 'Folha de cálculo' ? 'XLS' : k === 'Apresentação' ? 'PPT' : k === 'Documento' ? 'DOC' : k === 'Imagem' ? 'IMG' : k === 'Áudio' ? 'MP3' : String(k).slice(0, 4)}</em></span>
  <div class="file-body"><strong>${r.title}</strong><small>${r.course?.name || 'Sem curso'}${r.course?.modality ? ` · ${r.course.modality}` : ''}${r.size_bytes ? ` · ${fileSize(r.size_bytes)}` : ''}</small>${r.description ? html`<p>${r.description}</p>` : ''}<small class="file-date">${dateTime(r.created_at)}</small></div>
  <div class="file-actions">
    ${ctx.role !== 'student' ? (r.is_published ? pill('ok', 'Publicado') : pill('off', 'Privado')) : ''}
    ${r.file_path ? html`<button type="button" class="btn btn-small btn-primary" data-open="${r.file_path}">${icon('download')} Abrir</button>` : html`<small class="muted">Sem ficheiro</small>`}
    ${admin ? html`<button type="button" class="btn btn-small" data-pub="${r.id}">${r.is_published ? 'Ocultar' : 'Publicar'}</button><button type="button" class="btn btn-small btn-danger-ghost" data-del="${r.id}">Apagar</button>` : ''}
  </div>
</li>`;
      })}</ul>`
    );
    stagger(listEl, '.file-card');
  }

  el.addEventListener('click', async (ev) => {
    const o = ev.target.closest('[data-open]');
    if (o) return openFile(o.dataset.open);
    const p = ev.target.closest('[data-pub]');
    if (p) {
      const r = rows.find((x) => x.id === p.dataset.pub);
      p.disabled = true;
      const { data, error } = await supabase.from('materials').update({ is_published: !r.is_published }).eq('id', r.id).select('id');
      p.disabled = false;
      if (error || !data?.length) return toast(error ? friendlyError(error) : 'Sem permissão.', 'error');
      r.is_published = !r.is_published;
      toast(r.is_published ? 'Material publicado para os alunos.' : 'Material passou a privado.', 'success');
      return paint();
    }
    const d = ev.target.closest('[data-del]');
    if (d) {
      const r = rows.find((x) => x.id === d.dataset.del);
      if (!r || !(await confirmDelete(`Apagar o material "${r.title}"? O ficheiro também é removido do armazenamento.`))) return;
      d.disabled = true;
      const err = await deleteRecordAndFile('materials', r.id, r.file_path);
      d.disabled = false;
      if (err) return toast(err, 'error');
      rows = rows.filter((x) => x.id !== r.id);
      toast('Material apagado.', 'success');
      paint();
    }
  });
  qEl.addEventListener('input', paint);

  if (admin) {
    const form = el.querySelector('#mup-form');
    const fileIn = form.querySelector('#mup-file');
    const dz = form.querySelector('#mdz');
    const dzFile = form.querySelector('#mdz-file');
    const titleIn = form.querySelector('#mup-title-in');
    const errLine = form.querySelector('#mup-error');
    const prog = form.querySelector('#mup-prog');
    let chosen = null;
    const choose = (file) => {
      errLine.textContent = '';
      const err = validateFile(file);
      if (err) {
        chosen = null;
        dzFile.hidden = true;
        dz.classList.remove('has-file');
        errLine.textContent = err;
        return shake(dz);
      }
      chosen = file;
      dzFile.hidden = false;
      dzFile.textContent = `${file.name} · ${fileSize(file.size)}`;
      dz.classList.add('has-file');
      if (!titleIn.value.trim()) titleIn.value = file.name.replace(/\.[^.]+$/, '').slice(0, 160);
    };
    fileIn.addEventListener('change', () => choose(fileIn.files?.[0]));
    ['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
    dz.addEventListener('drop', (e) => choose(e.dataTransfer?.files?.[0]));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      errLine.textContent = '';
      const title = titleIn.value.trim();
      const courseId = form.querySelector('#mup-course').value;
      const fe = validateFile(chosen);
      if (fe) { errLine.textContent = fe; return shake(dz); }
      if (!title) { errLine.textContent = 'Indique um título.'; titleIn.focus(); return shake(form); }
      if (!courseId) { errLine.textContent = 'Escolha o curso.'; return shake(form); }
      const btn = form.querySelector('#mup-btn');
      btn.disabled = true;
      prog.hidden = false;
      const path = `materials/${ctx.user.id}/${Date.now()}-${safeName(chosen.name)}`;
      const up = await supabase.storage.from(STORAGE_BUCKET).upload(path, chosen, { contentType: chosen.type, upsert: false, cacheControl: '3600' });
      if (up.error) {
        btn.disabled = false;
        prog.hidden = true;
        errLine.textContent = /mime|type/i.test(up.error.message || '') ? 'Tipo de ficheiro não aceite pelo servidor.' : friendlyError(up.error);
        return shake(form);
      }
      const { data, error } = await supabase
        .from('materials')
        .insert({
          title,
          course_id: courseId,
          description: form.querySelector('#mup-desc').value.trim() || null,
          is_published: form.querySelector('#mup-pub').checked,
          file_path: path,
          file_type: KIND_TO_TYPE[kindOf(chosen.type, chosen.name)] || 'Outro',
          file_name: chosen.name.slice(0, 200),
          mime_type: chosen.type,
          size_bytes: chosen.size,
        })
        .select('id');
      btn.disabled = false;
      prog.hidden = true;
      if (error || !data?.length) {
        await supabase.storage.from(STORAGE_BUCKET).remove([path]);
        errLine.textContent = error ? friendlyError(error) : 'Não foi possível registar o material.';
        return shake(form);
      }
      toast('Material carregado.', 'success');
      confetti(btn);
      form.reset();
      form.querySelector('#mup-pub').checked = true;
      chosen = null;
      dzFile.hidden = true;
      dz.classList.remove('has-file');
      try { await load(); } catch (e) { toast(friendlyError(e), 'error'); }
      paint();
    });
  }
  paint();
}

// ---------- armazenamento (hospedagem) ----------
async function storagePanel(el, ctx, reload) {
  mount(el, loading());
  const { data, error } = await supabase.rpc('storage_overview');
  if (error) return mount(el, errorBox(friendlyError(error)));
  const rows = data || [];
  const s = summarizeStorage(rows);
  const quota = (STORAGE_QUOTA_MB || 1024) * 1048576;
  const usedPct = (s.total / quota) * 100;
  const areaData = [...s.byArea.entries()].map(([k, v]) => ({ label: AREA_LABEL[k] || k, value: v, tone: AREA_TONE[k] ?? 4 }));
  const kindData = [...s.byKind.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, value: v }));
  const biggest = [...rows].sort((a, b) => b.size_bytes - a.size_bytes).slice(0, 8);
  mount(
    el,
    html`<div class="chart-grid">
  <section class="chart-card stat-strip span-all"><div class="stat"><span>Ficheiros guardados</span><b data-count="${s.count}">${s.count}</b></div><div class="stat"><span>Espaço usado</span><b>${fileSize(s.total)}</b></div><div class="stat"><span>Espaço do plano</span><b>${fileSize(quota)}</b></div><div class="stat"><span>Sem utilização</span><b data-count="${s.orphans.length}">${s.orphans.length}</b></div></section>
  ${chartCard('Ocupação da hospedagem', `${fileSize(s.total)} de ${fileSize(quota)}`, ringGauge(usedPct, 'usado'))}
  ${chartCard('Espaço por área', 'Materiais, documentos, conversas e comprovativos', donutChart(areaData, { center: fileSize(s.total), centerLabel: 'Total', format: fileSize, ariaLabel: 'Espaço por área' }))}
  ${chartCard('Espaço por tipo de ficheiro', '', barChart(kindData, { format: fileSize, ariaLabel: 'Espaço por tipo' }))}
</div>
<section class="chart-card store-list" aria-labelledby="big-title"><header class="chart-head"><h2 id="big-title">Maiores ficheiros</h2><p>Onde está a ser usado mais espaço</p></header>
${biggest.length ? html`<ul class="store-rows">${biggest.map((r) => storeRow(r))}</ul>` : empty('O armazenamento ainda está vazio.')}</section>
<section class="chart-card store-list" aria-labelledby="orph-title"><header class="chart-head"><h2 id="orph-title">Ficheiros sem utilização</h2><p>Guardados mas sem ligação a nenhum material, documento, conversa ou pagamento. Pode apagá-los para libertar espaço.</p></header>
${s.orphans.length ? html`<ul class="store-rows">${s.orphans.map((r) => storeRow(r, true))}</ul>` : empty('Nenhum ficheiro órfão. Está tudo organizado.')}</section>`
  );
  animateCounts(el);
  hydrateCharts(el);
  el.addEventListener('click', async (ev) => {
    const o = ev.target.closest('[data-open]');
    if (o) return openFile(o.dataset.open);
    const d = ev.target.closest('[data-rm]');
    if (!d) return;
    if (!(await confirmDelete(`Apagar definitivamente "${d.dataset.rm.split('/').pop()}" do armazenamento?`))) return;
    d.disabled = true;
    const rm = await supabase.storage.from(STORAGE_BUCKET).remove([d.dataset.rm]);
    if (rm.error || !rm.data?.length) {
      d.disabled = false;
      return toast(rm.error ? friendlyError(rm.error) : 'Não foi possível apagar o ficheiro.', 'error');
    }
    toast('Ficheiro apagado do armazenamento.', 'success');
    reload();
  });
}

function storeRow(r, orphan = false) {
  const name = r.name.split('/').pop().replace(/^\d{10,}-/, '');
  const k = kindOf(r.mime_type, r.name);
  return html`<li class="store-row">
  <span class="file-ico sm tone-bg-${KIND_TONE[k] ?? 4}" aria-hidden="true">${icon('file')}</span>
  <span class="store-name"><b>${name}</b><small>${AREA_LABEL[r.area] || 'Outros'} · ${r.linked_to || 'sem ligação'} · ${dateTime(r.created_at)}</small></span>
  <span class="store-size">${fileSize(r.size_bytes)}</span>
  <span class="store-act"><button type="button" class="btn btn-small" data-open="${r.name}">Abrir</button>${orphan ? html`<button type="button" class="btn btn-small btn-danger-ghost" data-rm="${r.name}">Apagar</button>` : ''}</span>
</li>`;
}
