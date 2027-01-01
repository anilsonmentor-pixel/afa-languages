// GESTÃO DO SITE: o administrador controla o que aparece no site público (antes do login):
// cursos (criar, editar, esconder, eliminar, imagens), textos e imagens da página inicial, secções visíveis e aviso no topo.
// Escreve em site_courses / site_settings e no bucket afa-site-public. Quem decide é a RLS (private.is_admin()).
import { supabase } from './supabase.js';
import { html, raw, mount } from './html.js';
import { friendlyError } from './format.js';
import { toast, pill } from './ui.js';
import { listView, formDialog, confirmBox, tabs, must, uploadPublic, slugifyName } from './business.js';
import { areaTab } from './areas-cms.js';
import { AREA_SCHEMAS } from '../../assets/cms-areas.js';
import { BUCKET, TINT_LABELS, DEFAULTS, SECTIONS, safeLink, THEME_DEFAULTS, THEME_LABELS, themeCss, storageUrl } from '../../assets/cms-core.js';

const H1 = (t) => html`<h1 id="page-title" tabindex="-1">${t}</h1>`;
const pub = (path) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
// Pré-visualização: ficheiros carregados vêm do bucket; "assets/..." são ficheiros do próprio site (a app está em /app/).
const previewUrl = (c) => (c.image_path ? pub(c.image_path) : c.image_url ? (/^https:\/\//.test(c.image_url) ? c.image_url : `../${c.image_url}`) : '');
const opts = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));
const SECTION_OPTS = [{ value: 'idioma', label: 'Idiomas (página Cursos)' }, { value: 'treinamento', label: 'Treinamento / banner (página Cursos)' }];

const removeFile = async (path) => {
  if (!path) return;
  try { await supabase.storage.from(BUCKET).remove([path]); } catch { /* ficheiro órfão não é crítico */ }
};

