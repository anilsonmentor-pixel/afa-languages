// Limpeza ao mudar de página: canais em tempo real, temporizadores e ouvintes globais.
const fns = new Set();

export function onLeave(fn) {
  if (typeof fn === 'function') fns.add(fn);
  return fn;
}

export function runLeave() {
  for (const fn of [...fns]) {
    fns.delete(fn);
    try { fn(); } catch { /* ignorar */ }
  }
}

// Parâmetros depois do caminho: #/mensagens?c=<id>
export function hashParams() {
  const q = (typeof location !== 'undefined' ? location.hash : '').split('?')[1] || '';
  return new URLSearchParams(q);
}
