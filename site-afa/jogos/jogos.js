(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const LANGS = { en: { name: 'Inglês', idx: 1, tts: 'en-GB' }, fr: { name: 'Francês', idx: 2, tts: 'fr-FR' }, es: { name: 'Espanhol', idx: 3, tts: 'es-ES' }, pt: { name: 'Português', idx: 0, tts: 'pt-PT' } };
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
const shuffle = (a, rnd = Math.random) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const pick = (a, n, rnd) => shuffle(a, rnd).slice(0, n);
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v); }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}
const today = () => new Date().toISOString().slice(0, 10);

// ---------- Estado e progresso ----------
const KEY = 'afa_jogos_v1';
const defaults = { xp: 0, streak: 0, lastDay: null, played: 0, best: {}, badges: {}, langs: {}, lang: 'en', sound: true, daily: null };
let S = { ...defaults };
try { S = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* sem armazenamento */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignora */ } };
// ---------- Conteúdo editável (Gestão do site → Sala de Jogos). Sem alterações, tudo fica como estava. ----------
const AREA = () => (window.AFACMS && window.AFACMS.area('jogos')) || {};
const T = (k, d) => { const v = AREA()[k]; return typeof v === 'string' && v.trim() ? v.trim() : d; };
const XPL = () => { const n = Number(AREA().xp_per_level); return Number.isFinite(n) && n >= 20 && n <= 5000 ? Math.round(n) : 120; };
const LEVELS_DEF = ['Iniciante', 'Explorador', 'Praticante', 'Comunicador', 'Fluente', 'Mestre', 'Lenda'];
const levelNames = () => { const a = AREA().level_names; return Array.isArray(a) && a.length && a.every((x) => typeof x === 'string' && x.trim()) ? a : LEVELS_DEF; };
const levelOf = (xp) => Math.floor(xp / XPL()) + 1;
const levelName = (lv) => { const L = levelNames(); return L[Math.min(L.length - 1, Math.floor((lv - 1) / 2))]; };
const DATA_ORIG = { vocab: window.AFA_VOCAB, sentences: window.AFA_SENTENCES, irregular: window.AFA_IRREGULAR };
function applyData() {
  const a = AREA();
  const okRows = (v, min, cols) => Array.isArray(v) && v.filter((r) => Array.isArray(r) && r.length >= cols && r.slice(0, cols).every((x) => typeof x === 'string' && x.trim())).length >= min;
  window.AFA_VOCAB = okRows(a.vocab, 12, 4) ? a.vocab : DATA_ORIG.vocab;
  window.AFA_IRREGULAR = okRows(a.irregular, 6, 3) ? a.irregular : DATA_ORIG.irregular;
  const sent = { ...DATA_ORIG.sentences };
  if (a.sentences && typeof a.sentences === 'object') for (const [k, v] of Object.entries(a.sentences)) if (k in sent && Array.isArray(v) && v.length >= 4) sent[k] = v;
  window.AFA_SENTENCES = sent;
}
applyData();
const BADGES_DEF = {
  first: ['Primeiro passo', 'Completaste o teu primeiro jogo.', '🚀'], games5: ['Em ritmo', '5 jogos completos.', '🔥'], games25: ['Maratonista', '25 jogos completos.', '🏅'],
  perfect: ['Pontaria perfeita', '10/10 no desafio de vocabulário.', '🎯'], streak3: ['3 dias seguidos', 'Jogaste 3 dias de seguida.', '📅'], streak7: ['Semana de ouro', '7 dias seguidos.', '🌟'],
  xp500: ['500 XP', 'Chegaste aos 500 pontos de experiência.', '💎'], poly: ['Poliglota', 'Jogaste em 3 idiomas diferentes.', '🌍'], daily: ['Desafio do dia', 'Completaste um desafio diário.', '☀️'],
  hang: ['Sem forca', 'Ganhaste 3 rondas na forca num jogo.', '🪢'], memory: ['Memória de elefante', 'Pares em 12 jogadas ou menos.', '🐘'],
};
const BG = () => {
  const o = AREA().badges, out = {};
  Object.entries(BADGES_DEF).forEach(([id, [n, d, e]], i) => {
    const x = Array.isArray(o) ? (o.find((y) => y && y.id === id) || (o[i] && !o[i].id ? o[i] : null)) : null;
    const s = (v, def) => (typeof v === 'string' && v.trim() ? v.trim() : def);
    out[id] = x ? [s(x.name, n), s(x.desc, d), s(x.icon, e)] : [n, d, e];
  });
  return out;
};
function award(id) { if (S.badges[id]) return null; S.badges[id] = today(); return id; }

