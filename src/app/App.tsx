import { CriarCasaPage } from '@/features/config/CriarCasaPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { isSupabaseConfigured } from '@/lib/supabase';
import { MetadinhaNaConta } from '@/metadinha/MetadinhaNaConta';
import { Tela } from '@/metadinha/Tela';
import { useAuth } from './auth-context';
import { AuthProvider } from './AuthProvider';

/** Escolhe a tela conforme o login: entrar → criar casa → o app. */
function Telas() {
  const { state, recarregar, sair } = useAuth();
  switch (state.status) {
    case 'carregando':
      return <Tela titulo="Carregando…" />;
    case 'deslogado':
      return <LoginPage />;
    case 'sem-casa':
      return <CriarCasaPage />;
    case 'erro':
      return (
        <Tela titulo="Algo deu errado">
          <p className="status err" role="alert">
            {state.mensagem}
          </p>
          <button className="btn" type="button" onClick={recarregar}>
            Tentar de novo
          </button>{' '}
          <button className="lnk" type="button" onClick={() => void sair()}>
            Sair
          </button>
        </Tela>
      );
    case 'pronto':
      return <MetadinhaNaConta membro={state.membro} email={state.email} />;
  }
}

export function App() {
  if (!isSupabaseConfigured) {
    return (
      <Tela titulo="Falta configurar">
        <p className="sub">
          Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local e reinicie o npm run
          dev.
        </p>
      </Tela>
    );
  }
  return (
    <AuthProvider>
      <Telas />
    </AuthProvider>
  );
}
