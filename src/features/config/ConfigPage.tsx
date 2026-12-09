import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth, useMembro } from '@/app/auth-context';
import type { Database } from '@/lib/database.types';
import { getSupabase } from '@/lib/supabase';

type MembroRow = Pick<Database['public']['Tables']['membros']['Row'], 'user_id' | 'nome' | 'papel'>;
type ConviteRow = Pick<
  Database['public']['Tables']['convites']['Row'],
  'id' | 'email' | 'nome' | 'criado_em'
>;

async function buscarMembrosEConvites(): Promise<
  { membros: MembroRow[]; convites: ConviteRow[] } | { erro: string }
> {
  const supabase = getSupabase();
  const [m, c] = await Promise.all([
    supabase.from('membros').select('user_id, nome, papel').order('criado_em'),
    // para o leitor, a RLS devolve lista vazia: só a dona vê convites
    supabase
      .from('convites')
      .select('id, email, nome, criado_em')
      .is('aceito_em', null)
      .order('criado_em'),
  ]);
  if (m.error) return { erro: m.error.message };
  if (c.error) return { erro: c.error.message };
  return { membros: m.data, convites: c.data };
}

export function ConfigPage() {
  const membro = useMembro();
  const { state, sair } = useAuth();
  const ehDona = membro.papel === 'dona';
  const [membros, setMembros] = useState<MembroRow[]>([]);
  const [convites, setConvites] = useState<ConviteRow[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  // versao muda → o efeito busca de novo (depois de convidar ou cancelar)
  const [versao, setVersao] = useState(0);
  const carregar = useCallback(async () => setVersao((v) => v + 1), []);

  useEffect(() => {
    let cancelado = false;
    void buscarMembrosEConvites().then((r) => {
      if (cancelado) return;
      if ('erro' in r) {
        setErro(r.erro);
        return;
      }
      setMembros(r.membros);
      setConvites(r.convites);
    });
    return () => {
      cancelado = true;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- versao é o gatilho de "recarregar"
  }, [versao]);

  async function cancelarConvite(id: string) {
    const { error } = await getSupabase().from('convites').delete().eq('id', id);
    if (error) setErro(error.message);
    else void carregar();
  }

  return (
    <div className="pilha-grande">
      <h2>Configurações</h2>

      <section className="card pilha">
        <h3>{membro.casaNome}</h3>
        <ul className="lista">
          {membros.map((m) => (
            <li key={m.user_id}>
              <span>{m.nome}</span>
              <span className="etiqueta">{m.papel === 'dona' ? 'edita' : 'só visualiza'}</span>
            </li>
          ))}
        </ul>
      </section>

      {ehDona && (
        <>
          <ConvidarForm casaId={membro.casaId} aoConvidar={carregar} aoErrar={setErro} />

          {convites.length > 0 && (
            <section className="card pilha">
              <h3>Convites pendentes</h3>
              <ul className="lista">
                {convites.map((c) => (
                  <li key={c.id}>
                    <span>
                      {c.nome}
                      <small className="muted"> {c.email}</small>
                    </span>
                    <button
                      className="botao botao--texto"
                      type="button"
                      onClick={() => void cancelarConvite(c.id)}
                    >
                      Cancelar
                    </button>
                  </li>
                ))}
              </ul>
              <LinkDoApp />
            </section>
          )}
        </>
      )}

      <section className="card pilha">
        <p className="muted">
          Você entrou como <b>{state.status === 'pronto' ? state.email : ''}</b>.
        </p>
        <button className="botao botao--secundario" type="button" onClick={() => void sair()}>
          Sair
        </button>
      </section>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

function ConvidarForm({
  casaId,
  aoConvidar,
  aoErrar,
}: {
  casaId: string;
  aoConvidar: () => Promise<void>;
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
    await aoConvidar();
  }

  return (
    <form className="card pilha" onSubmit={convidar}>
      <h3>Convidar</h3>
      <p className="muted">
        A pessoa convidada vê tudo, mas não edita nada. Ela entra com o e-mail informado aqui.
      </p>
      <label className="campo">
        <span>Nome</span>
        <input required maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} />
      </label>
      <label className="campo">
        <span>E-mail</span>
        <input
          type="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <button className="botao" type="submit" disabled={enviando}>
        {enviando ? 'Convidando…' : 'Convidar'}
      </button>
    </form>
  );
}

/** O convite não manda e-mail: a dona compartilha o link do app. */
function LinkDoApp() {
  const link = window.location.origin;
  const [copiado, setCopiado] = useState(false);
  const texto = `Te convidei para o Metadinha: ${link}. Entre com o seu e-mail.`;

  return (
    <div className="pilha">
      <p className="muted">Mande o link do app para a pessoa convidada:</p>
      <div className="linha">
        <button
          className="botao botao--secundario"
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(texto).then(() => setCopiado(true));
          }}
        >
          {copiado ? 'Copiado!' : 'Copiar mensagem'}
        </button>
        <a
          className="botao botao--secundario"
          href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noreferrer"
        >
          Enviar no WhatsApp
        </a>
      </div>
    </div>
  );
}
