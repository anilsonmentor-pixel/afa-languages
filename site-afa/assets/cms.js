// Aplica ao site público o que o administrador definiu no painel (cursos, textos, imagens, secções).
// Se a base de dados não responder, ou a gestão ainda não estiver ativa, o HTML original fica como está.
import { esc, rest, settingsMap, courseHref, bgStyle, safeLink, storageUrl, cssUrl, DEFAULTS, SUPABASE_PUBLIC_BUCKET_URL } from './cms-core.js';

const $ = (s, r = document) => r.querySelector(s);
const pend = [...document.querySelectorAll('[data-cms-course-grid],[data-cms-section],[data-cms-text]')];
pend.forEach((el) => el.classList.add('cms-pending'));
const done = () => pend.forEach((el) => el.classList.remove('cms-pending'));
const failsafe = setTimeout(done, 3500);

const homeCard = (c) => `<a class="course-showcase reveal show" href="${esc(courseHref(c))}"><div class="course-image" style="${esc(bgStyle(c))}"></div><div class="course-body"><span>${esc(c.badge || '')}</span><h3>${esc(c.title)}</h3><p>${esc(c.summary || '')}</p><b>Ver curso →</b></div></a>`;
const pageCard = (c) => `<a class="course-showcase reveal show" href="${esc(courseHref(c))}"><div class="course-image" style="${esc(bgStyle(c))}"></div><div class="course-body"><span>${esc(c.badge || '')}</span><h3>${esc(c.title)}</h3><p>${esc(c.summary || '')}</p>${c.price_text ? `<strong>${esc(c.price_text)}</strong>` : ''}<b>Ver curso →</b></div></a>`;
const banner = (c) => `<a class="intensive-banner reveal show" href="${esc(courseHref(c))}"><div class="intensive-image" style="${esc(bgStyle(c))}"></div><div class="intensive-content"><span>${esc(c.badge || '')}</span><h3>${esc(c.title)}</h3><p>${esc(c.summary || '')}</p>${c.price_text ? `<div class="intensive-price">${esc(c.price_text)}</div>` : ''}<b>Ver treinamento →</b></div></a>`;
const empty = (t) => `<p class="cms-empty">${esc(t)}</p>`;


const kz = (n) => `${Number(n).toLocaleString('pt-PT').replace(/\s/g, '.')} Kz`;
const bizImg = (path) => (path ? `${SUPABASE_PUBLIC_BUCKET_URL}/afa-business-public/${String(path).split('/').map(encodeURIComponent).join('/')}` : '');
const featStyle = (url) => `background-image:linear-gradient(135deg,rgba(4,20,107,.25),rgba(10,77,255,.45))${url ? `,url('${cssUrl(url)}')` : ''}`;
const svcCard = (x) => `<a class="course-showcase reveal show" href="afa-services.html"><div class="course-image" style="${esc(featStyle(bizImg(x.image_path)))}"></div><div class="course-body"><span>${esc(x.icon || 'AFA SERVICES')}</span><h3>${esc(x.name)}</h3><p>${esc((x.description || '').slice(0, 140))}</p><strong>${x.base_price != null ? esc(`Desde ${kz(x.base_price)}`) : esc(x.price_note || 'Sob orçamento')}</strong><b>Pedir orçamento →</b></div></a>`;
const evtCard = (x) => { const d = new Date(x.starts_at).toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }); return `<a class="course-showcase reveal show" href="wal.html"><div class="course-image" style="${esc(featStyle(bizImg(x.poster_path)))}"></div><div class="course-body"><span>WAL · ${esc(d)}</span><h3>${esc(x.title)}</h3><p>${esc([x.modality, x.location].filter(Boolean).join(' · '))}</p><strong>${Number(x.price) > 0 ? esc(kz(x.price)) : 'Participação gratuita'}</strong><b>Inscrever-me →</b></div></a>`; };

async function applyFeatured(s) {
  let f; try { f = JSON.parse(s.home_featured || '{}'); } catch { f = {}; }
  const anchor = $('[data-cms-section="courses"]');
  if (!f.enabled || !anchor || s.show_featured === 'false') return;
  const ids = (a) => (Array.isArray(a) ? a.filter((x) => /^[0-9a-f-]{36}$/i.test(x)) : []);
  const sv = ids(f.services), ev = ids(f.events);
  const [svcs, evts] = await Promise.all([
    sv.length ? rest(`afa_service_catalog?select=id,name,description,icon,base_price,price_note,image_path&active=eq.true&id=in.(${sv.join(',')})&order=sort_order.asc`) : [],
    ev.length ? rest(`wal_events?select=id,title,poster_path,starts_at,location,modality,price&id=in.(${ev.join(',')})&order=starts_at.asc`)
      : f.auto_events ? rest(`wal_events?select=id,title,poster_path,starts_at,location,modality,price&status=eq.publicado&starts_at=gte.${encodeURIComponent(new Date().toISOString())}&order=starts_at.asc&limit=3`) : [],
  ]);
  if (!svcs.length && !evts.length) return;
  const sec = document.createElement('section');
  sec.className = 'section';
  sec.dataset.cmsSection = 'featured';
  sec.innerHTML = `<div class="container"><div class="section-head reveal show"><div><div class="kicker">Em destaque</div><h2>${esc(f.title || 'Em destaque')}</h2></div><p>${esc(f.subtitle || '')}</p></div><div class="course-showcase-grid">${evts.map(evtCard).join('')}${svcs.map(svcCard).join('')}</div></div>`;
  anchor.before(sec);
}

