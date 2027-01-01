// Configuração PÚBLICA do frontend. A chave publishable foi feita para ficar no browser;
// a proteção dos dados é feita pelas políticas RLS e pelas funções da base de dados.
// NUNCA colocar aqui a SERVICE ROLE KEY nem palavras-passe.
export const SUPABASE_URL = 'https://mnskaezqmergkvzemkdg.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SwGLDTloUjN0NauHBWjM-Q_AAyEZu1L';

// Capas dos produtos (bucket público) e função que entrega os downloads.
export const COVERS_BASE = `${SUPABASE_URL}/storage/v1/object/public/shop-covers/`;
export const DOWNLOAD_FUNCTION = `${SUPABASE_URL}/functions/v1/shop-download`;

// Valores usados enquanto as definições da loja ainda não carregaram.
export const DEFAULT_STORE_NAME = 'Saber Digital';
