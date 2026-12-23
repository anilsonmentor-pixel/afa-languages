// Motor genérico: lista com pesquisa/filtro + formulário de criação/edição.
// A interface apenas esconde botões; quem decide é sempre a RLS na base de dados.
import { supabase } from './supabase.js';
import { html, raw, mount } from './html.js';
import { validateFields, coerceValues } from './validate.js';
import { friendlyError, toLocalInput } from './format.js';
import { toast, loading, empty, errorBox } from './ui.js';
import { stagger, confetti, shake } from './fx.js';

const INPUT_TYPES = { text: 'text', number: 'number', date: 'date', datetime: 'datetime-local', url: 'url', email: 'email', tel: 'tel' };

export function fieldHtml(f, value, options) {
  const id = `f-${f.name}`;
  const common = html`id="${id}" name="${f.name}" ${f.required ? raw('required aria-required="true"') : ''} aria-describedby="err-${f.name}"`;
  let control;
  if (f.type === 'checkbox') {
    return html`<div class="field"><label class="check"><input type="checkbox" id="${id}" name="${f.name}" ${value ? raw('checked') : ''}> ${f.label}</label>${f.hint ? html`<small class="hint">${f.hint}</small>` : ''}<span class="field-error" id="err-${f.name}" role="alert"></span></div>`;
  }
  if (f.type === 'textarea') {
    control = html`<textarea ${common} rows="3" maxlength="${f.maxLength || 2000}">${value ?? ''}</textarea>`;
  } else if (f.type === 'select') {
    const list = [...(options || [])];
    if (value && !list.some((o) => String(o.value) === String(value))) list.push({ value, label: String(value) });
    control = html`<select ${common}>${f.required ? (value ? '' : html`<option value="" disabled selected>Selecione…</option>`) : html`<option value="">—</option>`}${list.map((o) => html`<option value="${o.value}" ${String(o.value) === String(value) ? raw('selected') : ''}>${o.label}</option>`)}</select>`;
  } else {
    const t = INPUT_TYPES[f.type] || 'text';
    const attrs = [];
    if (f.type === 'number') {
      attrs.push('step="any"');
      if (f.min !== undefined) attrs.push(`min="${Number(f.min)}"`);
      if (f.max !== undefined) attrs.push(`max="${Number(f.max)}"`);
    }
    if (f.maxLength) attrs.push(`maxlength="${Number(f.maxLength)}"`);
    control = html`<input type="${t}" ${common} value="${value ?? ''}" ${raw(attrs.join(' '))}>`;
  }
  return html`<div class="field"><label for="${id}">${f.label}${f.required ? html` <span aria-hidden="true">*</span>` : ''}</label>${control}${f.hint ? html`<small class="hint">${f.hint}</small>` : ''}<span class="field-error" id="err-${f.name}" role="alert"></span></div>`;
}

const evalProp = (v, ctx) => (typeof v === 'function' ? v(ctx) : v);

