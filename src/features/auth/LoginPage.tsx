import { useState, type FormEvent } from 'react';
import { getSupabase } from '@/lib/supabase';

type Etapa = { tipo: 'email' } | { tipo: 'codigo'; email: string };

/**
 * Login sem senha, em dois passos:
 *   1. a pessoa digita o e-mail e o Supabase manda um e-mail com link + código;
 *   2. ela digita o código aqui OU toca no link.
 *
 * Por que o código: no iPhone, o PWA instalado na Tela de Início não divide a
 * sessão com o Safari. O link do e-mail abre no Safari e loga lá, não no app.
 * Digitando o código, o login acontece dentro do próprio app.
 */
export function LoginPage() {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'email' });
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviarEmail(e: FormEvent) {
    e.preventDefault();
    const alvo = email.trim().toLowerCase();
    if (!alvo) return;
    setEnviando(true);
    setErro(null);
    const { error } = await getSupabase().auth.signInWithOtp({
      email: alvo,
      // para onde o link do e-mail volta
      options: { emailRedirectTo: window.location.origin },
    });
    setEnviando(false);
    if (error) {
      setErro(traduzirErro(error.message));
      return;
    }
    setCodigo('');
    setEtapa({ tipo: 'codigo', email: alvo });
  }

  async function confirmarCodigo(e: FormEvent) {
    e.preventDefault();
    if (etapa.tipo !== 'codigo') return;
    setEnviando(true);
    setErro(null);
    const { error } = await getSupabase().auth.verifyOtp({
      email: etapa.email,
      token: codigo.trim(),
      type: 'email',
    });
    setEnviando(false);
    // deu certo: o AuthProvider percebe a sessão nova e troca de tela sozinho
    if (error) setErro(traduzirErro(error.message));
  }

  return (
    <main className="pagina pagina--centro">
      <header className="marca">
        <h1>Metadinha</h1>
        <p className="muted">Contas da casa, meio a meio.</p>
      </header>

      {etapa.tipo === 'email' ? (
        <form className="card pilha" onSubmit={enviarEmail}>
          <label className="campo">
            <span>Seu e-mail</span>
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
            />
          </label>
          <button className="botao" type="submit" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Receber código por e-mail'}
          </button>
          <p className="muted">Sem senha: a gente manda um código e um link para o seu e-mail.</p>
        </form>
      ) : (
        <form className="card pilha" onSubmit={confirmarCodigo}>
          <p>
            Mandamos um e-mail para <b>{etapa.email}</b>. Digite o código ou toque no link do
            e-mail.
          </p>
          <label className="campo">
            <span>Código</span>
            <input
              className="codigo"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,10}"
              maxLength={10}
              required
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button className="botao" type="submit" disabled={enviando || codigo.length < 6}>
            {enviando ? 'Conferindo…' : 'Entrar'}
          </button>
          <button
            className="botao botao--texto"
            type="button"
            onClick={() => {
              setErro(null);
              setEtapa({ tipo: 'email' });
            }}
          >
            Usar outro e-mail ou pedir novo código
          </button>
        </form>
      )}

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </main>
  );
}

function traduzirErro(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('expired') || m.includes('invalid'))
    return 'Código inválido ou expirado. Confira o último e-mail ou peça um novo.';
  if (m.includes('rate limit') || m.includes('security purposes'))
    return 'Muitos pedidos seguidos. Espere um minuto e tente de novo.';
  if (m.includes('not authorized') || m.includes('not allowed'))
    return 'Este e-mail ainda não pode receber o código. Fale com quem te convidou.';
  return msg;
}
