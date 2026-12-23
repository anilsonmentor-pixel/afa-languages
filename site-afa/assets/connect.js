// Liga os formulários do site à plataforma de gestão: cada ficha enviada fica
// registada em "Leads" (função segura public.submit_lead no Supabase), além de
// continuar a abrir o WhatsApp como antes. Se o registo falhar, o WhatsApp
// continua a funcionar normalmente.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../app/config.js';
import { visitorId, track } from './track.js';

const val = (id) => (document.getElementById(id)?.value || '').trim();

async function submitLead(payload) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_lead`, {
    method: 'POST',
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function note(form, text, kind, link) {
  let el = form.querySelector('.lead-note');
  if (!el) {
    el = document.createElement('p');
    el.className = 'lead-note';
    el.setAttribute('role', 'status');
    form.appendChild(el);
  }
  el.dataset.kind = kind;
  el.textContent = text;
  if (link) {
    const a = document.createElement('a');
    a.href = link.href;
    a.className = 'lead-note-link';
    a.textContent = link.text;
    el.append(' ', a);
  }
}

// Ligação para criar a conta de aluno com os dados da ficha já preenchidos.
function signupHref(name, email, phone) {
  const q = new URLSearchParams();
  if (name) q.set('nome', name);
  if (email) q.set('email', email);
  if (phone) q.set('telefone', phone);
  return `login.html#criar?${q.toString()}`;
}

// Campo escondido para travar robôs (as pessoas não o veem nem o preenchem).
function addHoneypot(form) {
  const wrap = document.createElement('div');
  wrap.className = 'hp-field';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = '<label>Deixe vazio<input type="text" name="empresa_site" tabindex="-1" autocomplete="off"></label>';
  form.appendChild(wrap);
  return () => wrap.querySelector('input').value;
}

function wire(form, build, after) {
  if (!form) return;
  const hp = addHoneypot(form);
  let last = 0;
  form.addEventListener('submit', async () => {
    if (!form.checkValidity()) return;
    const now = Date.now();
    if (now - last < 4000) return; // evita duplicados por duplo clique
    last = now;
    const payload = { ...build(), p_hp: hp(), p_visitor: visitorId() };
    payload.p_message = (payload.p_message || '').slice(0, 500) || null;
    track('form_submit');
    try {
      await submitLead(payload);
      if (after) after(payload);
      else note(form, 'Pedido registado na Academia. Conclui o envio no WhatsApp.', 'ok');
    } catch {
      note(form, 'Não foi possível registar online agora, mas o WhatsApp abre na mesma.', 'warn');
    }
  });
}

wire(document.getElementById('enrollForm'), () => {
  const extra = [
    val('modalidade') && `Modalidade: ${val('modalidade')}`,
    val('nivel') && `Nível: ${val('nivel')}`,
    val('horario') && `Horário: ${val('horario')}`,
    val('email') && `Email: ${val('email')}`,
    val('observacao') && `Obs.: ${val('observacao')}`,
  ].filter(Boolean);
  return {
    p_full_name: val('nome'),
    p_phone: val('telefone'),
    p_course: [val('curso'), val('modalidade')].filter(Boolean).join(' · ').slice(0, 120) || null,
    p_message: ['Inscrição pelo site', ...extra].join(' | '),
    p_email: val('email') || null,
    p_modality: val('modalidade') || null,
    p_form: 'inscricao',
  };
}, (p) => {
  note(document.getElementById('enrollForm'), 'Ficha registada na Academia. Conclui o envio no WhatsApp e cria já a tua conta para acederes às aulas online:', 'ok', {
    href: signupHref(p.p_full_name, p.p_email, p.p_phone),
    text: 'Criar conta de aluno →',
  });
});

wire(document.getElementById('serviceForm'), () => ({
  p_full_name: val('serviceNome'),
  p_phone: val('serviceTelefone'),
  p_course: null,
  p_message: ['Pedido de atendimento', val('serviceTipo') && `Assunto: ${val('serviceTipo')}`, val('serviceMensagem')].filter(Boolean).join(' | '),
  p_form: 'atendimento',
}));
