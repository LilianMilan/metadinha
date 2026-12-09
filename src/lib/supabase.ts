import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Cliente do Supabase usado pelo front.
 *
 * As duas variáveis vêm do `.env.local` (veja `.env.example`). Tudo que começa
 * com `VITE_` vai parar no JavaScript que o navegador baixa, por isso aqui só
 * entra a chave pública (anon/publishable). Quem protege os dados é a RLS do
 * banco, não o segredo desta chave. A service_role NUNCA deve aparecer no front.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!url || !anonKey) {
    throw new Error(
      'Supabase não configurado: preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local e reinicie o npm run dev.',
    );
  }
  client ??= createClient(url, anonKey);
  return client;
}
