import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { EmBreve } from '@/components/EmBreve';
import { LoginPage } from '@/features/auth/LoginPage';
import { ConfigPage } from '@/features/config/ConfigPage';
import { CriarCasaPage } from '@/features/config/CriarCasaPage';
import { InicioPage } from '@/features/inicio/InicioPage';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from './auth-context';
import { AuthProvider } from './AuthProvider';
import { Layout, MaisPage } from './Layout';

export function App() {
  if (!isSupabaseConfigured) {
    return (
      <main className="pagina pagina--centro">
        <h1>Metadinha</h1>
        <p className="erro">
          Faltam as variáveis do Supabase no .env.local (veja o .env.example) — depois reinicie o
          npm run dev.
        </p>
      </main>
    );
  }

  return (
    <AuthProvider>
      <BrowserRouter>
        <Rotas />
      </BrowserRouter>
    </AuthProvider>
  );
}

/** Escolhe as rotas de acordo com o estado do login. */
function Rotas() {
  const { state, recarregar, sair } = useAuth();

  switch (state.status) {
    case 'carregando':
      return <p className="pagina pagina--centro muted">Carregando…</p>;

    case 'deslogado':
      return (
        <Routes>
          <Route path="*" element={<LoginPage />} />
        </Routes>
      );

    case 'sem-casa':
      return (
        <Routes>
          <Route path="*" element={<CriarCasaPage />} />
        </Routes>
      );

    case 'erro':
      return (
        <main className="pagina pagina--centro pilha">
          <p className="erro" role="alert">
            Não deu para carregar a sua casa: {state.mensagem}
          </p>
          <div className="linha">
            <button className="botao" type="button" onClick={recarregar}>
              Tentar de novo
            </button>
            <button className="botao botao--secundario" type="button" onClick={() => void sair()}>
              Sair
            </button>
          </div>
        </main>
      );

    case 'pronto':
      return (
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<InicioPage />} />
            <Route path="fatura" element={<EmBreve titulo="Fatura" etapa={3} />} />
            <Route path="contas" element={<EmBreve titulo="Contas fixas" etapa={3} />} />
            <Route path="pagamentos" element={<EmBreve titulo="Pagamentos" etapa={4} />} />
            <Route path="acertos" element={<EmBreve titulo="Acertos" etapa={4} />} />
            <Route path="historico" element={<EmBreve titulo="Histórico" etapa={4} />} />
            <Route path="config" element={<ConfigPage />} />
            <Route path="mais" element={<MaisPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      );
  }
}
