import { useState, type FormEvent } from 'react';
import type { Membro } from '@/app/auth-context';
import { getSupabase } from '@/lib/supabase';
import { mensagemDe } from './nuvem';
import type { Pessoas } from './usePessoas';

interface Props {
  membro: Membro;
  email: string;
  pessoas: Pessoas;
  salvando: boolean;
  /** busca membros e convites de novo (depois de convidar ou cancelar) */
  aoMudar: () => void;
  aoSair: () => void;
}

/** Última seção: a casa, quem participa, o convite e o botão Sair. */
export function Conta({ membro, email, pessoas, salvando, aoMudar, aoSair }: Props) {
  const ehDona = membro.papel === 'dona';
  const [erro, setErro] = useState<string | null>(null);

  async function cancelar(id: string) {
    setErro(null);
    const { error } = await getSupabase().from('convites').delete().eq('id', id);
    if (error) setErro(mensagemDe(error));
    else aoMudar();
  }

  return (
    <section className="band conta">
      <div className="wrap">
        <h2>Conta</h2>
        <p className="sub">
          {membro.casaNome}:{' '}
          {pessoas.membros
            .map((m) => `${m.nome} (${m.papel === 'dona' ? 'edita' : 'só visualiza'})`)
            .join(' e ')}
          .
        </p>

        {ehDona && pessoas.convites.length > 0 && (
          <div>
            {pessoas.convites.map((c) => (
              <div className="drow" key={c.id}>
                <span>
                  <b>Convite para {c.nome}</b>
                  <small>{c.email} · ainda não entrou</small>
                </span>
                <span />
                <button className="x" type="button" onClick={() => void cancelar(c.id)}>
                  Cancelar
                </button>
              </div>
            ))}
            <LinkDoApp />
          </div>
        )}

        {ehDona && pessoas.membros.length < 2 && pessoas.convites.length === 0 && (
          <Convidar casaId={membro.casaId} aoConvidar={aoMudar} aoErrar={setErro} />
        )}

        <TrocarSenha />

        <p className="note">
          Você entrou como {membro.nome} ({email}). {salvando ? 'Salvando…' : 'Tudo salvo.'}{' '}
          <button className="lnk" type="button" onClick={aoSair}>
            Sair
          </button>
        </p>

        {erro && (
          <p className="status err" role="alert">
            {erro}
          </p>
        )}
      </div>
    </section>
  );
}

/** Mínimo exigido aqui e também no Supabase (Authentication → Sign In / Providers → Email). */
const SENHA_MINIMA = 12;

/** Criar ou trocar a senha de quem está logado. */
function TrocarSenha() {
  const [aberto, setAberto] = useState(false);
  const [senha, setSenha] = useState('');
  const [repetir, setRepetir] = useState('');
  const [msg, setMsg] = useState<{ texto: string; err: boolean } | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (senha.length < SENHA_MINIMA) {
      setMsg({ texto: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`, err: true });
      return;
    }
    if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) {
      setMsg({ texto: 'Use letras e números na senha.', err: true });
      return;
    }
    if (senha !== repetir) {
      setMsg({ texto: 'As duas senhas não são iguais.', err: true });
      return;
    }
    setSalvando(true);
    const { error } = await getSupabase().auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      setMsg({ texto: mensagemDe(error), err: true });
      return;
    }
    setSenha('');
    setRepetir('');
    setAberto(false);
    setMsg({ texto: 'Senha salva. Use ela da próxima vez que entrar.', err: false });
  }

  return (
    <div style={{ marginTop: 16 }}>
      {!aberto ? (
        <button className="btn ghost" type="button" onClick={() => setAberto(true)}>
          Trocar senha
        </button>
      ) : (
        <form onSubmit={salvar}>
          <p className="note">
            Pelo menos {SENHA_MINIMA} caracteres, com letras e números. Uma frase curta é fácil de
            lembrar e difícil de adivinhar.
          </p>
          <div className="add2">
            <input
              className="txt"
              type="password"
              autoComplete="new-password"
              required
              placeholder="Nova senha"
              aria-label="Nova senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
            />
            <input
              className="txt"
              type="password"
              autoComplete="new-password"
              required
              placeholder="Repita a senha"
              aria-label="Repita a nova senha"
              value={repetir}
              onChange={(e) => setRepetir(e.target.value)}
            />
            <button className="btn" type="submit" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar senha'}
            </button>
          </div>
        </form>
      )}
      {msg && (
        <p className={`status${msg.err ? ' err' : ''}`} role={msg.err ? 'alert' : 'status'}>
          {msg.texto}
        </p>
      )}
    </div>
  );
}

function Convidar({
  casaId,
  aoConvidar,
  aoErrar,
}: {
  casaId: string;
  aoConvidar: () => void;
  aoErrar: (msg: string | null) => void;
}) {
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function convidar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    aoErrar(null);
    const { error } = await getSupabase()
      .from('convites')
      .insert({ casa_id: casaId, email: email.trim().toLowerCase(), nome: nome.trim() });
    setEnviando(false);
    if (error) {
      aoErrar(
        error.message.includes('convites_um_pendente_por_email')
          ? 'Já existe um convite pendente para esse e-mail.'
          : error.message,
      );
      return;
    }
    setEmail('');
    setNome('');
    aoConvidar();
  }

  return (
    <form onSubmit={convidar}>
      <p className="note">
        Convide quem divide as contas com você. A pessoa vê tudo, mas não edita nada. Antes, crie a
        conta dela no Supabase (Authentication → Users → Add user) com este mesmo e-mail e uma
        senha. O nome aparece nos textos do app.
      </p>
      <div className="add2">
        <input
          className="txt"
          required
          maxLength={40}
          placeholder="Nome"
          aria-label="Nome de quem você convida"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        <input
          className="txt"
          type="email"
          inputMode="email"
          required
          placeholder="E-mail"
          aria-label="E-mail de quem você convida"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn" type="submit" disabled={enviando}>
          {enviando ? 'Convidando…' : 'Convidar'}
        </button>
      </div>
    </form>
  );
}

/** O convite não manda e-mail: a dona compartilha o link do app. */
function LinkDoApp() {
  const link = window.location.origin;
  const [copiado, setCopiado] = useState(false);
  const texto = `Te convidei para o Metadinha: ${link}. Entre com o seu e-mail e a senha que eu te passei, e depois troque a senha em Conta.`;

  return (
    <div className="row" style={{ marginTop: 12 }}>
      <button
        className="btn ghost"
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(texto).then(() => setCopiado(true));
        }}
      >
        {copiado ? 'Copiado!' : 'Copiar mensagem com o link'}
      </button>
      <a
        className="btn ghost"
        href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noreferrer"
      >
        Enviar no WhatsApp
      </a>
    </div>
  );
}
