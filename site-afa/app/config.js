// Configuração PÚBLICA do frontend. A publishable key foi feita para ficar no browser;
// a proteção dos dados é feita pelas políticas RLS na base de dados.
// NUNCA colocar aqui a SUPABASE_SERVICE_ROLE_KEY nem palavras-passe.
export const SUPABASE_URL = 'https://mnskaezqmergkvzemkdg.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SwGLDTloUjN0NauHBWjM-Q_AAyEZu1L';
export const APP_NAME = 'ANILSON FLUENT ACADEMY';

// Ligação ao site: página de login pública e endereço do site (caminhos relativos à pasta app/).
export const LOGIN_URL = '../login.html';
export const SITE_URL = '../index.html';
// Área de ficheiros (Supabase Storage). Bucket privado já criado no projeto.
export const STORAGE_BUCKET = 'academy-files';
export const STORAGE_LIMIT_MB = 20;
// Espaço total do plano Supabase (plano gratuito: 1 GB). Só usado no painel de armazenamento.
export const STORAGE_QUOTA_MB = 1024;
