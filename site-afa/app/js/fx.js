// Efeitos e pequenas interações. Nenhum acesso ao DOM ao importar (testável em Node).
// Respeita "reduzir movimento" do sistema: sem contagens, confetti nem ondulações.
export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function parseCount(value) {
  const m = /^(\d+(?:[.,]\d+)?)(\s?%)?$/.exec(String(value ?? '').trim());
  if (!m) return null;
  const decimals = (m[1].split(/[.,]/)[1] || '').length;
  return { to: Number(m[1].replace(',', '.')), suffix: m[2] ? '%' : '', decimals };
}

export function formatCount(n, decimals = 0, suffix = '') {
  return `${n.toLocaleString('pt-PT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Boa noite';
  if (h < 12) return 'Bom dia';
  if (h < 20) return 'Boa tarde';
  return 'Boa noite';
}

// Números dos cartões sobem de 0 até ao valor (o valor final já está no HTML).
export function animateCounts(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count);
    const decimals = Number(el.dataset.decimals || 0);
    const suffix = el.dataset.suffix || '';
    const final = formatCount(to, decimals, suffix);
    if (reducedMotion() || !Number.isFinite(to) || to === 0) {
      el.textContent = final;
      return;
    }
    const start = performance.now();
    const dur = 900;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = t < 1 ? formatCount(to * eased, decimals, suffix) : final;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// Entrada escalonada: define --i em cada elemento (usado pelo CSS como atraso).
export function stagger(container, selector) {
  container.querySelectorAll(selector).forEach((el, i) => el.style.setProperty('--i', String(Math.min(i, 14))));
}

export function confetti(originEl, count = 22) {
  if (reducedMotion() || !originEl?.getBoundingClientRect) return;
  const r = originEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = `confetti c${i % 3}`;
    const angle = Math.random() * Math.PI * 2;
    const dist = 60 + Math.random() * 110;
    p.style.left = `${cx}px`;
    p.style.top = `${cy}px`;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist - 40}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1000);
  }
}

export function shake(el) {
  if (!el || reducedMotion()) return;
  el.classList.remove('shake');
  void el.offsetWidth; // reinicia a animação
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 500);
}

function initRipple() {
  document.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest?.('.btn');
    if (!b || b.disabled || reducedMotion()) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height);
    const s = document.createElement('span');
    s.className = 'ripple';
    s.style.width = `${size}px`;
    s.style.height = `${size}px`;
    s.style.left = `${ev.clientX - r.left - size / 2}px`;
    s.style.top = `${ev.clientY - r.top - size / 2}px`;
    b.appendChild(s);
    setTimeout(() => s.remove(), 650);
  });
}

// Tema claro/escuro: segue o sistema até o utilizador escolher.
const THEME_KEY = 'anison-theme';
export function currentTheme() {
  const t = document.documentElement.dataset.theme;
  if (t === 'dark' || t === 'light') return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function initTheme() {
  try {
    const s = localStorage.getItem(THEME_KEY);
    if (s === 'dark' || s === 'light') document.documentElement.dataset.theme = s;
  } catch {
    /* sem armazenamento: segue o sistema */
  }
}
export function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* ignora */
  }
  return next;
}

export function initFx() {
  initTheme();
  initRipple();
}
