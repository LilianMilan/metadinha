import { useState, type FormEvent } from 'react';
import { useAuth } from '@/app/auth-context';
import { getSupabase } from '@/lib/supabase';

/**
 * Primeiro acesso de quem não tem casa nem convite.
 * criar_casa (função no banco) cria a casa e coloca a pessoa como dona.
 */
export function CriarCasaPage() {
  const { state, recarregar, sair } = useAuth();
  const [nomeCasa, setNomeCasa] = useState('Nossa casa');
  const [meuNome, setMeuNome] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const email = state.status === 'sem-casa' ? state.email : '';

  async function criar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    const { error } = await getSupabase().rpc('criar_casa', {
      p_nome_casa: nomeCasa.trim(),
      p_meu_nome: meuNome.trim(),
    });
    setEnviando(false);
    if (error) {
      setErro(error.message);
      return;
    }
    recarregar();
  }

  return (
    <main className="pagina pagina--centro">
      <header className="marca">
        <h1>Boas-vindas!</h1>
        <p className="muted">
          Você entrou como <b>{email}</b>.
        </p>
      </header>

      <form className="card pilha" onSubmit={criar}>
        <p>Crie a sua casa. Depois você convida a outra pessoa pelo e-mail, em Configurações.</p>
        <label className="campo">
          <span>Nome da casa</span>
          <input
            required
            maxLength={60}
            value={nomeCasa}
            onChange={(e) => setNomeCasa(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Seu nome</span>
          <input
            required
            maxLength={40}
            autoComplete="given-name"
            value={meuNome}
            onChange={(e) => setMeuNome(e.target.value)}
          />
        </label>
        <button className="botao" type="submit" disabled={enviando}>
          {enviando ? 'Criando…' : 'Criar casa'}
        </button>
      </form>

      <p className="muted">
        Recebeu um convite? Entre com o mesmo e-mail em que ele chegou.{' '}
        <button className="botao botao--texto" type="button" onClick={() => void sair()}>
          Sair
        </button>
      </p>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </main>
  );
}
