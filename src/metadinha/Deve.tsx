import { useRef, useState, type FormEvent } from 'react';
import { brl, hoje, novoId, parseValor, type Deve as DeveItem } from './dados';
import { useQuem } from './quem';

interface Props {
  deve: DeveItem[];
  aoMudar: (fn: (d: DeveItem[]) => DeveItem[]) => void;
}

export function Deve({ deve, aoMudar }: Props) {
  const { nomeLeitor, nomeDona, podeEditar } = useQuem();
  const [desc, setDesc] = useState('');
  const [valor, setValor] = useState('');
  const valorRef = useRef<HTMLInputElement>(null);

  const pendentes = deve.filter((x) => !x.pago);
  const pagos = deve.filter((x) => x.pago);

  function anotar(e: FormEvent) {
    e.preventDefault();
    const v = parseValor(valor);
    if (!Number.isFinite(v) || v <= 0) {
      valorRef.current?.focus();
      return;
    }
    const d = desc.trim() || 'Adiantamento';
    aoMudar((lista) => [
      ...lista,
      { id: novoId(), desc: d.slice(0, 80), valor: v, data: hoje(), pago: false, pagoEm: '' },
    ]);
    setDesc('');
    setValor('');
  }

  const marcar = (id: string, pago: boolean) =>
    aoMudar((lista) =>
      lista.map((x) => (x.id === id ? { ...x, pago, pagoEm: pago ? hoje() : '' } : x)),
    );
  const remover = (id: string) => aoMudar((lista) => lista.filter((x) => x.id !== id));

  const linha = (x: DeveItem, devolvido: boolean) => (
    <div className="drow" key={x.id}>
      <span>
        <b>{x.desc}</b>
        <small>{devolvido ? `devolvido em ${x.pagoEm}` : `anotado em ${x.data}`}</small>
      </span>
      <b className="v">{brl(x.valor)}</b>
      {!podeEditar ? null : devolvido ? (
        <button className="x" type="button" onClick={() => marcar(x.id, false)}>
          Desfazer
        </button>
      ) : (
        <button className="x ok" type="button" onClick={() => marcar(x.id, true)}>
          Devolvido
        </button>
      )}
      {podeEditar && (
        <button className="x" type="button" onClick={() => remover(x.id)}>
          Remover
        </button>
      )}
    </div>
  );

  return (
    <section className="band deve">
      <div className="wrap">
        <h2>{podeEditar ? `${nomeLeitor} me deve` : `O que você deve a ${nomeDona}`}</h2>
        <p className="sub">
          {podeEditar
            ? 'O que você adiantou pela parte dele. Quando ele devolver, toque em “Devolvido”.'
            : `O que ${nomeDona} adiantou pela sua parte.`}
        </p>
        <div className="ctot" style={{ margin: '0 0 12px' }}>
          <div>
            <div className="lbl">{podeEditar ? 'Falta ele devolver' : 'Falta devolver'}</div>
            <div className="mid" id="devTot" style={{ color: 'var(--pink)' }}>
              {brl(pendentes.reduce((a, x) => a + x.valor, 0))}
            </div>
          </div>
        </div>
        <div>
          {pendentes.length ? (
            pendentes.map((x) => linha(x, false))
          ) : (
            <div className="empty">
              {podeEditar
                ? `Nada pendente. Quando você adiantar algum valor pro ${nomeLeitor}, anote aqui.`
                : 'Nada pendente.'}
            </div>
          )}
        </div>
        {podeEditar && (
          <form className="add2" onSubmit={anotar}>
            <input
              className="txt"
              placeholder="O que foi"
              aria-label="Descrição"
              autoComplete="off"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
            <input
              ref={valorRef}
              className="txt num"
              inputMode="decimal"
              placeholder="R$ 0,00"
              aria-label="Valor em reais"
              autoComplete="off"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
            <button className="btn" type="submit">
              Anotar
            </button>
          </form>
        )}
        {pagos.length > 0 && (
          <details style={{ marginTop: 16 }}>
            <summary className="lnk">Já devolvido</summary>
            <div>{pagos.toReversed().map((x) => linha(x, true))}</div>
          </details>
        )}
      </div>
    </section>
  );
}
