import { useState, type FormEvent } from 'react';
import { getSupabase } from '@/lib/supabase';
import { Tela } from '@/metadinha/Tela';

/**
 * Login com e-mail e senha.
 *
 * Só existem as contas criadas pela dona no painel do Supabase
 * (Authentication → Users → Add user): o cadastro público fica desligado,
 * então ninguém de fora consegue criar conta.
 */
export function LoginPage() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setEntrando(true);
    setErro(null);
    const { error } = await getSupabase().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    });
    setEntrando(false);
    // deu certo: o AuthProvider percebe a sessão nova e troca de tela sozinho
    if (error) setErro(traduzirErro(error.message));
  }

  return (
    <Tela titulo="Entrar">
      <form className="form-tela" onSubmit={entrar}>
        <p className="sub">Contas da casa, meio a meio.</p>
        <input
          className="txt"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-label="E-mail"
          placeholder="e-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="txt"
          type="password"
          autoComplete="current-password"
          required
          aria-label="Senha"
          placeholder="senha"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        <button className="btn" type="submit" disabled={entrando}>
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>

      {erro && (
        <p className="status err" role="alert">
          {erro}
        </p>
      )}
    </Tela>
  );
}

function traduzirErro(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
  if (m.includes('failed to fetch'))
    return 'Sem conexão com o servidor. Confira a internet (ou se algum bloqueador de anúncios está barrando o site).';
  return msg;
}