// ---------------- CURSOS ----------------
async function coursesTab(host) {
  const load = () => must(supabase.from('site_courses').select('*').order('section').order('sort_order').order('created_at'));
  const rows = await load();
  const refresh = async () => view.set(await load());

  const edit = (row) => formDialog({
    title: row ? `Editar curso: ${row.title}` : 'Novo curso',
    bucket: BUCKET,
    row,
    fields: [
      { name: 'title', label: 'Nome do curso', type: 'text', required: true, maxLength: 120 },
      { name: 'badge', label: 'Etiqueta (ex.: 🇫🇷 FRANCÊS)', type: 'text', maxLength: 80 },
      { name: 'summary', label: 'Resumo (aparece no cartão)', type: 'textarea', maxLength: 400 },
      { name: 'price_text', label: 'Preço / condições (texto livre)', type: 'text', maxLength: 200, hint: 'Escreva exatamente o que quer mostrar, ex.: 35.000 Kz. Deixe vazio para não mostrar preço.' },
      { name: 'description', label: 'Descrição completa (página do curso)', type: 'textarea', maxLength: 6000, hint: 'Aparece na página do curso. Separe parágrafos com uma linha em branco.' },
      { name: 'section', label: 'Onde aparece na página Cursos', type: 'select', required: true, options: SECTION_OPTS, default: 'idioma' },
      { name: 'show_home', label: 'Mostrar também na página inicial (Novas formações)', type: 'checkbox', default: false },
      { name: 'tint', label: 'Cor sobre a imagem', type: 'select', required: true, options: opts(TINT_LABELS), default: 'blue' },
      { name: 'image_path', label: 'Imagem do curso (JPG, PNG ou WebP, até 10 MB)', type: 'file', accept: 'image/jpeg,image/png,image/webp', folder: 'cursos' },
      { name: 'image_url', label: 'ou endereço de imagem (https://…)', type: 'text', maxLength: 600 },
      { name: 'remove_image', label: 'Remover a imagem atual (o cartão fica só com a cor)', type: 'checkbox', default: false },
      { name: 'link_url', label: 'Ligação própria (opcional)', type: 'text', maxLength: 300, hint: 'Deixe vazio para usar a página automática do curso. Aceita nome.html ou https://…' },
      { name: 'slug', label: 'Identificador na ligação (automático se vazio)', type: 'text', maxLength: 70 },
      { name: 'sort_order', label: 'Ordem (menor aparece primeiro)', type: 'number', default: 100, min: 0 },
      { name: 'active', label: 'Visível no site', type: 'checkbox', default: true },
    ],
    beforeSave: (p, old) => {
      const bad = (msg) => Object.assign(new Error(msg), { userFacing: true });
      p.slug = (p.slug || slugifyName(p.title)).trim();
      if (!/^[a-z0-9-]{2,70}$/.test(p.slug)) throw bad('Identificador inválido: use letras minúsculas, números e hífens.');
      for (const k of ['badge', 'summary', 'price_text', 'description', 'image_url', 'link_url']) p[k] = (p[k] ?? '').toString().trim() || null;
      if (p.image_url && !/^(https:\/\/|assets\/)/.test(p.image_url)) throw bad('O endereço da imagem tem de começar por https://');
      if (p.link_url && !safeLink(p.link_url)) throw bad('Ligação inválida: use nome.html ou https://…');
      p.sort_order = p.sort_order ?? 100;
      if (p.remove_image) { p.image_path = null; p.image_url = null; }
      delete p.remove_image;
      p.__oldPath = old?.image_path && (p.image_path === null || (p.image_path && p.image_path !== old.image_path)) ? old.image_path : null;
    },
    save: async (p, old) => {
      const oldPath = p.__oldPath;
      delete p.__oldPath;
      if (old) await must(supabase.from('site_courses').update(p).eq('id', old.id).select('id'));
      else await must(supabase.from('site_courses').insert(p).select('id'));
      await removeFile(oldPath);
    },
    onDone: refresh,
  });

  const view = listView(host, {
    rows,
    newLabel: 'Novo curso',
    onNew: () => edit(null),
    empty: 'Ainda não há cursos. Crie o primeiro com "Novo curso".',
    search: (r) => `${r.title} ${r.badge || ''} ${r.slug}`,
    filters: [{ label: 'Secção', options: SECTION_OPTS, test: (r, v) => r.section === v }],
    columns: [
      { label: 'Imagem', cell: (r) => (previewUrl(r) ? html`<img src="${previewUrl(r)}" alt="" width="72" height="48" style="object-fit:cover;border-radius:8px" loading="lazy">` : '—') },
      { label: 'Curso', cell: (r) => html`<b>${r.title}</b><br><small>${r.badge || ''}</small>` },
      { label: 'Secção', cell: (r) => (r.section === 'idioma' ? 'Idiomas' : 'Treinamento') },
      { label: 'Início', cell: (r) => (r.show_home ? 'Sim' : 'Não') },
      { label: 'Ordem', cell: (r) => r.sort_order },
      { label: 'Estado', cell: (r) => (r.active ? pill('ok', 'Visível') : pill('off', 'Oculto')) },
    ],
    actions: [
      { key: 'edit', label: 'Editar', fn: edit },
      {
        key: 'toggle', label: 'Mostrar/Ocultar',
        fn: async (r) => { try { await must(supabase.from('site_courses').update({ active: !r.active }).eq('id', r.id).select('id')); toast(r.active ? 'Curso ocultado do site.' : 'Curso visível no site.', 'success'); await refresh(); } catch (e) { toast(friendlyError(e), 'error'); } },
      },
      {
        key: 'del', label: 'Eliminar', danger: true,
        fn: async (r) => {
          if (!(await confirmBox(`Eliminar definitivamente o curso "${r.title}" do site? Esta ação não pode ser desfeita.`, 'Eliminar'))) return;
          try { await must(supabase.from('site_courses').delete().eq('id', r.id).select('id')); await removeFile(r.image_path); toast('Curso eliminado.', 'success'); await refresh(); } catch (e) { toast(friendlyError(e), 'error'); }
        },
      },
    ],
  });
}

