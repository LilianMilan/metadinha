import { useState, type FormEvent } from 'react';
import { useAuth } from '@/app/auth-context';
import { getSupabase } from '@/lib/supabase';
import { Tela } from '@/metadinha/Tela';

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
    <Tela titulo="Boas-vindas!">
      <form className="form-tela" onSubmit={criar}>
        <p className="sub">
          Você entrou como <b>{email}</b>. Crie a sua casa: depois você convida a outra pessoa pelo
          e-mail.
        </p>
        <input
          className="txt"
          required
          maxLength={60}
          aria-label="Nome da casa"
          placeholder="Nome da casa"
          value={nomeCasa}
          onChange={(e) => setNomeCasa(e.target.value)}
        />
        <input
          className="txt"
          required
          maxLength={40}
          autoComplete="given-name"
          aria-label="Seu nome"
          placeholder="Seu nome"
          value={meuNome}
          onChange={(e) => setMeuNome(e.target.value)}
        />
        <button className="btn" type="submit" disabled={enviando}>
          {enviando ? 'Criando…' : 'Criar casa'}
        </button>
      </form>

      <p className="note">
        Recebeu um convite? Entre com o mesmo e-mail em que ele chegou.{' '}
        <button className="lnk" type="button" onClick={() => void sair()}>
          Sair
        </button>
      </p>

      {erro && (
        <p className="status err" role="alert">
          {erro}
        </p>
      )}
    </Tela>
  );
}
