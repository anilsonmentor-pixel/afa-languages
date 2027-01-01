export function money(value, currency = 'AOA') {
  const n = Number(value) || 0;
  try {
    return new Intl.NumberFormat('pt-PT', { style: 'currency', currency }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

export function dateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
}

export function dateOnly(value) {
  if (!value) return '—';
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-PT');
}

// Valor para <input type="datetime-local"> a partir de um ISO (hora local).
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const LABELS = {
  user_type: { student: 'Aluno', teacher: 'Professor', admin: 'Administrador' },
  enrollment: { pending: 'Pendente', active: 'Ativa', completed: 'Concluída', cancelled: 'Cancelada' },
  payment: { pending: 'Pendente', confirmed: 'Confirmado', rejected: 'Rejeitado', refunded: 'Reembolsado' },
  attendance: { present: 'Presente', absent: 'Ausente', late: 'Atrasado', pending: 'Por registar' },
  lead: { new: 'Novo', contacted: 'Contactado', interested: 'Interessado', enrolled: 'Inscrito', lost: 'Perdido' },
};

export const label = (group, key) => LABELS[group]?.[key] ?? key ?? '—';

export function toOptions(group) {
  return Object.entries(LABELS[group]).map(([value, text]) => ({ value, label: text }));
}

// Tradução de erros da base de dados/API para mensagens compreensíveis.
export function friendlyError(error) {
  if (!error) return 'Ocorreu um erro inesperado.';
  const code = error.code || '';
  const msg = error.message || '';
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) {
    return 'Não tem permissão para realizar esta operação.';
  }
  if (code === '23505') return 'Já existe um registo com estes dados.';
  if (code === '23503') return 'Este registo está associado a outros dados ou refere um registo que não existe.';
  if (code === '23514') return 'Algum valor está fora dos limites permitidos.';
  if (code === '23502') return 'Falta preencher um campo obrigatório.';
  if (/Invalid login credentials/i.test(msg)) return 'Email ou palavra-passe incorretos.';
  if (/Email not confirmed/i.test(msg)) return 'Confirme o seu email antes de iniciar sessão.';
  if (/User already registered/i.test(msg)) return 'Já existe uma conta com este email.';
  if (/Password should be at least/i.test(msg)) return 'A palavra-passe é demasiado curta (mínimo 6 caracteres).';
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'Sem ligação ao servidor. Verifique a internet e tente novamente.';
  if (/rate limit|too many/i.test(msg)) return 'Demasiadas tentativas. Aguarde um pouco e tente novamente.';
  return 'Não foi possível concluir a operação. Tente novamente.';
}
