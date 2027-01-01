// Caixa de entrada global: um único canal em tempo real para as mensagens privadas.
// Atualiza o contador do menu e reemite eventos para a página de conversas.
import { supabase } from './supabase.js';
import { toast } from './ui.js';

let channel = null;
let me = null;

export async function refreshUnread() {
  if (!me || typeof document === 'undefined') return 0;
  const { count, error } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', me)
    .is('read_at', null);
  const n = error ? 0 : count || 0;
  document.querySelectorAll('[data-badge="unread"]').forEach((b) => {
    b.textContent = n > 99 ? '99+' : String(n);
    b.hidden = n === 0;
    b.setAttribute('aria-label', `${n} mensagens por ler`);
  });
  return n;
}

export function startInbox(userId) {
  if (channel && me === userId) return void refreshUnread();
  stopInbox();
  me = userId;
  channel = supabase
    .channel(`inbox-${userId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${userId}` }, (p) => {
      window.dispatchEvent(new CustomEvent('academy:message', { detail: p.new }));
      const onChat = location.hash.startsWith('#/mensagens');
      if (!onChat) toast('Recebeu uma nova mensagem.', 'info');
      refreshUnread();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `sender_id=eq.${userId}` }, (p) => {
      window.dispatchEvent(new CustomEvent('academy:message-read', { detail: p.new }));
    })
    .subscribe();
  refreshUnread();
}

export function stopInbox() {
  if (channel) supabase.removeChannel(channel);
  channel = null;
  me = null;
}