// ---------- Som e efeitos ----------
let ac;
function beep(ok) {
  if (!S.sound) return;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = ok ? 660 : 180; g.gain.value = 0.06; o.connect(g); g.connect(ac.destination); o.start(); o.frequency.exponentialRampToValueAtTime(ok ? 990 : 120, ac.currentTime + 0.14); o.stop(ac.currentTime + 0.16); } catch { /* sem áudio */ }
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  const colors = ['#e3121f', '#1f5fe6', '#4f86ff', '#ffffff', '#ffd23f'];
  for (let i = 0; i < 46; i++) { const p = h('i'); p.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${Math.random() * .4}s;animation-duration:${1.4 + Math.random() * 1.2}s;transform:rotate(${Math.random() * 360}deg)`; box.append(p); }
  document.body.append(box); setTimeout(() => box.remove(), 3200);
}
function speak(text, lang, rate = 0.9) {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = LANGS[lang].tts; u.rate = rate; speechSynthesis.speak(u); return true;
}

// ---------- Dados por idioma ----------
function pairs(lang) {
  const out = AFA_VOCAB.map((r) => (lang === 'pt' ? [r[0], r[1]] : [r[LANGS[lang].idx], r[0]])).filter((p) => norm(p[0]) !== norm(p[1]) && norm(p[0]).length > 1);
  return out;
}
const meaningLang = (lang) => (lang === 'pt' ? 'inglês' : 'português');

// ---------- Arena ----------
const arena = $('#arena'), stage = $('#stage'), arenaTitle = $('#arena-title'), arenaScore = $('#arena-score');
let timers = [], current = null;
const clearTimers = () => { timers.forEach(clearInterval); timers.forEach(clearTimeout); timers = []; };
const every = (fn, ms) => { const t = setInterval(fn, ms); timers.push(t); return t; };
const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };

function openGame(id, opts = {}) {
  const g = GAMES.find((x) => x.id === id); if (!g) return;
  clearTimers(); current = { g, opts, points: 0 };
  arena.hidden = false; arenaTitle.textContent = opts.daily ? 'Desafio do dia' : g.name; setPoints(0);
  stage.replaceChildren(); arena.scrollIntoView({ behavior: 'smooth', block: 'start' });
  g.start(stage, { lang: S.lang, opts, add: addPoints, finish });
}
function closeGame() { clearTimers(); arena.hidden = true; current = null; render(); window.scrollTo({ top: $('#jogos').offsetTop - 80, behavior: 'smooth' }); }
function setPoints(n) { current && (current.points = n); arenaScore.textContent = n; }
function addPoints(n) { setPoints(Math.max(0, (current?.points || 0) + n)); }

function finish({ points, correct, total, xp, extra = {} }) {
  clearTimers();
  const { g, opts } = current;
  const before = levelOf(S.xp);
  let gain = xp;
  const earned = [];
  const day = today();
  if (S.lastDay !== day) { const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10); S.streak = S.lastDay === y ? S.streak + 1 : 1; S.lastDay = day; }
  if (opts.daily && S.daily !== day) { S.daily = day; gain += 50; earned.push(award('daily')); }
  S.xp += gain; S.played += 1; S.langs[S.lang] = true;
  const bk = g.id + (opts.daily ? '-daily' : '');
  const newBest = points > (S.best[bk] || 0); if (newBest) S.best[bk] = points;
  earned.push(award('first'));
  if (S.played >= 5) earned.push(award('games5'));
  if (S.played >= 25) earned.push(award('games25'));
  if (S.streak >= 3) earned.push(award('streak3'));
  if (S.streak >= 7) earned.push(award('streak7'));
  if (S.xp >= 500) earned.push(award('xp500'));
  if (Object.keys(S.langs).length >= 3) earned.push(award('poly'));
  if (extra.perfect) earned.push(award('perfect'));
  if (extra.hang) earned.push(award('hang'));
  if (extra.memory) earned.push(award('memory'));
  save();
  const lv = levelOf(S.xp), good = total ? correct / total >= 0.7 : points > 0;
  if (good) { confetti(); beep(true); }
  const badges = earned.filter(Boolean);
  stage.replaceChildren(h('div', { class: 'result' },
    h('div', { class: 'result-emoji', 'aria-hidden': 'true' }, good ? '🏆' : '💪'),
    h('h3', {}, good ? T('result_good', 'Excelente trabalho!') : T('result_ok', 'Boa tentativa!')),
    h('p', { class: 'result-line' }, total ? `${correct} de ${total} certas · ${points} pontos` : `${points} pontos`),
    newBest && points > 0 ? h('p', { class: 'pill good' }, 'Novo recorde neste dispositivo') : null,
    h('p', { class: 'xp-gain' }, `+${gain} XP`),
    lv > before ? h('p', { class: 'pill good' }, `Subiste para o nível ${lv} · ${levelName(lv)}`) : null,
    badges.map((b) => h('p', { class: 'pill badge-new' }, `${BG()[b][2]} Medalha: ${BG()[b][0]}`)),
    h('div', { class: 'result-actions' }, h('button', { class: 'btn btn-primary', onclick: () => openGame(g.id, opts.daily ? {} : opts) }, T('btn_again', 'Jogar outra vez')), h('button', { class: 'btn btn-light', onclick: closeGame }, T('btn_back', 'Voltar aos jogos')))));
  render();
}

// ---------- Jogos ----------
const ask = (stage, node) => stage.replaceChildren(node);
function timerBar(total, onEnd) {
  const bar = h('div', { class: 'tbar' }, h('i')); const fill = bar.firstChild; let left = total;
  fill.style.width = '100%';
  const t = every(() => { left -= 0.1; fill.style.width = Math.max(0, (left / total) * 100) + '%'; if (left <= 0) { clearInterval(t); onEnd(); } }, 100);
  return { el: bar, left: () => left, stop: () => clearInterval(t) };
}
function feedback(btn, ok) { btn.classList.add(ok ? 'ok' : 'bad'); beep(ok); }

// 1. Desafio de vocabulário
function quiz(stage, { lang, opts, add, finish }) {
  const rnd = opts.daily ? seeded(today() + lang) : Math.random;
  const P = pairs(lang), qs = pick(P, 10, rnd); let i = 0, ok = 0;
  const next = () => {
    if (i >= qs.length) return finish({ points: ok * 10, correct: ok, total: qs.length, xp: ok * 4 + (ok === qs.length ? 20 : 0), extra: { perfect: ok === qs.length } });
    const [w, m] = qs[i]; const opts4 = shuffle([m, ...pick(P.filter((p) => p[1] !== m), 3, rnd).map((p) => p[1])], rnd);
    let done = false;
    const tb = timerBar(15, () => { if (!done) { done = true; reveal(null); } });
    const reveal = (btn) => {
      tb.stop(); done = true;
      [...list.children].forEach((b) => { b.disabled = true; if (b.textContent === m) b.classList.add('ok'); });
      if (btn) { const good = btn.textContent === m; if (good) { ok++; add(10); } else btn.classList.add('bad'); beep(good); } else beep(false);
      later(() => { i++; next(); }, 900);
    };
    const list = h('div', { class: 'opts' }, opts4.map((o) => h('button', { class: 'opt', onclick: (e) => !done && reveal(e.currentTarget) }, o)));
    ask(stage, h('div', {}, h('p', { class: 'step' }, `Pergunta ${i + 1} de ${qs.length}`), tb.el, h('p', { class: 'prompt' }, 'O que significa:'), h('h3', { class: 'big' }, w), lang !== 'pt' ? h('button', { class: 'icon-btn', 'aria-label': 'Ouvir', onclick: () => speak(w, lang) }, '🔊 Ouvir') : null, list));
  };
  next();
}

// 2. Pares de palavras (memória)
function memory(stage, { lang, add, finish }) {
  const P = pick(pairs(lang), 8, Math.random); let moves = 0, found = 0, first = null, lock = false; const t0 = Date.now();
  const cards = shuffle(P.flatMap((p, k) => [{ k, t: p[0] }, { k, t: p[1] }]));
  const info = h('p', { class: 'step' }, 'Jogadas: 0');
  const grid = h('div', { class: 'mem' }, cards.map((c) => h('button', { class: 'card-m', 'aria-label': 'Carta escondida', onclick: (e) => flip(e.currentTarget, c) }, h('span', {}, '?'))));
  function flip(el, c) {
    if (lock || el.classList.contains('up') || el.classList.contains('done')) return;
    el.classList.add('up'); el.firstChild.textContent = c.t;
    if (!first) { first = { el, c }; return; }
    moves++; info.textContent = `Jogadas: ${moves}`;
    if (first.c.k === c.k) { first.el.classList.add('done'); el.classList.add('done'); beep(true); found++; add(15); first = null; if (found === P.length) { const secs = Math.round((Date.now() - t0) / 1000); later(() => finish({ points: Math.max(10, 200 - moves * 5 - secs), correct: found, total: P.length, xp: 30 + (moves <= 14 ? 20 : 0), extra: { memory: moves <= 12 } }), 600); } }
    else { lock = true; beep(false); const a = first; first = null; later(() => { [a.el, el].forEach((x) => { x.classList.remove('up'); x.firstChild.textContent = '?'; }); lock = false; }, 800); }
  }
  ask(stage, h('div', {}, h('p', { class: 'prompt' }, `Liga cada palavra à sua tradução em ${meaningLang(lang)}.`), info, grid));
}

// 3. Palavra embaralhada
function scramble(stage, { lang, add, finish }) {
  const words = pick(pairs(lang).filter((p) => /^[a-zà-ÿœ]+$/i.test(p[0]) && p[0].length >= 5), 8, Math.random); let i = 0, ok = 0;
  const next = () => {
    if (i >= words.length) return finish({ points: ok * 10, correct: ok, total: words.length, xp: ok * 4 });
    const [w, m] = words[i]; let hint = false, s = w;
    for (let t = 0; t < 8 && s === w; t++) s = shuffle([...w]).join('');
    const input = h('input', { class: 'field', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'A tua resposta' });
    const msg = h('p', { class: 'msg', role: 'status' });
    const check = () => {
      if (norm(input.value) === norm(w)) { ok++; add(hint ? 7 : 10); beep(true); msg.textContent = '✔ Certo!'; msg.className = 'msg ok'; later(() => { i++; next(); }, 700); }
      else { beep(false); msg.textContent = 'Ainda não. Tenta outra vez.'; msg.className = 'msg bad'; input.select(); }
    };
    ask(stage, h('div', {}, h('p', { class: 'step' }, `Palavra ${i + 1} de ${words.length}`), h('p', { class: 'prompt' }, `Ordena as letras (significa “${m}”):`),
      h('div', { class: 'letters' }, [...s].map((c) => h('span', {}, c.toUpperCase()))), input, msg,
      h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', onclick: check }, 'Verificar'),
        h('button', { class: 'btn btn-light', onclick: () => { hint = true; msg.textContent = `Pista: começa por “${w[0].toUpperCase()}” e tem ${w.length} letras.`; msg.className = 'msg'; } }, 'Pista (−3)'),
        h('button', { class: 'btn btn-light', onclick: () => { i++; next(); } }, 'Saltar'))));
    input.addEventListener('keydown', (e) => e.key === 'Enter' && check()); input.focus();
  };
  next();
}

// 4. Forca
function hangman(stage, { lang, add, finish }) {
  const words = pick(pairs(lang).filter((p) => /^[a-zà-ÿœ]+$/i.test(p[0]) && p[0].length >= 4 && p[0].length <= 10), 5, Math.random); let i = 0, wins = 0;
  const next = () => {
    if (i >= words.length) return finish({ points: wins * 20, correct: wins, total: words.length, xp: wins * 6, extra: { hang: wins >= 3 } });
    const [w, m] = words[i]; const target = norm(w); const used = new Set(); let lives = 6;
    const word = h('div', { class: 'hang-word', 'aria-live': 'polite' }); const info = h('p', { class: 'step' });
    const kb = h('div', { class: 'kb' }, 'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => h('button', { class: 'key', onclick: (e) => guess(c, e.currentTarget) }, c.toUpperCase())));
    const draw = () => {
      word.textContent = [...w].map((ch) => (used.has(norm(ch)) ? ch.toUpperCase() : '_')).join(' ');
      info.textContent = `Palavra ${i + 1} de ${words.length} · Vidas: ${'❤'.repeat(lives)}${'♡'.repeat(6 - lives)}`;
    };
    const guess = (c, btn) => {
      if (used.has(c)) return; used.add(c); btn.disabled = true;
      if (target.includes(c)) { btn.classList.add('ok'); beep(true); } else { btn.classList.add('bad'); lives--; beep(false); }
      draw();
      const won = [...target].every((x) => used.has(x));
      if (won || lives === 0) { kb.querySelectorAll('button').forEach((b) => (b.disabled = true)); if (won) { wins++; add(20); } else word.textContent = [...w].join(' ').toUpperCase(); later(() => { i++; next(); }, 1100); }
    };
    ask(stage, h('div', {}, info, h('p', { class: 'prompt' }, `Dica: significa “${m}”`), word, kb)); draw();
  };
  next();
}

// 5. Ouvir e escrever
function listening(stage, { lang, add, finish }) {
  const words = pick(pairs(lang), 8, Math.random); let i = 0, ok = 0;
  const next = () => {
    if (i >= words.length) return finish({ points: ok * 12, correct: ok, total: words.length, xp: ok * 5 });
    const [w, m] = words[i]; const input = h('input', { class: 'field', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Escreve o que ouviste' }); const msg = h('p', { class: 'msg', role: 'status' });
    const check = () => {
      if (norm(input.value) === norm(w)) { ok++; add(12); beep(true); msg.textContent = `✔ ${w} = ${m}`; msg.className = 'msg ok'; later(() => { i++; next(); }, 900); }
      else { beep(false); msg.textContent = 'Não é bem isso. Ouve outra vez.'; msg.className = 'msg bad'; }
    };
    ask(stage, h('div', {}, h('p', { class: 'step' }, `Palavra ${i + 1} de ${words.length}`), h('p', { class: 'prompt' }, 'Ouve e escreve a palavra:'),
      h('div', { class: 'row center' }, h('button', { class: 'btn btn-primary', onclick: () => speak(w, lang, 0.9) }, '🔊 Ouvir'), h('button', { class: 'btn btn-light', onclick: () => speak(w, lang, 0.5) }, '🐢 Devagar')),
      input, msg, h('div', { class: 'row' }, h('button', { class: 'btn btn-primary', onclick: check }, 'Verificar'), h('button', { class: 'btn btn-light', onclick: () => { msg.textContent = `Era: ${w} (${m})`; msg.className = 'msg'; later(() => { i++; next(); }, 1200); } }, 'Ver resposta'))));
    input.addEventListener('keydown', (e) => e.key === 'Enter' && check()); input.focus(); later(() => speak(w, lang), 300);
  };
  next();
}

// 6. Verdadeiro ou falso (60 s)
function truefalse(stage, { lang, add, finish }) {
  const P = pairs(lang); let ok = 0, bad = 0, streak = 0, locked = false;
  const card = h('div', { class: 'tf-card' }); const info = h('p', { class: 'step' });
  const tb = timerBar(60, () => finish({ points: Math.max(0, ok * 10 - bad * 5), correct: ok, total: ok + bad, xp: Math.min(60, ok * 3) }));
  let truth;
  const nextQ = () => { const p = P[Math.floor(Math.random() * P.length)]; truth = Math.random() < 0.5; const m = truth ? p[1] : pick(P.filter((x) => x[1] !== p[1]), 1)[0][1]; card.replaceChildren(h('b', {}, p[0]), h('span', {}, '='), h('b', {}, m)); card.classList.remove('ok', 'bad'); locked = false; info.textContent = `Certas: ${ok} · Erradas: ${bad} · Série: ${streak}`; };
  const ans = (v) => { if (locked) return; locked = true; const good = v === truth; card.classList.add(good ? 'ok' : 'bad'); beep(good); if (good) { ok++; streak++; add(10 + (streak >= 5 ? 5 : 0)); } else { bad++; streak = 0; add(-5); } later(nextQ, 350); };
  ask(stage, h('div', {}, h('p', { class: 'prompt' }, 'A tradução está certa? Tens 60 segundos.'), tb.el, info, card, h('div', { class: 'row center' }, h('button', { class: 'btn btn-primary', onclick: () => ans(true) }, '✔ Verdadeiro'), h('button', { class: 'btn btn-red', onclick: () => ans(false) }, '✖ Falso'))));
  nextQ();
}

// 7. Completa a frase
function sentences(stage, { lang, add, finish }) {
  const qs = pick(AFA_SENTENCES[lang], 8, Math.random); let i = 0, ok = 0;
  const next = () => {
    if (i >= qs.length) return finish({ points: ok * 12, correct: ok, total: qs.length, xp: ok * 5 });
    const q = qs[i]; let done = false;
    const list = h('div', { class: 'opts' }, shuffle(q.o).map((o) => h('button', { class: 'opt', onclick: (e) => { if (done) return; done = true; const good = o === q.a; if (good) { ok++; add(12); } feedback(e.currentTarget, good); [...list.children].forEach((b) => { b.disabled = true; if (b.textContent === q.a) b.classList.add('ok'); }); later(() => { i++; next(); }, 1000); } }, o)));
    ask(stage, h('div', {}, h('p', { class: 'step' }, `Frase ${i + 1} de ${qs.length}`), h('p', { class: 'prompt' }, 'Escolhe a palavra certa:'), h('h3', { class: 'big sentence' }, q.s), list));
  };
  next();
}

// 8. Tradução relâmpago (60 s)
function typing(stage, { lang, add, finish }) {
  const P = shuffle(pairs(lang)); let i = 0, ok = 0, bad = 0;
  const input = h('input', { class: 'field', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Tradução' }); const word = h('h3', { class: 'big' }); const msg = h('p', { class: 'msg', role: 'status' }); const info = h('p', { class: 'step' });
  const tb = timerBar(60, () => finish({ points: ok * 10, correct: ok, total: ok + bad, xp: Math.min(70, ok * 4) }));
  const show = () => { word.textContent = P[i % P.length][1]; input.value = ''; info.textContent = `Certas: ${ok} · Erradas: ${bad}`; input.focus(); };
  const submit = () => { const [t] = P[i % P.length]; if (norm(input.value) === norm(t)) { ok++; add(10); beep(true); msg.textContent = '✔'; msg.className = 'msg ok'; } else { bad++; beep(false); msg.textContent = `Era: ${t}`; msg.className = 'msg bad'; } i++; show(); };
  input.addEventListener('keydown', (e) => e.key === 'Enter' && submit());
  ask(stage, h('div', {}, h('p', { class: 'prompt' }, `Escreve em ${LANGS[lang].name.toLowerCase()} (60 segundos):`), tb.el, info, word, input, msg, h('button', { class: 'btn btn-primary', onclick: submit }, 'Enviar (Enter)')));
  show();
}

// 9. Sopa de letras
function wordsearch(stage, { lang, add, finish }) {
  const N = 10, dirs = [[0, 1], [1, 0], [1, 1], [-1, 1]];
  const list = pick(pairs(lang).filter((p) => { const n = norm(p[0]); return n.length >= 4 && n.length <= 8 && norm(p[0]) === p[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }), 6, Math.random);
  const grid = Array.from({ length: N }, () => Array(N).fill(''));
  const placed = [];
  for (const [w, m] of list) {
    const n = norm(w);
    for (let tries = 0; tries < 200; tries++) {
      const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)]; const r = Math.floor(Math.random() * N), c = Math.floor(Math.random() * N);
      const er = r + dr * (n.length - 1), ec = c + dc * (n.length - 1); if (er < 0 || er >= N || ec < 0 || ec >= N) continue;
      if ([...n].some((ch, k) => grid[r + dr * k][c + dc * k] && grid[r + dr * k][c + dc * k] !== ch)) continue;
      [...n].forEach((ch, k) => (grid[r + dr * k][c + dc * k] = ch)); placed.push({ w, n, m, r, c, dr, dc, done: false }); break;
    }
  }
  const letters = 'abcdefghijklmnopqrstuvwxyz'; grid.forEach((row) => row.forEach((_, c, a) => { if (!a[c]) a[c] = letters[Math.floor(Math.random() * 26)]; }));
  const cells = {}; let start = null; const t0 = Date.now();
  const board = h('div', { class: 'ws', style: `--n:${N}` });
  grid.forEach((row, r) => row.forEach((ch, c) => { const b = h('button', { class: 'ws-c', 'aria-label': ch, onclick: () => tap(r, c) }, ch.toUpperCase()); cells[r + ',' + c] = b; board.append(b); }));
  const wl = h('ul', { class: 'ws-list' }, placed.map((p) => { p.li = h('li', {}, h('b', {}, p.w), ` · ${p.m}`); return p.li; }));
  const info = h('p', { class: 'step' }, 'Toca na primeira e na última letra de cada palavra.');
  function tap(r, c) {
    if (!start) { start = [r, c]; cells[r + ',' + c].classList.add('sel'); return; }
    const [r0, c0] = start; cells[r0 + ',' + c0].classList.remove('sel'); start = null;
    const hit = placed.find((p) => !p.done && ((p.r === r0 && p.c === c0 && p.r + p.dr * (p.n.length - 1) === r && p.c + p.dc * (p.n.length - 1) === c) || (p.r === r && p.c === c && p.r + p.dr * (p.n.length - 1) === r0 && p.c + p.dc * (p.n.length - 1) === c0)));
    if (!hit) { beep(false); return; }
    hit.done = true; beep(true); add(20); hit.li.classList.add('found');
    for (let k = 0; k < hit.n.length; k++) cells[(hit.r + hit.dr * k) + ',' + (hit.c + hit.dc * k)].classList.add('found');
    if (placed.every((p) => p.done)) { const secs = Math.round((Date.now() - t0) / 1000); later(() => finish({ points: placed.length * 20 + Math.max(0, 120 - secs), correct: placed.length, total: placed.length, xp: 35 }), 500); }
  }
  ask(stage, h('div', {}, info, h('div', { class: 'ws-wrap' }, board, wl)));
}

// 10. Verbos irregulares (inglês)
function irregular(stage, { add, finish }) {
  const qs = pick(AFA_IRREGULAR, 10, Math.random); let i = 0, ok = 0;
  const next = () => {
    if (i >= qs.length) return finish({ points: ok * 10, correct: ok, total: qs.length, xp: ok * 4 });
    const v = qs[i], part = i % 2 === 1; const a = part ? v[2] : v[1]; const forms = [...new Set(AFA_IRREGULAR.flatMap((x) => [x[1], x[2]]).filter((x) => x !== a))];
    const o = shuffle([a, ...pick(forms, 3)]); let done = false;
    const list = h('div', { class: 'opts' }, o.map((x) => h('button', { class: 'opt', onclick: (e) => { if (done) return; done = true; const good = x === a; if (good) { ok++; add(10); } feedback(e.currentTarget, good); [...list.children].forEach((b) => { b.disabled = true; if (b.textContent === a) b.classList.add('ok'); }); later(() => { i++; next(); }, 900); } }, x)));
    ask(stage, h('div', {}, h('p', { class: 'step' }, `Verbo ${i + 1} de ${qs.length}`), h('p', { class: 'prompt' }, part ? 'Past participle de:' : 'Past simple de:'), h('h3', { class: 'big' }, v[0]), list));
  };
  next();
}

const GAMES = [
  { id: 'quiz', name: 'Desafio de vocabulário', icon: '✧', tag: 'Mais jogado', desc: '10 perguntas com tempo. Quanto mais rápido, melhor.', start: quiz },
  { id: 'memory', name: 'Pares de palavras', icon: '🧠', desc: 'Jogo da memória: liga cada palavra à tradução.', start: memory },
  { id: 'scramble', name: 'Palavra embaralhada', icon: '🔤', desc: 'Ordena as letras e descobre a palavra.', start: scramble },
  { id: 'hangman', name: 'Forca', icon: '🪢', desc: '5 palavras, 6 vidas cada. Adivinha letra a letra.', start: hangman },
  { id: 'listening', name: 'Ouvir e escrever', icon: '🎧', desc: 'Ouve a pronúncia e escreve a palavra.', start: listening, needs: 'tts' },
  { id: 'truefalse', name: 'Verdadeiro ou falso', icon: '⚡', desc: '60 segundos para validar traduções. Série dá bónus.', start: truefalse },
  { id: 'sentences', name: 'Completa a frase', icon: '✍️', desc: 'Escolhe a palavra que completa a frase (gramática).', start: sentences },
  { id: 'typing', name: 'Tradução relâmpago', icon: '⌨️', desc: 'Escreve o máximo de traduções em 60 segundos.', start: typing },
  { id: 'wordsearch', name: 'Sopa de letras', icon: '🔍', desc: 'Encontra 6 palavras escondidas na grelha.', start: wordsearch },
  { id: 'irregular', name: 'Verbos irregulares', icon: '📘', desc: 'Past simple e past participle. Só para inglês.', start: irregular, only: 'en' },
];

// ---------- Interface principal ----------
// Lista de jogos como o administrador definiu: nome, ícone, etiqueta, descrição, visibilidade e ordem.
function gameList() {
  const o = AREA().games;
  if (!Array.isArray(o) || !o.length) return GAMES;
  const s = (v, d) => (typeof v === 'string' && v.trim() ? v.trim() : d);
  const out = [];
  o.forEach((x) => {
    const g = x && GAMES.find((y) => y.id === x.id);
    if (!g || x.on === false) return;
    out.push({ ...g, name: s(x.name, g.name), icon: s(x.icon, g.icon), tag: typeof x.tag === 'string' ? x.tag.trim() : g.tag, desc: s(x.desc, g.desc) });
  });
  GAMES.forEach((g) => { if (!o.some((x) => x && x.id === g.id)) out.push(g); });
  return out;
}
function render() {
  const XP = XPL(), lv = levelOf(S.xp), into = S.xp % XP;
  $('#p-level').textContent = `${T('lbl_level', 'Nível')} ${lv} · ${levelName(lv)}`;
  $('#p-xp').textContent = S.xp; $('#p-streak').textContent = S.streak; $('#p-played').textContent = S.played;
  $('#p-bar').style.width = (into / XP) * 100 + '%'; $('#p-next').textContent = `${XP - into} ${T('lbl_next', 'XP para o nível')} ${lv + 1}`;
  $('#sound').textContent = S.sound ? '🔊 Som ligado' : '🔇 Som desligado'; $('#sound').setAttribute('aria-pressed', String(S.sound));
  document.querySelectorAll('.lang-btn').forEach((b) => { const on = b.dataset.lang === S.lang; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const ttsOk = 'speechSynthesis' in window;
  const grid = $('#grid'); grid.replaceChildren(...gameList().map((g) => {
    const off = (g.only && g.only !== S.lang) || (g.needs === 'tts' && !ttsOk);
    const best = S.best[g.id];
    return h('article', { class: 'game-card' + (off ? ' off' : '') },
      h('div', { class: 'gc-top' }, h('span', { class: 'gc-icon', 'aria-hidden': 'true' }, g.icon), g.tag ? h('span', { class: 'gc-tag' }, g.tag) : null),
      h('h3', {}, g.name), h('p', {}, g.desc),
      h('div', { class: 'gc-foot' }, h('small', {}, best ? `${T('lbl_record', 'Recorde')}: ${best}` : off ? (g.only ? 'Só para inglês' : 'Sem voz neste navegador') : T('lbl_no_record', 'Ainda sem recorde')),
        h('button', { class: 'btn btn-primary', disabled: off, onclick: () => openGame(g.id) }, T('lbl_play', 'Jogar →'))));
  }));
  const done = S.daily === today();
  $('#daily-btn').textContent = done ? T('daily_done', 'Concluído hoje ✔') : T('daily_btn', 'Jogar desafio do dia'); $('#daily-btn').disabled = done;
  $('#badges').replaceChildren(...Object.entries(BG()).map(([id, [n, d, e]]) => h('li', { class: S.badges[id] ? 'got' : '' }, h('span', { 'aria-hidden': 'true' }, S.badges[id] ? e : '🔒'), h('b', {}, n), h('small', {}, d))));
}
document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { S.lang = b.dataset.lang; save(); render(); }));
$('#sound').addEventListener('click', () => { S.sound = !S.sound; save(); render(); });
$('#daily-btn').addEventListener('click', () => openGame('quiz', { daily: true }));
$('#arena-close').addEventListener('click', closeGame);
$('#reset').addEventListener('click', () => { if (confirm('Apagar o teu progresso neste dispositivo?')) { S = { ...defaults }; save(); render(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !arena.hidden) closeGame(); });
$('#year').textContent = new Date().getFullYear();
render();
if (window.AFACMS) {
  window.AFACMS.bind('jogos');
  // Quando chega conteúdo novo do servidor, atualiza a lista e os textos (sem interromper um jogo em curso).
  window.AFACMS.onArea('jogos', () => { applyData(); if (!current) render(); });
}
window.AFA_GAMES_TEST = { openGame, GAMES, pairs, norm };
})();
