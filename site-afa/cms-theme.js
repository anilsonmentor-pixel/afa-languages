// Vai buscar as definições do site e atualiza cores, textos e contactos em qualquer página/área (módulo).
import { rest, settingsMap, themeCss } from './cms-core.js';

export async function syncTheme() {
  try {
    const s = settingsMap(await rest('site_settings?select=key,value'));
    const A = window.AFACMS;
    for (const ctx of ['site', 'app', 'sub']) {
      try { localStorage.setItem(`afa-theme-${ctx}`, themeCss(s, ctx)); } catch { /* sem armazenamento */ }
    }
    const repl = (() => { try { return JSON.parse(s.text_replacements || '[]'); } catch { return []; } })();
    const contacts = { wa: s.contact_whatsapp || '', phone: s.contact_phone || '' };
    try { localStorage.setItem('afa-cms-repl', JSON.stringify(repl)); localStorage.setItem('afa-cms-contacts', JSON.stringify(contacts)); } catch { /* sem armazenamento */ }
    if (A) { A.setTheme(themeCss(s, A.ctx)); A.update(repl, contacts); }
    // Conteúdo editável das áreas (Sala de Jogos, AFA Connect, Saber Digital, D2R).
    for (const n of ['jogos', 'connect', 'loja', 'd2r']) {
      let o = {};
      try { o = JSON.parse(s[`area_${n}`] || '{}'); } catch { o = {}; }
      if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
      const next = JSON.stringify(o);
      let prev = null;
      try { prev = localStorage.getItem(`afa-area-${n}`); } catch { /* sem armazenamento */ }
      if (prev === next) continue;
      try { localStorage.setItem(`afa-area-${n}`, next); } catch { /* sem armazenamento */ }
      if (A) A.setArea(n, o);
    }
    return s;
  } catch { return null; }
}
syncTheme();
// Estação do ano (Natal, Ano Novo…): efeitos e cores para o site todo. Geridos em Painel > AFA English Club > Aparência.
import('../club/seasons.js').then((m) => m.initGlobal()).catch(() => { /* sem estação */ });
