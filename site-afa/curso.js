// Página genérica de curso (curso.html?c=slug): mostra um curso criado no painel "Gestão do site".
import { esc, rest, imageOf, cssUrl, WHATSAPP } from './cms-core.js';

const $ = (id) => document.getElementById(id);
const slug = new URLSearchParams(location.search).get('c') || '';

(async () => {
  let course = null;
  try {
    if (/^[a-z0-9-]{2,70}$/.test(slug)) {
      const rows = await rest(`site_courses?select=*&slug=eq.${encodeURIComponent(slug)}&active=eq.true&limit=1`);
      course = rows[0] || null;
    }
  } catch { /* trata como não encontrado */ }
  if (!course) {
    $('cd-title').textContent = 'Curso não encontrado';
    $('cd-missing').hidden = false;
    return;
  }
  document.title = `${course.title} — Anilson Fluent Academy`;
  $('cd-kicker').textContent = course.badge || 'Formação';
  $('cd-title').textContent = course.title;
  $('cd-summary').textContent = course.summary || '';
  const img = imageOf(course);
  const imgEl = $('cd-img');
  if (img) { imgEl.style.backgroundImage = `url('${cssUrl(img)}')`; imgEl.setAttribute('aria-label', course.title); } else imgEl.hidden = true;
  $('cd-price').innerHTML = course.price_text ? `<span class="course-detail-price">${esc(course.price_text)}</span>` : '';
  const paras = String(course.description || course.summary || '').split(/\n{2,}|\n/).map((t) => t.trim()).filter(Boolean);
  $('cd-desc').innerHTML = paras.map((t) => `<p>${esc(t)}</p>`).join('');
  $('cd-wa').href = `${WHATSAPP}?text=${encodeURIComponent(`Olá! Tenho interesse no curso: ${course.title}`)}`;
  $('cd-root').hidden = false;
})();
