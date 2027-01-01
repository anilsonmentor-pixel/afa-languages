// Validação e conversão de formulários baseados numa lista de campos.
// Campo: { name, label, type: text|textarea|number|select|checkbox|date|datetime|url|email|tel,
//          required, min, max, maxLength, options, default }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(v) {
  return EMAIL_RE.test(String(v ?? '').trim());
}

export function isValidUrl(v) {
  try {
    const u = new URL(String(v));
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateFields(fields, values) {
  const errors = {};
  for (const f of fields) {
    const raw = values[f.name];
    const empty = raw === undefined || raw === null || String(raw).trim() === '';
    if (f.type === 'checkbox') continue;
    if (empty) {
      if (f.required) errors[f.name] = `${f.label}: campo obrigatório.`;
      continue;
    }
    if (f.type === 'number') {
      const n = Number(raw);
      if (!Number.isFinite(n)) errors[f.name] = `${f.label}: indique um número válido.`;
      else if (f.min !== undefined && n < f.min) errors[f.name] = `${f.label}: mínimo ${f.min}.`;
      else if (f.max !== undefined && n > f.max) errors[f.name] = `${f.label}: máximo ${f.max}.`;
      else if (f.exclusiveMin !== undefined && n <= f.exclusiveMin) errors[f.name] = `${f.label}: tem de ser superior a ${f.exclusiveMin}.`;
    } else if (f.type === 'url' && !isValidUrl(raw)) {
      errors[f.name] = `${f.label}: indique um endereço válido (https://...).`;
    } else if (f.type === 'email' && !isValidEmail(raw)) {
      errors[f.name] = `${f.label}: email inválido.`;
    } else if ((f.type === 'datetime' || f.type === 'date') && Number.isNaN(new Date(raw).getTime())) {
      errors[f.name] = `${f.label}: data inválida.`;
    } else if (f.maxLength && String(raw).length > f.maxLength) {
      errors[f.name] = `${f.label}: máximo ${f.maxLength} caracteres.`;
    }
  }
  return errors;
}

// Converte valores do formulário (strings) nos tipos da base de dados.
export function coerceValues(fields, values) {
  const out = {};
  for (const f of fields) {
    const raw = values[f.name];
    if (f.type === 'checkbox') {
      out[f.name] = Boolean(raw);
      continue;
    }
    const empty = raw === undefined || raw === null || String(raw).trim() === '';
    if (empty) {
      out[f.name] = null;
      continue;
    }
    if (f.type === 'number') out[f.name] = Number(raw);
    else if (f.type === 'datetime') out[f.name] = new Date(raw).toISOString();
    else out[f.name] = String(raw).trim();
  }
  return out;
}