function applyCourses(courses) {
  const idioma = courses.filter((c) => c.section === 'idioma');
  const trein = courses.filter((c) => c.section === 'treinamento');
  const grid = $('[data-cms-course-grid="idioma"]');
  if (grid) grid.innerHTML = idioma.length ? idioma.map(pageCard).join('') : empty('Novos cursos de idiomas em breve.');
  const box = $('[data-cms-course-grid="treinamento"]');
  if (box) {
    box.innerHTML = trein.map(banner).join('');
    const sec = box.closest('section');
    if (sec && !trein.length) sec.hidden = true;
  }
  // Rodapé: lista dos cursos visíveis (cursos eliminados ou ocultos deixam de aparecer).
  document.querySelectorAll('[data-cms-footer-courses]').forEach((col) => {
    col.querySelectorAll('a').forEach((x) => x.remove());
    courses.forEach((c) => col.insertAdjacentHTML('beforeend', `<a href="${esc(courseHref(c))}">${esc(c.title)}</a>`));
  });
  const home = $('[data-cms-course-grid="home"]');
  if (home) {
    const list = courses.filter((c) => c.show_home);
    home.innerHTML = list.map(homeCard).join('');
    const sec = home.closest('section');
    if (sec && !list.length) sec.hidden = true;
  }
}

function applySettings(s) {
  const v = (k) => (s[k] !== undefined && s[k] !== '' ? s[k] : DEFAULTS[k]);
  const h1 = $('[data-cms-text="hero_title"]');
  if (h1) h1.innerHTML = `${esc(v('hero_title_1'))}<br><span class="gradient">${esc(v('hero_title_2'))}</span>`;
  const p = $('[data-cms-text="hero_text"]');
  if (p) p.textContent = v('hero_text');
  const cta = $('[data-cms-text="hero_cta"]');
  if (cta) cta.textContent = v('hero_cta_label');
  for (const [key, sel] of [['hero_image', '[data-cms-image="hero_image"]'], ['story_image', '[data-cms-image="story_image"]']]) {
    const img = $(sel);
    if (!img) continue;
    const val = s[key];
    if (val === '__none') { img.hidden = true; continue; }
    if (val) { img.src = /^https:\/\//.test(val) ? val : storageUrl(val); img.hidden = false; }
  }
  document.querySelectorAll('[data-cms-section]').forEach((el) => {
    if (s[`show_${el.dataset.cmsSection}`] === 'false') el.hidden = true;
  });
  const nets = [['social_facebook', 'Facebook'], ['social_instagram', 'Instagram'], ['social_youtube', 'YouTube'], ['social_tiktok', 'TikTok'], ['social_linkedin', 'LinkedIn']].filter(([k]) => /^https:\/\//i.test(s[k] || ''));
  const foot = $('footer .container');
  if (foot && nets.length && !$('.cms-social')) foot.insertAdjacentHTML('beforeend', `<div class="cms-social" aria-label="Redes sociais">${nets.map(([k, n]) => `<a href="${esc(s[k])}" target="_blank" rel="noopener noreferrer">${n}</a>`).join('')}</div>`);
  const text = (s.announcement_text || '').trim();
  if (text && !$('.cms-announce')) {
    const url = safeLink(s.announcement_url);
    const bar = document.createElement('div');
    bar.className = 'cms-announce';
    bar.setAttribute('role', 'status');
    bar.innerHTML = url ? `<a href="${esc(url)}">${esc(text)}</a>` : `<span>${esc(text)}</span>`;
    document.body.prepend(bar);
  }
}

(async () => {
  try {
    const [settingsRows, courseRows] = await Promise.all([
      rest('site_settings?select=key,value'),
      rest('site_courses?select=*&active=eq.true&order=sort_order.asc,created_at.asc'),
    ]);
    const s = settingsMap(settingsRows);
    applySettings(s);
    if (s.courses_managed === 'true') applyCourses(courseRows);
    await applyFeatured(s).catch(() => {});
  } catch { /* sem ligação ou tabelas em falta: mantém o conteúdo original */ } finally {
    clearTimeout(failsafe);
    done();
  }
})();
