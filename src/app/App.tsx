import { isSupabaseConfigured } from '@/lib/supabase';

export function App() {
  return (
    <main className="app">
      <h1>Metadinha</h1>
      <p>Contas da casa, meio a meio.</p>
      <p className="muted">
        Supabase: {isSupabaseConfigured ? 'configurado' : 'faltam as variáveis no .env.local'}
      </p>
    </main>
  );
}
