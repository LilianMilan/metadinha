import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/**
 * Cliente do Supabase usado pelo front.
 *
 * As duas variáveis vêm do `.env.local` (veja `.env.example`). Tudo que começa
 * com `VITE_` vai parar no JavaScript que o navegador baixa, por isso aqui só
 * entra a chave pública (anon/publishable). Quem protege os dados é a RLS do
 * banco, não o segredo desta chave. A service_role NUNCA deve aparecer no front.
 *
 * O tipo `Database` é gerado a partir do banco (`npm run db:types`): com ele,
 * `supabase.from('lancamentos')` já sabe quais colunas existem e seus tipos.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export type Db = SupabaseClient<Database>;

let client: Db | null = null;

export function getSupabase(): Db {
  if (!url || !anonKey) {
    throw new Error(
      'Supabase não configurado: preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local e reinicie o npm run dev.',
    );
  }
  client ??= createClient<Database>(url, anonKey);
  return client;
}
