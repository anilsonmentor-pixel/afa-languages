// Submenu "AFA BUSINESS SERVICES" (carregado em todas as páginas do site).
document.querySelectorAll('.menu-drop').forEach((d) => {
  const btn = d.querySelector('.menu-drop-btn');
  const close = () => { d.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', () => { const o = d.classList.toggle('open'); btn.setAttribute('aria-expanded', String(o)); });
  document.addEventListener('click', (e) => { if (!d.contains(e.target)) close(); });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); btn.focus(); } });
});
