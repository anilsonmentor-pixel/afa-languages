// Área de ficheiros (hospedagem): carregamento para o Supabase Storage (bucket privado)
// e registo na tabela "documents". As permissões são da base de dados:
//  - administração: carrega, edita e vê tudo;
//  - professor: carrega fichas (worksheet) para os cursos que leciona;
//  - aluno: vê apenas ficheiros publicados dos cursos em que está inscrito.
import { supabase } from './supabase.js';
import { html, raw, mount } from './html.js';
import { dateTime, friendlyError } from './format.js';
import { toast, loading, empty, errorBox, icon, pill } from './ui.js';
import { stagger, confetti, shake, animateCounts } from './fx.js';
import { chartCard, donutChart, fileSize, hydrateCharts, initChartTips } from './charts.js';
import { STORAGE_BUCKET, STORAGE_LIMIT_MB } from '../config.js';

export const ALLOWED_MIME = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'text/csv',
  'image/png', 'image/jpeg', 'image/webp',
  'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/ogg',
];
const CATEGORY = { worksheet: 'Ficha / exercício', report: 'Relatório (interno)', other: 'Outro' };

export function kindOf(mime = '', name = '') {
  const m = String(mime);
  if (m === 'application/pdf' || /\.pdf$/i.test(name)) return 'PDF';
  if (m.startsWith('image/')) return 'Imagem';
  if (m.startsWith('audio/')) return 'Áudio';
  if (/spreadsheet|ms-excel|csv/.test(m)) return 'Folha de cálculo';
  if (/presentation|powerpoint/.test(m)) return 'Apresentação';
  if (/word|text\/plain/.test(m)) return 'Documento';
  return 'Outro';
}
const KIND_TONE = { PDF: 2, Imagem: 1, Áudio: 3, 'Folha de cálculo': 0, Apresentação: 5, Documento: 4, Outro: 4 };

// Nome seguro para o caminho no armazenamento (sem acentos nem espaços).
export function safeName(name) {
  const base = String(name || 'ficheiro')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(-80);
  return base || 'ficheiro';
}

export function validateFile(file, limitMb = STORAGE_LIMIT_MB) {
  if (!file) return 'Escolha um ficheiro.';
  if (file.size > limitMb * 1048576) return `O ficheiro tem ${fileSize(file.size)}. O limite é ${limitMb} MB.`;
  if (file.type && !ALLOWED_MIME.includes(file.type)) return 'Tipo de ficheiro não permitido. Use PDF, Word, Excel, PowerPoint, texto, imagem ou áudio.';
  if (!file.type) return 'Não foi possível identificar o tipo do ficheiro.';
  return null;
}

async function openFile(path) {
  const w = window.open('about:blank', '_blank');
  const { data, error } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) {
    w?.close();
    toast(error ? friendlyError(error) : 'Não foi possível abrir o ficheiro.', 'error');
    return;
  }
  if (w) {
    w.opener = null;
    w.location.href = data.signedUrl;
  } else location.assign(data.signedUrl);
}
export { openFile };