// ---------------- PÁGINA INICIAL ----------------
async function homeTab(host) {
  const rows = await must(supabase.from('site_settings').select('key,value'));
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value ?? '']));
  const val = (k) => (s[k] !== undefined && s[k] !== '' ? s[k] : DEFAULTS[k] ?? '');
  // estado das imagens: '' = original do site, '__none' = escondida, caminho = ficheiro carregado
  const img = { hero_image: s.hero_image || '', story_image: s.story_image || '' };
  const files = {};
  const imgSrc = (k) => (img[k] === '__none' ? '' : img[k] ? (/^https:\/\//.test(img[k]) ? img[k] : pub(img[k])) : '../assets/fundador.webp');
  const imgBlock = (k, label) => html`<div class="field"><label>${label}</label>
    <div class="img-edit"><img data-prev="${k}" alt="" width="120" height="120" style="object-fit:cover;border-radius:12px;background:#eef3ff" src="${imgSrc(k)}">
    <div><input type="file" data-file="${k}" accept="image/jpeg,image/png,image/webp" aria-label="Carregar nova imagem: ${label}">
    <div class="actions" style="margin-top:8px"><button type="button" class="btn btn-small" data-reset="${k}">Repor original</button> <button type="button" class="btn btn-small btn-danger" data-hide="${k}">Esconder imagem</button></div>
    <small class="hint" data-state="${k}"></small></div></div></div>`;

  mount(host, html`<form id="home-form" novalidate>
  <section class="card"><h2>Aviso no topo do site</h2><p class="hint">Faixa colorida no topo de todas as páginas. Deixe o texto vazio para não mostrar.</p>
    <div class="field"><label for="announcement_text">Texto do aviso</label><input id="announcement_text" name="announcement_text" maxlength="160" value="${val('announcement_text')}"></div>
    <div class="field"><label for="announcement_url">Ligação do aviso (opcional)</label><input id="announcement_url" name="announcement_url" maxlength="300" placeholder="inscricao.html ou https://…" value="${val('announcement_url')}"></div></section>
  <section class="card"><h2>Textos principais</h2>
    <div class="field"><label for="hero_title_1">Título — linha 1</label><input id="hero_title_1" name="hero_title_1" maxlength="80" value="${val('hero_title_1')}"></div>
    <div class="field"><label for="hero_title_2">Título — linha 2 (a cores)</label><input id="hero_title_2" name="hero_title_2" maxlength="80" value="${val('hero_title_2')}"></div>
    <div class="field"><label for="hero_text">Texto de apresentação</label><textarea id="hero_text" name="hero_text" rows="3" maxlength="600">${val('hero_text')}</textarea></div>
    <div class="field"><label for="hero_cta_label">Texto do botão principal</label><input id="hero_cta_label" name="hero_cta_label" maxlength="60" value="${val('hero_cta_label')}"></div></section>
  <section class="card"><h2>Imagens</h2>${imgBlock('hero_image', 'Imagem principal (topo da página inicial)')}${imgBlock('story_image', 'Imagem da secção "A nossa visão"')}</section>
  <section class="card"><h2>Secções da página inicial</h2><p class="hint">Desmarque para esconder uma secção inteira do site.</p>
    ${SECTIONS.map((x) => html`<label class="check"><input type="checkbox" name="show_${x.key}" ${s[`show_${x.key}`] === 'false' ? '' : raw('checked')}> ${x.label}</label>`)}</section>
  <p class="form-error" id="home-error" role="alert"></p>
  <div class="actions"><button class="btn btn-primary" type="submit">Guardar alterações</button> <a class="btn" href="../index.html" target="_blank" rel="noopener">Ver o site ↗</a></div>
</form>`);

  const form = host.querySelector('#home-form');
  const err = host.querySelector('#home-error');
  const paint = (k) => {
    const prev = host.querySelector(`[data-prev="${k}"]`);
    prev.src = files[k] ? URL.createObjectURL(files[k]) : imgSrc(k);
    prev.hidden = !prev.src || prev.src === location.href;
    host.querySelector(`[data-state="${k}"]`).textContent = files[k] ? 'Nova imagem escolhida (guarde para publicar).' : img[k] === '__none' ? 'Imagem escondida no site.' : img[k] ? 'Imagem personalizada.' : 'A usar a imagem original do site.';
  };
  ['hero_image', 'story_image'].forEach(paint);
  form.addEventListener('change', (ev) => {
    const k = ev.target.dataset?.file;
    if (!k) return;
    const f = ev.target.files[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 10 * 1048576) { err.textContent = 'Use uma imagem JPG, PNG ou WebP até 10 MB.'; ev.target.value = ''; return; }
    err.textContent = '';
    files[k] = f;
    paint(k);
  });
  form.addEventListener('click', (ev) => {
    const r = ev.target.closest('[data-reset],[data-hide]');
    if (!r) return;
    const k = r.dataset.reset || r.dataset.hide;
    delete files[k];
    form.querySelector(`[data-file="${k}"]`).value = '';
    img[k] = r.dataset.hide ? '__none' : '';
    paint(k);
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    err.textContent = '';
    const fd = new FormData(form);
    const url = String(fd.get('announcement_url') || '').trim();
    if (url && !safeLink(url)) { err.textContent = 'Ligação do aviso inválida: use nome.html ou https://…'; return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const oldPaths = [];
      for (const k of Object.keys(img)) {
        if (files[k]) { if (s[k] && s[k] !== '__none' && !/^https:\/\//.test(s[k])) oldPaths.push(s[k]); img[k] = await uploadPublic(files[k], 'pagina-inicial', BUCKET); }
        else if (s[k] && s[k] !== img[k] && s[k] !== '__none' && !/^https:\/\//.test(s[k])) oldPaths.push(s[k]);
      }
      const out = [
        ...['announcement_text', 'hero_title_1', 'hero_title_2', 'hero_text', 'hero_cta_label'].map((k) => ({ key: k, value: String(fd.get(k) || '').trim() })),
        { key: 'announcement_url', value: url },
        { key: 'hero_image', value: img.hero_image },
        { key: 'story_image', value: img.story_image },
        ...SECTIONS.map((x) => ({ key: `show_${x.key}`, value: fd.has(`show_${x.key}`) ? 'true' : 'false' })),
      ];
      await must(supabase.from('site_settings').upsert(out, { onConflict: 'key' }).select('key'));
      for (const p of oldPaths) await removeFile(p);
      for (const o of out) s[o.key] = o.value;
      for (const k of Object.keys(files)) delete files[k];
      ['hero_image', 'story_image'].forEach(paint);
      toast('Alterações guardadas. Já estão visíveis no site.', 'success');
    } catch (e) {
      err.textContent = friendlyError(e);
    } finally {
      btn.disabled = false;
    }
  });
}


// ---------------- utilitários de definições ----------------
const loadSettings = async () => Object.fromEntries((await must(supabase.from('site_settings').select('key,value'))).map((r) => [r.key, r.value ?? '']));
const saveSettings = (obj) => must(supabase.from('site_settings').upsert(Object.entries(obj).map(([key, value]) => ({ key, value: String(value ?? '') })), { onConflict: 'key' }).select('key'));
const parseJson = (v, d) => { try { return v ? JSON.parse(v) : d; } catch { return d; } };
const FONTS = ['', 'Poppins', 'Inter', 'Roboto', 'Lato', 'Nunito', 'Open Sans', 'Raleway', 'Playfair Display'];

// ---------------- APARÊNCIA (cores e letra) ----------------
async function themeTab(host) {
  const s = await loadSettings();
  const val = (k) => (/^#[0-9a-f]{6}$/i.test(s[k] || '') ? s[k] : THEME_DEFAULTS[k]);
  mount(host, html`<form id="theme-form" novalidate><section class="card"><h2>Cores do site</h2>
    <p class="hint">As cores mudam em todo o site: páginas públicas, painel, loja e jogos. Vê o resultado logo no painel; guarde para publicar.</p>
    ${Object.keys(THEME_DEFAULTS).map((k) => html`<div class="field"><label for="${k}">${THEME_LABELS[k]}</label><div style="display:flex;gap:10px;align-items:center"><input type="color" id="${k}" name="${k}" value="${val(k)}" style="width:56px;height:40px;padding:2px"><code data-hex="${k}">${val(k)}</code></div></div>`)}
    <div class="field"><label for="theme_font">Tipo de letra</label><select id="theme_font" name="theme_font">${FONTS.map((f) => html`<option value="${f}" ${(s.theme_font || '') === f ? raw('selected') : ''}>${f || 'Original (Plus Jakarta Sans)'}</option>`)}</select></div>
  </section>
  <p class="form-error" id="theme-error" role="alert"></p>
  <div class="actions"><button class="btn btn-primary" type="submit">Guardar aparência</button> <button class="btn" type="button" id="theme-reset">Repor cores originais</button> <a class="btn" href="../index.html" target="_blank" rel="noopener">Ver o site ↗</a></div></form>`);
  const form = host.querySelector('#theme-form');
  const read = () => { const fd = new FormData(form); const o = {}; for (const k of Object.keys(THEME_DEFAULTS)) o[k] = String(fd.get(k)); o.theme_font = String(fd.get('theme_font') || ''); return o; };
  const preview = () => { const o = read(); form.querySelectorAll('[data-hex]').forEach((c) => { c.textContent = o[c.dataset.hex]; }); window.AFACMS?.setTheme(themeCss(o, 'app')); };
  form.addEventListener('input', preview);
  host.querySelector('#theme-reset').addEventListener('click', () => { for (const k of Object.keys(THEME_DEFAULTS)) form.elements[k].value = THEME_DEFAULTS[k]; form.elements.theme_font.value = ''; preview(); });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const o = read();
    for (const k of Object.keys(THEME_DEFAULTS)) if (o[k].toLowerCase() === THEME_DEFAULTS[k]) o[k] = '';
    try {
      await saveSettings(o);
      for (const ctx of ['site', 'app', 'sub']) { try { localStorage.setItem(`afa-theme-${ctx}`, themeCss(o, ctx)); } catch { /* sem armazenamento */ } }
      toast('Aparência guardada. O site já usa as novas cores.', 'success');
    } catch (e) { host.querySelector('#theme-error').textContent = friendlyError(e); }
  });
}

// ---------------- TEXTOS, PREÇOS E IMAGENS (qualquer coisa do site) ----------------
async function textsTab(host, scope = null) {
  const [s, idx0] = await Promise.all([loadSettings(), fetch('../assets/site-index.json').then((r) => r.json())]);
  const idx = scope?.pages ? { texts: idx0.texts.filter((t) => t[1].some((p) => scope.pages.includes(p))), imgs: idx0.imgs.filter((t) => t[1].some((p) => scope.pages.includes(p))) } : idx0;
  if (scope?.pages && !idx.texts.length && !idx.imgs.length) return; // sem texto genérico para esta área
  let repl = parseJson(s.text_replacements, []);
  const persist = async () => { await saveSettings({ text_replacements: JSON.stringify(repl) }); try { localStorage.setItem('afa-cms-repl', JSON.stringify(repl)); } catch { /* ok */ } };
  const pages = [...new Set(idx.texts.flatMap((t) => t[1]))].sort();
  let mode = 'txt', q = '', kind = '';
  const find = (t, from, page) => repl.find((r) => r.t === t && r.from === from && (r.page || '') === (page || ''));
  const row = (item, i) => {
    const [t, pg] = item; const cur = repl.filter((r) => r.t === 'txt' && r.from === t);
    const now = cur[0]?.to ?? t;
    return html`<div class="card" data-i="${i}"><small class="hint">Aparece em: ${pg.join(', ')}</small><div class="field"><label for="tx${i}">Texto</label><textarea id="tx${i}" rows="${t.length > 90 ? 3 : 1}" maxlength="600">${now}</textarea></div>
      <div class="field"><label for="pg${i}">Onde mudar</label><select id="pg${i}"><option value="">Em todas as páginas</option>${pg.map((p) => html`<option value="${p}" ${cur[0]?.page === p ? raw('selected') : ''}>Só em ${p}</option>`)}</select></div>
      <div class="actions"><button type="button" class="btn btn-small btn-primary" data-save="${i}">Guardar</button> ${cur.length ? html`<button type="button" class="btn btn-small" data-reset="${i}">Repor original</button> ${pill('ok', 'Alterado')}` : ''}</div></div>`;
  };
  const imgSrc = (u) => (/^(https?:|data:)/.test(u) ? u : `../${u}`);
  const imgRow = (item, i) => { const [src, pg] = item; const cur = repl.find((r) => r.t === 'img' && r.from === src);
    return html`<div class="card" data-j="${i}"><div class="img-edit"><img src="${cur ? cur.to : imgSrc(src)}" alt="" width="120" height="90" style="object-fit:cover;border-radius:10px;background:#eef3ff"><div><small class="hint">${src}<br>Aparece em: ${pg.join(', ')}</small><input type="file" data-ifile="${i}" accept="image/jpeg,image/png,image/webp" aria-label="Carregar nova imagem"><div class="actions" style="margin-top:6px">${cur ? html`<button type="button" class="btn btn-small" data-ireset="${i}">Repor original</button> ${pill('ok', 'Alterada')}` : ''}</div></div></div></div>`; };
  let shownT = [], shownI = [];
  const draw = () => {
    const term = q.trim().toLowerCase();
    shownT = idx.texts.filter((t) => (!term || t[0].toLowerCase().includes(term)) && (!kind || (kind === 'kz' ? /Kz/.test(t[0]) : kind === 'tel' ? /\+244|@/.test(t[0]) : find('txt', t[0]) || repl.some((r) => r.from === t[0])))).slice(0, 40);
    shownI = idx.imgs;
    host.querySelector('#tx-list').innerHTML = '';
    mount(host.querySelector('#tx-list'), mode === 'txt' ? (shownT.length ? html`${shownT.map(row)}` : html`<p class="state state-empty">Nenhum texto encontrado.</p>`) : html`${shownI.map(imgRow)}`);
    host.querySelector('#tx-count').textContent = mode === 'txt' ? `${shownT.length} de ${idx.texts.length} (mostra os primeiros 40; use a pesquisa)` : `${idx.imgs.length} imagens`;
  };
  mount(host, html`<section class="card"><h2>Mudar textos, preços e imagens</h2><p class="hint">Procure qualquer texto do site (por exemplo "35.000 Kz"), escreva o novo valor e guarde: muda em todo o site. Ao carregar uma nova imagem, ela substitui a antiga onde quer que apareça.</p>
    <div class="toolbar"><select id="tx-mode"><option value="txt">Textos e preços</option><option value="img">Imagens</option></select><input type="search" id="tx-q" placeholder="Pesquisar texto…"><select id="tx-kind"><option value="">Todos</option><option value="kz">Só preços (Kz)</option><option value="tel">Contactos</option><option value="chg">Só alterados</option></select><span class="count" id="tx-count" role="status"></span></div></section><div id="tx-list"></div>`);
  host.querySelector('#tx-mode').addEventListener('change', (e) => { mode = e.target.value; draw(); });
  host.querySelector('#tx-q').addEventListener('input', (e) => { q = e.target.value; draw(); });
  host.querySelector('#tx-kind').addEventListener('change', (e) => { kind = e.target.value; draw(); });
  host.addEventListener('click', async (ev) => {
    const sv = ev.target.closest('[data-save]'), rs = ev.target.closest('[data-reset]'), ir = ev.target.closest('[data-ireset]');
    try {
      if (sv) { const i = Number(sv.dataset.save); const [t] = shownT[i]; const to = host.querySelector(`#tx${i}`).value.trim(); const page = host.querySelector(`#pg${i}`).value;
        repl = repl.filter((r) => !(r.t === 'txt' && r.from === t)); if (to && to !== t) repl.push({ t: 'txt', from: t, to, ...(page ? { page } : {}) });
        await persist(); toast('Guardado. Já aparece no site.', 'success'); draw(); }
      else if (rs) { const [t] = shownT[Number(rs.dataset.reset)]; repl = repl.filter((r) => !(r.t === 'txt' && r.from === t)); await persist(); toast('Texto original reposto.', 'success'); draw(); }
      else if (ir) { const [src] = shownI[Number(ir.dataset.ireset)]; repl = repl.filter((r) => !(r.t === 'img' && r.from === src)); await persist(); toast('Imagem original reposta.', 'success'); draw(); }
    } catch (e) { toast(friendlyError(e), 'error'); }
  });
  host.addEventListener('change', async (ev) => {
    const f = ev.target.closest('[data-ifile]'); if (!f || !f.files[0]) return;
    const file = f.files[0]; const [src] = shownI[Number(f.dataset.ifile)];
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1048576) { toast('Use JPG, PNG ou WebP até 10 MB.', 'error'); return; }
    try { const path = await uploadPublic(file, 'imagens-site', BUCKET); repl = repl.filter((r) => !(r.t === 'img' && r.from === src)); repl.push({ t: 'img', from: src, to: storageUrl(path) }); await persist(); toast('Imagem substituída em todo o site.', 'success'); draw(); }
    catch (e) { toast(friendlyError(e), 'error'); }
  });
  draw();
}

// ---------------- DESTAQUES NA PÁGINA INICIAL (serviços e eventos) ----------------
async function featuredTab(host) {
  const [s, services, events] = await Promise.all([
    loadSettings(),
    must(supabase.from('afa_service_catalog').select('id,name,active').order('sort_order')),
    must(supabase.from('wal_events').select('id,title,starts_at,status').order('starts_at', { ascending: false }).limit(60)),
  ]);
  const f = { enabled: false, title: 'Serviços e eventos em destaque', subtitle: 'Descobre o que a AFA tem para ti.', services: [], events: [], auto_events: true, ...parseJson(s.home_featured, {}) };
  mount(host, html`<form id="feat-form" novalidate><section class="card"><h2>Destaques na página inicial</h2>
    <p class="hint">Escolha que serviços da AFA e eventos da WAL aparecem na página inicial, para chamar a atenção. Pode mudar quando quiser.</p>
    <label class="check"><input type="checkbox" name="enabled" ${f.enabled ? raw('checked') : ''}> Mostrar a secção de destaques na página inicial</label>
    <div class="field"><label for="ft">Título da secção</label><input id="ft" name="title" maxlength="100" value="${f.title}"></div>
    <div class="field"><label for="fs">Subtítulo</label><input id="fs" name="subtitle" maxlength="160" value="${f.subtitle}"></div></section>
  <section class="card"><h2>Serviços da AFA</h2>${services.length ? services.map((x) => html`<label class="check"><input type="checkbox" name="svc" value="${x.id}" ${f.services.includes(x.id) ? raw('checked') : ''}> ${x.name} ${x.active ? '' : '(oculto)'}</label>`) : html`<p class="hint">Ainda não há serviços. Crie-os em AFA Services Management.</p>`}</section>
  <section class="card"><h2>Eventos (WAL)</h2><label class="check"><input type="checkbox" name="auto" ${f.auto_events ? raw('checked') : ''}> Mostrar automaticamente os próximos eventos publicados (até 3), se nenhum estiver escolhido abaixo</label>
    ${events.length ? events.map((x) => html`<label class="check"><input type="checkbox" name="evt" value="${x.id}" ${f.events.includes(x.id) ? raw('checked') : ''}> ${x.title} <small>(${new Date(x.starts_at).toLocaleDateString('pt-PT')} · ${x.status})</small></label>`) : html`<p class="hint">Ainda não há eventos. Crie-os em WAL Management.</p>`}</section>
  <p class="form-error" id="feat-error" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">Guardar destaques</button> <a class="btn" href="../index.html" target="_blank" rel="noopener">Ver o site ↗</a></div></form>`);
  const form = host.querySelector('#feat-form');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const out = { enabled: fd.has('enabled'), title: String(fd.get('title') || '').trim(), subtitle: String(fd.get('subtitle') || '').trim(), services: fd.getAll('svc'), events: fd.getAll('evt'), auto_events: fd.has('auto') };
    try { await saveSettings({ home_featured: JSON.stringify(out) }); toast('Destaques guardados.', 'success'); } catch (e) { host.querySelector('#feat-error').textContent = friendlyError(e); }
  });
}

export async function sitePage(el) {
  mount(el, H1('Gestão do site'));
  const host = document.createElement('div');
  el.appendChild(host);
  await tabs(host, [
    { label: 'Cursos', render: (v) => coursesTab(v) },
    { label: 'Página inicial', render: (v) => homeTab(v) },
    { label: 'Destaques', render: (v) => featuredTab(v) },
    { label: 'Aparência', render: (v) => themeTab(v) },
    { label: 'Textos e imagens', render: (v) => textsTab(v) },
    // Áreas fora da página inicial: Sala de Jogos, AFA Connect, Saber Digital e D2R
    ...Object.entries(AREA_SCHEMAS).map(([name, S]) => ({ label: S.title, render: (v) => areaTab(v, name, textsTab) })),
  ]);
}

export const SITE_ROUTES = [
  { path: 'site', icon: 'grid', title: 'Gestão do site', roles: ['admin'], render: sitePage, group: 'GESTÃO DO SITE' },
];
