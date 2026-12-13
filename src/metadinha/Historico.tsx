import { brl, capitalizar, resumoDoMes, ymLabel, type Estado } from './dados';
import { useQuem } from './quem';

interface Props {
  estado: Estado;
  ymAtual: string;
  aoAbrir: (ym: string) => void;
}

export function Historico({ estado, ymAtual, aoAbrir }: Props) {
  const { nomeLeitor } = useQuem();
  const meses = Object.keys(estado.meses)
    .filter((k) => estado.meses[k]?.saved)
    .toSorted()
    .toReversed();

  return (
    <section className="band hist">
      <div className="wrap">
        <h2>Histórico</h2>
        <div className="hlist">
          {meses.length ? (
            meses.map((k) => {
              const m = resumoDoMes(estado.meses[k]!, estado);
              return (
                <div className={`hcard${k === ymAtual ? ' on' : ''}`} key={k}>
                  <button className="lnk" type="button" onClick={() => aoAbrir(k)}>
                    {capitalizar(ymLabel(k))}
                  </button>
                  <div className="hgrid">
                    <div>
                      <span className="lbl">Fatura Itaú</span>
                      <b>{m.has ? brl(m.card) : '—'}</b>
                    </div>
                    <div>
                      <span className="lbl">Fatura Nubank</span>
                      <b>{m.nub ? brl(m.nub) : '—'}</b>
                    </div>
                    <div>
                      <span className="lbl">Contas fixas</span>
                      <b>{brl(m.ct.tot - m.nub)}</b>
                    </div>
                    <div>
                      <span className="lbl">Total</span>
                      <b>{brl(m.card + m.ct.tot)}</b>
                    </div>
                    <div>
                      <span className="lbl">Parte do {nomeLeitor}</span>
                      <b style={{ color: 'var(--pink)' }}>{brl(m.fh + m.ct.half)}</b>
                    </div>
                    <div>
                      <span className="lbl">Ele deu</span>
                      <b style={{ color: 'var(--sky)' }}>{m.recebido ? brl(m.recebido) : '—'}</b>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty">
              Os meses aparecem aqui conforme você registra contas ou faturas.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