export function crudPage(cfg) {
  return async function render(el, ctx) {
    const title = evalProp(cfg.title, ctx);
    const canCreate = Boolean(evalProp(cfg.canCreate, ctx));
    const canEdit = Boolean(evalProp(cfg.canEdit, ctx));
    const canDelete = Boolean(evalProp(cfg.canDelete, ctx));
    const deletable = (r) => canDelete && (!cfg.deletable || cfg.deletable(r, ctx));
    const selected = new Set();
    let rows = [];
    const optionCache = {};

    mount(el, html`<h1 id="page-title" tabindex="-1">${title}</h1>${loading()}`);

    async function load() {
      let q = supabase.from(cfg.table).select(cfg.select || '*');
      if (cfg.order) q = q.order(cfg.order.column, { ascending: Boolean(cfg.order.ascending) });
      const { data, error } = await q.limit(500);
      if (error) throw error;
      rows = data || [];
    }

    try {
      await load();
    } catch (e) {
      mount(el, html`<h1 id="page-title" tabindex="-1">${title}</h1>${errorBox(friendlyError(e))}`);
      return;
    }

    mount(
      el,
      html`<div class="page-head"><h1 id="page-title" tabindex="-1">${title}</h1>${canCreate ? html`<button type="button" class="btn btn-primary" data-new>${cfg.newLabel || 'Novo registo'}</button>` : ''}</div>
${cfg.intro ? html`<p class="intro">${evalProp(cfg.intro, ctx)}</p>` : ''}
<div class="toolbar">
  <label class="sr-only" for="q">Pesquisar</label>
  <input type="search" id="q" placeholder="Pesquisar…" autocomplete="off">
  ${cfg.filter ? html`<label class="sr-only" for="flt">${cfg.filter.label}</label><select id="flt"><option value="">${cfg.filter.label}: todos</option>${cfg.filter.options.map((o) => html`<option value="${o.value}">${o.label}</option>`)}</select>` : ''}
  <span class="count" id="count" role="status"></span>
  ${canDelete ? html`<button type="button" class="btn btn-danger" data-bulk hidden>Eliminar selecionados</button>` : ''}
</div>
<div id="list"></div>
<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`
    );

    const listEl = el.querySelector('#list');
    const qEl = el.querySelector('#q');
    const fltEl = el.querySelector('#flt');
    const countEl = el.querySelector('#count');
    const dlg = el.querySelector('#dlg');

    function paintList() {
      const term = qEl.value.trim().toLowerCase();
      const fv = fltEl ? fltEl.value : '';
      const shown = rows.filter((r) => {
        if (term && cfg.search && !String(cfg.search(r) || '').toLowerCase().includes(term)) return false;
        if (fv && cfg.filter && !cfg.filter.test(r, fv)) return false;
        return true;
      });
      countEl.textContent = `${shown.length} de ${rows.length}`;
      if (!rows.length) {
        mount(listEl, empty(cfg.empty || 'Ainda não há registos.'));
        return;
      }
      if (!shown.length) {
        mount(listEl, empty('Nenhum resultado para a pesquisa ou filtro atual.'));
        return;
      }
      mount(
        listEl,
        html`<div class="table-wrap"><table class="table"><thead><tr>${canDelete ? html`<th scope="col"><input type="checkbox" data-selall aria-label="Selecionar todos os registos visíveis"></th>` : ''}${cfg.columns.map((c) => html`<th scope="col">${c.label}</th>`)}${canEdit || canDelete ? html`<th scope="col"><span class="sr-only">Ações</span></th>` : ''}</tr></thead><tbody>${shown.map((r) => html`<tr>${canDelete ? html`<td data-label="Selecionar">${deletable(r) ? html`<input type="checkbox" data-sel="${r.id}" aria-label="Selecionar registo" ${selected.has(String(r.id)) ? raw('checked') : ''}>` : ''}</td>` : ''}${cfg.columns.map((c) => html`<td data-label="${c.label}">${c.cell(r)}</td>`)}${canEdit || canDelete ? html`<td data-label="Ações">${canEdit ? html`<button type="button" class="btn btn-small" data-edit="${r.id}">Editar</button>` : ''} ${deletable(r) ? html`<button type="button" class="btn btn-small btn-danger" data-del="${r.id}">Eliminar</button>` : ''}</td>` : ''}</tr>`)}</tbody></table></div>`
      );
      stagger(listEl, 'tbody tr');
      syncBulk();
    }

    function syncBulk() {
      const b = el.querySelector('[data-bulk]');
      if (!b) return;
      b.hidden = !selected.size;
      b.textContent = `Eliminar selecionados (${selected.size})`;
    }

    function confirmDelete(n, what) {
      return new Promise((resolve) => {
        const need = n > 1;
        mount(dlg, html`<form id="cdel" novalidate><h2 id="dlg-title">Eliminar ${n === 1 ? 'registo' : `${n} registos`}?</h2><p>${what}</p><p><strong>Esta ação não pode ser desfeita.</strong></p>${need ? html`<div class="field"><label for="cdel-t">Escreva <b>ELIMINAR</b> para confirmar</label><input id="cdel-t" autocomplete="off"></div>` : ''}<div class="actions"><button type="button" class="btn" data-no>Cancelar</button><button type="submit" class="btn btn-danger">Eliminar</button></div></form>`);
        const f = dlg.querySelector('#cdel');
        dlg.querySelector('[data-no]').addEventListener('click', () => { dlg.close(); resolve(false); });
        dlg.addEventListener('close', () => resolve(false), { once: true });
        f.addEventListener('submit', (ev) => { ev.preventDefault(); if (need && dlg.querySelector('#cdel-t').value.trim().toUpperCase() !== 'ELIMINAR') { shake(dlg); return; } dlg.close(); resolve(true); });
        dlg.showModal();
      });
    }

    async function deleteRows(list) {
      const label = list.length === 1 ? (cfg.search ? String(cfg.search(list[0]) || '').trim() : '') || 'este registo' : 'Os registos selecionados';
      if (!(await confirmDelete(list.length, label))) return;
      let ok = 0; let blocked = 0; let denied = false;
      for (const r of list) {
        const { data, error } = await supabase.from(cfg.table).delete().eq('id', r.id).select('id');
        if (error) { if (error.code === '23503') blocked++; else { denied = true; toast(friendlyError(error), 'error'); break; } } else if (data && data.length) ok++; else blocked++;
        selected.delete(String(r.id));
      }
      if (ok) toast(`${ok} eliminado${ok > 1 ? 's' : ''}.`, 'success');
      if (blocked && !denied) toast(`${blocked} não ${blocked > 1 ? 'puderam' : 'pôde'} ser eliminado${blocked > 1 ? 's' : ''}: têm dados associados (ex.: inscrições ou pagamentos). Elimine primeiro esses dados.`, 'error');
      try { await load(); } catch (e) { toast(friendlyError(e), 'error'); }
      paintList();
    }

    async function getOptions(f) {
      if (f.type !== 'select') return null;
      if (!f.options) return [];
      if (Array.isArray(f.options)) return f.options;
      if (!optionCache[f.name]) optionCache[f.name] = await f.options(ctx);
      return optionCache[f.name];
    }

    async function openForm(row) {
      const active = cfg.fields.filter((f) => !(row && f.createOnly));
      let opts;
      try {
        opts = await Promise.all(active.map(getOptions));
      } catch (e) {
        toast(friendlyError(e), 'error');
        return;
      }
      const heading = row ? 'Editar registo' : cfg.newLabel || 'Novo registo';
      mount(
        dlg,
        html`<form id="frm" novalidate><h2 id="dlg-title">${heading}</h2>${active.map((f, i) => {
          let v = row ? row[f.name] : f.default;
          if (f.type === 'datetime') v = toLocalInput(v);
          return fieldHtml(f, v, opts[i]);
        })}<p class="form-error" id="form-error" role="alert"></p><div class="actions"><button type="button" class="btn" data-cancel>Cancelar</button><button type="submit" class="btn btn-primary">Guardar</button></div></form>`
      );
      const form = dlg.querySelector('#frm');
      const errLine = dlg.querySelector('#form-error');
      dlg.querySelector('[data-cancel]').addEventListener('click', () => dlg.close());
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        errLine.textContent = '';
        const fd = new FormData(form);
        const values = {};
        for (const f of active) values[f.name] = f.type === 'checkbox' ? fd.has(f.name) : fd.get(f.name);
        form.querySelectorAll('.field-error').forEach((s) => (s.textContent = ''));
        const errors = validateFields(active, values);
        const names = Object.keys(errors);
        if (names.length) {
          names.forEach((n) => {
            form.querySelector(`#err-${n}`).textContent = errors[n];
          });
          form.querySelector(`#f-${names[0]}`)?.focus();
          shake(dlg);
          return;
        }
        let payload = coerceValues(active, values);
        try {
          if (cfg.beforeSave) payload = (await cfg.beforeSave(payload, row, ctx)) || payload;
        } catch (e) {
          errLine.textContent = e.message;
          return;
        }
        const submitBtn = form.querySelector('[type="submit"]');
        submitBtn.disabled = true;
        const q = row
          ? supabase.from(cfg.table).update(payload).eq('id', row.id).select('id')
          : supabase.from(cfg.table).insert(payload).select('id');
        const { data, error } = await q;
        submitBtn.disabled = false;
        if (error) {
          errLine.textContent = friendlyError(error);
          shake(dlg);
          return;
        }
        if (!data || !data.length) {
          errLine.textContent = 'Não foi possível guardar: sem permissão ou o registo já não existe.';
          return;
        }
        dlg.close();
        toast('Guardado com sucesso.', 'success');
        if (!row) confetti(el.querySelector('[data-new]'));
        try {
          await load();
        } catch (e) {
          toast(friendlyError(e), 'error');
        }
        paintList();
      });
      dlg.showModal();
      form.querySelector('input,select,textarea')?.focus();
    }

    el.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.matches('[data-sel]')) { t.checked ? selected.add(t.dataset.sel) : selected.delete(t.dataset.sel); syncBulk(); }
      else if (t.matches('[data-selall]')) {
        listEl.querySelectorAll('[data-sel]').forEach((c) => { c.checked = t.checked; t.checked ? selected.add(c.dataset.sel) : selected.delete(c.dataset.sel); });
        syncBulk();
      }
    });
    el.addEventListener('click', (ev) => {
      const d = ev.target.closest('[data-del],[data-bulk]');
      if (d && el.contains(d)) {
        const list = d.hasAttribute('data-bulk') ? rows.filter((r) => selected.has(String(r.id))) : rows.filter((r) => String(r.id) === d.getAttribute('data-del'));
        if (list.length) deleteRows(list);
        return;
      }
      const t = ev.target.closest('[data-new],[data-edit]');
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute('data-new')) openForm(null);
      else openForm(rows.find((r) => String(r.id) === t.getAttribute('data-edit')) || null);
    });
    qEl.addEventListener('input', paintList);
    fltEl?.addEventListener('change', paintList);
    paintList();
  };
}
