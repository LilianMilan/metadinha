import { useState, type FormEvent } from 'react';
import { brl, hoje, novoId, parseValor, saldoCaixinha, type Mes, type Recebimento } from './dados';
import { useQuem } from './quem';
import type { AlterarMes } from './useEstado';

interface Props {
  meses: Record<string, Mes>;
  /** mês aberto na tela: é nele que entram os movimentos novos */
  ym: string;
  alterarMes: AlterarMes;
}

/** Ordena 'DD/MM/AAAA' do mais novo para o mais antigo. */
const chaveData = (br: string) => br.split('/').toReversed().join('');

/** Dinheiro guardado na caixinha do banco: o que entrou e o que foi retirado. */
export function Caixinha({ meses, ym, alterarMes }: Props) {
  const { nomeLeitor, podeEditar } = useQuem();
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const saldo = saldoCaixinha(meses);
  const movimentos: (Recebimento & { ym: string })[] = Object.entries(meses)
    .flatMap(([k, m]) =>
      m.recebidos
        .filter((r) => r.tipo === 'caixinha' || r.tipo === 'retirada')
        .map((r) => ({ ...r, ym: k })),
    )
    .toSorted((a, b) => chaveData(b.data).localeCompare(chaveData(a.data)));

  function anotar(tipo: 'caixinha' | 'retirada') {
    const v = parseValor(valor);
    if (!Number.isFinite(v) || v <= 0) {
      setErro('Digite um valor.');
      return;
    }
    if (tipo === 'retirada' && v > saldo + 0.004) {
      setErro(`A caixinha só tem ${brl(saldo)}.`);
      return;
    }
    setErro(null);
    alterarMes(ym, (m) => ({
      ...m,
      recebidos: [...m.recebidos, { id: novoId(), data: hoje(), valor: v, tipo }],
    }));
    setValor('');
  }

  return (
    <section className="band caixinha">
      <div className="wrap">
        <h2>Caixinha</h2>
        <p className="sub">
          O dinheiro que vocês guardam na caixinha do banco. Quando o {nomeLeitor} der dinheiro pra
          guardar, anote aqui (ou em “Recebi do {nomeLeitor}”, escolhendo “para a caixinha”).
        </p>
        <div className="ctot" style={{ margin: '0 0 12px' }}>
          <div>
            <div className="lbl">Guardado</div>
            <div className="mid" style={{ color: 'var(--sky)' }}>
              {brl(saldo)}
            </div>
          </div>
        </div>

        {movimentos.length ? (
          movimentos.map((r) => (
            <div className="drow" key={r.id}>
              <span>
                <b>{r.tipo === 'caixinha' ? 'Guardou' : 'Retirou'}</b>
                <small>em {r.data}</small>
              </span>
              <b
                className="v"
                style={{ color: r.tipo === 'caixinha' ? 'var(--sky)' : 'var(--pink)' }}
              >
                {r.tipo === 'caixinha' ? '+' : '−'} {brl(r.valor)}
              </b>
              <span />
              {podeEditar ? (
                <button
                  className="x"
                  type="button"
                  onClick={() =>
                    alterarMes(r.ym, (m) => ({
                      ...m,
                      recebidos: m.recebidos.filter((x) => x.id !== r.id),
                    }))
                  }
                >
                  Remover
                </button>
              ) : (
                <span />
              )}
            </div>
          ))
        ) : (
          <div className="empty">Nada guardado ainda.</div>
        )}

        {podeEditar && (
          <form
            className="add3"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              anotar('caixinha');
            }}
          >
            <input
              className="txt num"
              inputMode="decimal"
              placeholder="R$ 0,00"
              aria-label="Valor"
              autoComplete="off"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
            <button className="btn" type="submit">
              Guardar
            </button>
            <button className="btn ghost" type="button" onClick={() => anotar('retirada')}>
              Retirar
            </button>
          </form>
        )}
        {erro && (
          <p className="status err" role="alert">
            {erro}
          </p>
        )}
      </div>
    </section>
  );
}
