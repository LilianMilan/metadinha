import { useAuth, type Membro } from '@/app/auth-context';
import { Metadinha } from './Metadinha';
import { Tela } from './Tela';
import { useEstado } from './useEstado';

/** O app com os dados da casa de quem entrou. */
export function MetadinhaNaConta({ membro, email }: { membro: Membro; email: string }) {
  const { sair } = useAuth();
  const nuvem = useEstado(membro.casaId);

  if (!nuvem.estado) {
    return nuvem.erro ? (
      <Tela titulo="Algo deu errado">
        <p className="status err" role="alert">
          {nuvem.erro}
        </p>
        <button className="btn" type="button" onClick={nuvem.tentarDeNovo}>
          Tentar de novo
        </button>
      </Tela>
    ) : (
      <Tela titulo="Carregando…" />
    );
  }

  return (
    <>
      <Metadinha estado={nuvem.estado} setEstado={nuvem.setEstado} alterarMes={nuvem.alterarMes} />

      <section className="band conta">
        <div className="wrap">
          <p className="note">
            {membro.casaNome} · você entrou como {membro.nome} ({email}).{' '}
            {nuvem.salvando ? 'Salvando…' : 'Tudo salvo.'}{' '}
            <button className="lnk" type="button" onClick={() => void sair()}>
              Sair
            </button>
          </p>
        </div>
      </section>

      {nuvem.erro && (
        <div className="aviso" role="alert">
          <span>{nuvem.erro}</span>
          <button className="x" type="button" onClick={nuvem.limparErro}>
            Ok
          </button>
        </div>
      )}
    </>
  );
}