export async function filesPage(el, ctx, opts = {}) {
  const title = ctx.role === 'student' ? 'Fichas e documentos' : 'Documentos e fichas';
  // Dentro do separador de Materiais, o título principal já existe: usa h2 visualmente discreto.
  const head = () => (opts.embedded ? html`<h2 class="sr-only">${title}</h2>` : html`<h1 id="page-title" tabindex="-1">${title}</h1>`);
  mount(el, html`${head()}${loading()}`);
  initChartTips();
  const canUpload = ctx.role === 'admin' || ctx.role === 'teacher';
  let docs = [];
  let courses = [];

  async function load() {
    const [d, c] = await Promise.all([
      supabase
        .from('documents')
        .select('id, title, description, category, course_id, file_path, file_name, mime_type, size_bytes, is_published, created_by, created_at, course:courses!documents_course_id_fkey(name)')
        .order('created_at', { ascending: false })
        .limit(500),
      canUpload ? supabase.from('courses').select('id, name, language').order('name') : Promise.resolve({ data: [] }),
    ]);
    if (d.error) throw d.error;
    if (c.error) throw c.error;
    docs = d.data || [];
    courses = c.data || [];
  }
  try {
    await load();
  } catch (e) {
    mount(el, html`${head()}${errorBox(friendlyError(e))}`);
    return;
  }

  const cats = ctx.role === 'admin' ? Object.entries(CATEGORY) : [['worksheet', CATEGORY.worksheet]];
  mount(
    el,
    html`${opts.embedded ? head() : html`<div class="page-head">${head()}</div>`}
<p class="intro">${ctx.role === 'student'
      ? 'Ficheiros publicados pelos professores para os cursos em que está inscrito.'
      : 'Hospedagem privada da academia: os ficheiros ficam guardados no Supabase e só abrem com sessão iniciada, através de ligações temporárias.'}</p>
<div id="files-stats"></div>
${canUpload
      ? html`<section class="upload-card" aria-labelledby="up-title">
  <h2 id="up-title">Carregar ficheiro</h2>
  <form id="up-form" novalidate>
    <label class="dropzone" id="dropzone" for="up-file">
      <input id="up-file" name="file" type="file" accept="${ALLOWED_MIME.join(',')}" class="sr-only">
      <span class="dz-ico" aria-hidden="true">${icon('upload')}</span>
      <span class="dz-text"><b>Arraste o ficheiro para aqui</b> ou clique para escolher</span>
      <span class="dz-hint">PDF, Word, Excel, PowerPoint, texto, imagem ou áudio · até ${STORAGE_LIMIT_MB} MB</span>
      <span class="dz-file" id="dz-file" hidden></span>
    </label>
    <div class="up-grid">
      <div class="field"><label for="up-title-in">Título <span aria-hidden="true">*</span></label><input id="up-title-in" name="title" maxlength="160" required></div>
      <div class="field"><label for="up-cat">Categoria</label><select id="up-cat" name="category">${cats.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></div>
      <div class="field"><label for="up-course">Curso ${ctx.role === 'teacher' ? html`<span aria-hidden="true">*</span>` : ''}</label><select id="up-course" name="course_id">${ctx.role === 'teacher' ? html`<option value="" disabled selected>Selecione…</option>` : html`<option value="">— Sem curso (interno) —</option>`}${courses.map((c) => html`<option value="${c.id}">${c.name} (${c.language})</option>`)}</select></div>
      <div class="field up-desc"><label for="up-desc">Descrição</label><input id="up-desc" name="description" maxlength="1000"></div>
    </div>
    <label class="check"><input type="checkbox" name="is_published" id="up-pub"> Publicar para os alunos do curso</label>
    <div class="up-progress" id="up-progress" hidden><span></span></div>
    <p class="form-error" id="up-error" role="alert"></p>
    <div class="actions"><button type="submit" class="btn btn-primary" id="up-btn">${icon('upload')} Carregar</button></div>
  </form>
</section>`
      : ''}
<div class="toolbar">
  <label class="sr-only" for="fq">Pesquisar ficheiros</label><input type="search" id="fq" placeholder="Pesquisar ficheiros…" autocomplete="off">
  <label class="sr-only" for="fk">Tipo</label><select id="fk"><option value="">Tipo: todos</option>${['PDF', 'Documento', 'Folha de cálculo', 'Apresentação', 'Imagem', 'Áudio', 'Outro'].map((k) => html`<option>${k}</option>`)}</select>
  <span class="count" id="fcount" role="status"></span>
</div>
<div id="files-list"></div>`
  );

  const listEl = el.querySelector('#files-list');
  const statsEl = el.querySelector('#files-stats');
  const qEl = el.querySelector('#fq');
  const kEl = el.querySelector('#fk');
  const countEl = el.querySelector('#fcount');

  function paintStats() {
    const total = docs.reduce((a, d) => a + Number(d.size_bytes || 0), 0);
    const byKind = new Map();
    docs.forEach((d) => {
      const k = kindOf(d.mime_type, d.file_name);
      byKind.set(k, (byKind.get(k) || 0) + 1);
    });
    const dist = [...byKind.entries()].map(([k, v]) => ({ label: k, value: v, tone: KIND_TONE[k] ?? 4 }));
    const published = docs.filter((d) => d.is_published).length;
    mount(
      statsEl,
      html`<div class="chart-grid files-stats">
  <section class="chart-card stat-strip"><div class="stat"><span>Ficheiros</span><b data-count="${docs.length}">${docs.length}</b></div><div class="stat"><span>Publicados</span><b data-count="${published}">${published}</b></div><div class="stat"><span>Espaço usado</span><b>${fileSize(total)}</b></div><div class="stat"><span>Limite por ficheiro</span><b>${STORAGE_LIMIT_MB} MB</b></div></section>
  ${chartCard('Por tipo de ficheiro', '', donutChart(dist, { centerLabel: 'Ficheiros', ariaLabel: 'Ficheiros por tipo' }))}
</div>`
    );
    animateCounts(statsEl);
    hydrateCharts(statsEl);
  }

  function canEditDoc(d) {
    if (ctx.role === 'admin') return true;
    return ctx.role === 'teacher' && d.created_by === ctx.user.id && d.category === 'worksheet';
  }

  function paintList() {
    const term = qEl.value.trim().toLowerCase();
    const kind = kEl.value;
    const shown = docs.filter((d) => {
      if (term && !`${d.title} ${d.description} ${d.course?.name} ${d.file_name}`.toLowerCase().includes(term)) return false;
      if (kind && kindOf(d.mime_type, d.file_name) !== kind) return false;
      return true;
    });
    countEl.textContent = `${shown.length} de ${docs.length}`;
    if (!docs.length) return mount(listEl, empty(canUpload ? 'Ainda não há ficheiros. Carregue o primeiro acima.' : 'Ainda não há ficheiros publicados para os seus cursos.'));
    if (!shown.length) return mount(listEl, empty('Nenhum ficheiro corresponde à pesquisa.'));
    mount(
      listEl,
      html`<ul class="file-grid">${shown.map((d) => {
        const k = kindOf(d.mime_type, d.file_name);
        return html`<li class="file-card" data-kind="${k}">
  <span class="file-ico tone-bg-${KIND_TONE[k] ?? 4}" aria-hidden="true">${icon('file')}<em>${k === 'Folha de cálculo' ? 'XLS' : k === 'Apresentação' ? 'PPT' : k === 'Documento' ? 'DOC' : k === 'Imagem' ? 'IMG' : k === 'Áudio' ? 'MP3' : k}</em></span>
  <div class="file-body"><strong>${d.title}</strong><small>${d.course?.name || 'Interno'} · ${CATEGORY[d.category] || d.category} · ${fileSize(d.size_bytes)}</small>${d.description ? html`<p>${d.description}</p>` : ''}<small class="file-date">${dateTime(d.created_at)}</small></div>
  <div class="file-actions">
    ${ctx.role !== 'student' ? (d.is_published ? pill('ok', 'Publicado') : pill('off', 'Privado')) : ''}
    ${d.file_path ? html`<button type="button" class="btn btn-small btn-primary" data-open="${d.file_path}">${icon('download')} Abrir</button>` : ''}
    ${canEditDoc(d) ? html`<button type="button" class="btn btn-small" data-toggle="${d.id}">${d.is_published ? 'Ocultar' : 'Publicar'}</button>` : ''}
    ${ctx.role === 'admin' ? html`<button type="button" class="btn btn-small btn-danger-ghost" data-del-doc="${d.id}">Apagar</button>` : ''}
  </div>
</li>`;
      })}</ul>`
    );
    stagger(listEl, '.file-card');
  }

  el.addEventListener('click', async (ev) => {
    const open = ev.target.closest('[data-open]');
    if (open) return openFile(open.dataset.open);
    const del = ev.target.closest('[data-del-doc]');
    if (del) {
      const d = docs.find((x) => x.id === del.dataset.delDoc);
      if (!d || !(await confirmDelete(`Apagar "${d.title}"? O ficheiro deixa de estar disponível para todos.`))) return;
      del.disabled = true;
      const err = await deleteRecordAndFile('documents', d.id, d.file_path);
      del.disabled = false;
      if (err) return toast(err, 'error');
      docs = docs.filter((x) => x.id !== d.id);
      toast('Ficheiro apagado.', 'success');
      paintStats();
      paintList();
      return;
    }
    const tg = ev.target.closest('[data-toggle]');
    if (tg) {
      const d = docs.find((x) => x.id === tg.dataset.toggle);
      if (!d) return;
      tg.disabled = true;
      const { data, error } = await supabase.from('documents').update({ is_published: !d.is_published }).eq('id', d.id).select('id');
      tg.disabled = false;
      if (error || !data?.length) return toast(error ? friendlyError(error) : 'Sem permissão para alterar este ficheiro.', 'error');
      d.is_published = !d.is_published;
      toast(d.is_published ? 'Ficheiro publicado para os alunos.' : 'Ficheiro passou a privado.', 'success');
      paintStats();
      paintList();
    }
  });
  qEl.addEventListener('input', paintList);
  kEl.addEventListener('change', paintList);

  if (canUpload) {
    const form = el.querySelector('#up-form');
    const fileIn = form.querySelector('#up-file');
    const dz = form.querySelector('#dropzone');
    const dzFile = form.querySelector('#dz-file');
    const titleIn = form.querySelector('#up-title-in');
    const errLine = form.querySelector('#up-error');
    const prog = form.querySelector('#up-progress');
    let chosen = null;

    const choose = (file) => {
      errLine.textContent = '';
      const err = validateFile(file);
      if (err) {
        chosen = null;
        dzFile.hidden = true;
        dz.classList.remove('has-file');
        errLine.textContent = err;
        shake(dz);
        return;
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
      const fd = new FormData(form);
      const titleV = String(fd.get('title') || '').trim();
      const category = String(fd.get('category') || 'worksheet');
      const courseId = String(fd.get('course_id') || '') || null;
      const description = String(fd.get('description') || '').trim() || null;
      const isPublished = fd.has('is_published');
      const fileErr = validateFile(chosen);
      if (fileErr) { errLine.textContent = fileErr; return shake(dz); }
      if (!titleV) { errLine.textContent = 'Indique um título.'; titleIn.focus(); return shake(form); }
      if (ctx.role === 'teacher' && !courseId) { errLine.textContent = 'Escolha o curso.'; return shake(form); }
      if (isPublished && !courseId) { errLine.textContent = 'Para publicar, escolha o curso dos alunos.'; return shake(form); }

      const btn = form.querySelector('#up-btn');
      btn.disabled = true;
      prog.hidden = false;
      const path = `documents/${ctx.user.id}/${Date.now()}-${safeName(chosen.name)}`;
      const up = await supabase.storage.from(STORAGE_BUCKET).upload(path, chosen, { contentType: chosen.type, upsert: false, cacheControl: '3600' });
      if (up.error) {
        btn.disabled = false;
        prog.hidden = true;
        errLine.textContent = /mime|type/i.test(up.error.message || '') ? 'Tipo de ficheiro não aceite pelo servidor.' : /size|large/i.test(up.error.message || '') ? 'Ficheiro demasiado grande.' : friendlyError(up.error);
        return shake(form);
      }
      const { data, error } = await supabase
        .from('documents')
        .insert({ title: titleV, category, course_id: courseId, description, is_published: isPublished, file_path: path, file_name: chosen.name.slice(0, 200), mime_type: chosen.type, size_bytes: chosen.size })
        .select('id');
      btn.disabled = false;
      prog.hidden = true;
      if (error || !data?.length) {
        errLine.textContent = error ? friendlyError(error) : 'O ficheiro foi carregado, mas não foi possível registá-lo.';
        return shake(form);
      }
      toast('Ficheiro carregado com sucesso.', 'success');
      confetti(btn);
      form.reset();
      chosen = null;
      dzFile.hidden = true;
      dz.classList.remove('has-file');
      try { await load(); } catch (e) { toast(friendlyError(e), 'error'); }
      paintStats();
      paintList();
    });
  }

  paintStats();
  paintList();
}

// Confirmação simples com <dialog> (sem window.confirm, que alguns browsers bloqueiam).
export function confirmDelete(message) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'dialog confirm';
    mount(dlg, html`<form method="dialog"><h2>Confirmar</h2><p>${message}</p><div class="actions"><button class="btn" value="no">Cancelar</button><button class="btn btn-danger" value="yes">Apagar</button></div></form>`);
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => {
      resolve(dlg.returnValue === 'yes');
      dlg.remove();
    });
    dlg.showModal();
  });
}

// Apaga o registo e depois o ficheiro no armazenamento. Devolve mensagem de erro ou null.
export async function deleteRecordAndFile(table, id, path) {
  const { data, error } = await supabase.from(table).delete().eq('id', id).select('id');
  if (error) return friendlyError(error);
  if (!data?.length) return 'Sem permissão para apagar este registo.';
  if (path) {
    const rm = await supabase.storage.from(STORAGE_BUCKET).remove([path]);
    if (rm.error) return 'O registo foi apagado, mas o ficheiro ficou no armazenamento (pode removê-lo no separador Armazenamento).';
  }
  return null;
}

export { raw };
