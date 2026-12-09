import { useMemo } from 'react';
import { useAuth, type Membro } from '@/app/auth-context';
import { Conta } from './Conta';
import { Metadinha } from './Metadinha';
import { QuemContext, type Quem } from './quem';
import { Tela } from './Tela';
import { useEstado } from './useEstado';
import { usePessoas } from './usePessoas';

/** O app com os dados da casa de quem entrou. */
export function MetadinhaNaConta({ membro, email }: { membro: Membro; email: string }) {
  const { sair } = useAuth();
  const nuvem = useEstado(membro.casaId);
  const { pessoas, recarregar } = usePessoas();

  // nome de quem só visualiza: o membro leitor; se ainda não entrou, o do convite
  const quem = useMemo<Quem>(
    () => ({
      nomeLeitor:
        pessoas.membros.find((m) => m.papel === 'leitor')?.nome ??
        pessoas.convites[0]?.nome ??
        'Parceiro',
      nomeDona: pessoas.membros.find((m) => m.papel === 'dona')?.nome ?? '',
      podeEditar: membro.papel === 'dona',
    }),
    [pessoas, membro.papel],
  );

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
    <QuemContext value={quem}>
      <Metadinha estado={nuvem.estado} setEstado={nuvem.setEstado} alterarMes={nuvem.alterarMes} />

      <Conta
        membro={membro}
        email={email}
        pessoas={pessoas}
        salvando={nuvem.salvando}
        aoMudar={recarregar}
        aoSair={() => void sair()}
      />

      {nuvem.erro && (
        <div className="aviso" role="alert">
          <span>{nuvem.erro}</span>
          <button className="x" type="button" onClick={nuvem.limparErro}>
            Ok
          </button>
        </div>
      )}
    </QuemContext>
  );
}
