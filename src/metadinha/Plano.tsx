import { useState, type FormEvent } from 'react';
import {
  abater,
  brl,
  centavos,
  diaDe,
  hoje,
  moverRecebido,
  novoId,
  parseValor,
  somaDe,
  ymAdd,
  ymLabel,
  type Conta,
  type Deve,
  type Recebimento,
  type TipoMovimento,
  type TxAnalisada,
} from './dados';
import { useQuem } from './quem';

interface Item {
  nome: string;
  dia: number | null;
  val: number;
}

interface Props extends DadosDoPlano {
  ym: string;
  /** o mês anterior: as contas do começo deste mês são pagas com o dia 30 de lá */
  anterior: DadosDoPlano;
  deve: Deve[];
  /** dinheiro recebido neste mês do plano */
  recebidos: Recebimento[];
  aoMudarDeve: (fn: (d: Deve[]) => Deve[]) => void;
  aoMudarRecebidos: (fn: (r: Recebimento[]) => Recebimento[]) => void;
  /** usa `valor` do que sobrou para quitar os adiantamentos `ids` do "me deve" */
  aoAbaterMeDeve: (valor: number, ids: string[]) => void;
}

const quando = (d: number | null) =>
  d === null ? 'sem dia de vencimento' : `vence dia ${d}${d < 15 ? ' do mês seguinte' : ''}`;

/** Vence entre os dias 15 e 29: entra no pagamento do dia 15. */
const in15 = (d: number | null) => d !== null && d >= 15 && d < 30;
/** Ordem no dia 30: 30 e 31 primeiro, depois os do mês seguinte; sem dia por último. */
const ordem30 = (d: number | null) => (d === null ? 99 : d >= 30 ? d - 30 : d + 2);

const ROTULO: Record<TipoMovimento, string> = {
  contas: 'para as contas',
  caixinha: 'para a caixinha',
  me_deve: 'devolveu adiantamento',
  retirada: 'retirada da caixinha',
};

/** '2026-12-13' (campo de data) → '13/12/2026' */
const isoParaBr = (iso: string) => iso.split('-').toReversed().join('/');
/** '13/12/2026' → '2026-12-13' */
const brParaIso = (br: string) => br.split('/').toReversed().join('-');

/** Os dados de um mês que o plano usa. */
export interface DadosDoPlano {
  contas: Conta[];
  /** lançamentos da fatura real do mês (vazio no exemplo) */
  tx: TxAnalisada[];
  venc: string;
  recebidos: Recebimento[];
}

/**
 * Monta o plano de um mês: a parte do leitor em cada conta, separada em dia 15
 * e dia 30, já abatendo o que ele deu (na ordem em que as contas vencem).
 */
function montarPlano({ contas, tx, venc, recebidos }: DadosDoPlano) {
  const items: Item[] = [];
  for (const c of contas) {
    const v = Number(c.valor) || 0;
    if (c.dividir && v > 0) items.push({ nome: c.nome, dia: diaDe(c), val: v / 2 });
  }
  const fh = tx.reduce((a, t) => a + t.value * t.split, 0);
  if (fh > 0.004) {
    const m = /^(\d{2})/.exec(venc);
    items.push({ nome: 'Fatura Itaú', dia: m ? Number(m[1]) : 17, val: fh });
  }
  // o que ele entregou para as contas (a parte usada para devolver adiantamentos não abate)
  const recebido = centavos(somaDe(recebidos, 'contas'));
  const T = items.reduce((a, i) => a + i.val, 0);
  const A0 = items.filter((i) => in15(i.dia)).toSorted((x, y) => x.dia! - y.dia!);
  const B0 = items.filter((i) => !in15(i.dia)).toSorted((x, y) => ordem30(x.dia) - ordem30(y.dia));
  const abatidos = abater([...A0, ...B0], recebido);
  return { items, recebido, T, A: abatidos.slice(0, A0.length), B: abatidos.slice(A0.length) };
}

/** Marca de cada conta: paga, parcial ou falta. */
function marcaDe(i: Item & { pago: number }) {
  if (i.pago >= i.val - 0.004) return { cls: 'ok', txt: '✔', det: 'pago' };
  if (i.pago > 0) return { cls: 'parc', txt: '◐', det: `faltam ${brl(i.val - i.pago)}` };
  return { cls: 'falta', txt: '○', det: 'falta' };
}

export function Plano(p: Props) {
  const { ym, deve, recebidos } = p;
  const { nomeLeitor, podeEditar } = useQuem();

  const { items, recebido, T, A, B } = montarPlano(p);

  // contas que vencem no começo DESTE mês, mas fazem parte do plano do mês
  // anterior (pagas com o dinheiro do dia 30 de lá)
  const anterior = montarPlano(p.anterior);
  const comeco = anterior.B.filter((i) => i.dia !== null && i.dia < 15);
  const ymAnt = ymAdd(ym, -1);

  let conteudo;
  if (!items.length) {
    conteudo = (
      <div className="empty">
        Coloque os valores das contas (e a fatura do mês) pra ver quanto o {nomeLeitor} paga em cada
        data.
      </div>
    );
  } else {
    const p15 = A.reduce((a, i) => a + i.val, 0);
    const p30 = T - p15;
    const dif = (p15 - p30) / 2;
    const saldo = centavos(recebido - T);

    const li = (i: Item & { pago: number }, k: number) => {
      const marca = recebido <= 0 ? null : marcaDe(i);
      return (
        <li key={k}>
          <span>
            {marca && (
              <i className={`mk ${marca.cls}`} aria-hidden="true">
                {marca.txt}
              </i>
            )}
            {i.nome}
            <small>
              {quando(i.dia)}
              {marca && ` · ${marca.det}`}
            </small>
          </span>
          <b>{brl(i.val)}</b>
        </li>
      );
    };

    function anotar() {
      const v = Math.round(dif * 100) / 100;
      const desc = `Adiantamento das contas de ${ymLabel(ym)}`;
      p.aoMudarDeve((d) =>
        d.some((x) => !x.pago && x.desc === desc)
          ? d.map((x) => (!x.pago && x.desc === desc ? { ...x, valor: v } : x))
          : [...d, { id: novoId(), desc, valor: v, data: hoje(), pago: false, pagoEm: '' }],
      );
      requestAnimationFrame(() =>
        document.getElementById('devTot')?.scrollIntoView({ block: 'center' }),
      );
    }

    // adiantamentos pendentes que cabem inteiros no que sobrou (os mais antigos primeiro)
    const quitaveis: Deve[] = [];
    if (saldo > 0.004) {
      let resta = saldo;
      for (const x of deve) {
        if (!x.pago && x.valor <= resta + 0.004) {
          quitaveis.push(x);
          resta = centavos(resta - x.valor);
        }
      }
    }
    const totalQuitavel = centavos(quitaveis.reduce((a, x) => a + x.valor, 0));

    conteudo = (
      <>
        <div className="ctot resumo">
          <div>
            <div className="lbl">Parte dele no mês</div>
            <div className="mid">{brl(T)}</div>
          </div>
          <div>
            <div className="lbl">Ele já deu</div>
            <div className="mid" style={{ color: 'var(--sky)' }}>
              {brl(recebido)}
            </div>
          </div>
          <div>
            <div className="lbl">{saldo >= 0 ? 'Sobrou' : 'Falta'}</div>
            <div className="mid" style={{ color: saldo >= 0 ? 'var(--sky)' : 'var(--pink)' }}>
              {brl(Math.abs(saldo))}
            </div>
          </div>
        </div>
        <div className="pcard">
          <div className="lbl">Dia 15</div>
          <div className="mid">{brl(p15)}</div>
          <ul>
            {A.length ? (
              A.map(li)
            ) : (
              <li>
                <span>Nada vence entre os dias 15 e 29</span>
              </li>
            )}
          </ul>
        </div>
        <div className="pcard">
          <div className="lbl">Dia 30</div>
          <div className="mid">{brl(p30)}</div>
          <ul>
            {B.length ? (
              B.map(li)
            ) : (
              <li>
                <span>Nada vence depois do dia 30</span>
              </li>
            )}
          </ul>
        </div>
        {podeEditar && saldo > 0.004 && (
          <div className="note">
            Ele deu {brl(saldo)} a mais que a parte dele neste mês.{' '}
            <button
              className="chip"
              type="button"
              onClick={() => p.aoMudarRecebidos((r) => moverRecebido(r, saldo, 'caixinha'))}
            >
              Guardar {brl(saldo)} na caixinha
            </button>{' '}
            {quitaveis.length > 0 && (
              <button
                className="chip"
                type="button"
                onClick={() =>
                  p.aoAbaterMeDeve(
                    totalQuitavel,
                    quitaveis.map((x) => x.id),
                  )
                }
              >
                Usar {brl(totalQuitavel)} para quitar “{nomeLeitor} me deve”
              </button>
            )}
          </div>
        )}
        {dif > 0.5 && (
          <>
            <p className="note">
              Pra equilibrar: se você cobrir {brl(dif)} no dia 15 e o {nomeLeitor} te devolver no
              dia 30, ele paga {brl(T / 2)} em cada data.
            </p>
            {podeEditar && (
              <p className="note">
                <button className="chip" type="button" onClick={anotar}>
                  Anotar {brl(dif)} em “{nomeLeitor} me deve”
                </button>
              </p>
            )}
          </>
        )}
        {items.some((i) => i.dia === null) && (
          <p className="note">
            Contas sem dia de vencimento entram no dia 30. Coloque o dia nelas pra o plano ficar
            certo.
          </p>
        )}
      </>
    );
  }

  return (
    <section className="band plano">
      <div className="wrap">
        <h2>Quando o {nomeLeitor} paga</h2>
        <p className="sub">
          O {nomeLeitor} paga a parte dele em duas vezes, nos dias 15 e 30. O dia 15 cobre as contas
          do mês que vencem entre os dias 15 e 29. O dia 30 cobre o que vence depois, como o Nubank,
          que vence no dia 5 do mês seguinte.
        </p>
        {comeco.length > 0 && (
          <div className="pcard comeco">
            <div className="lbl">
              Começo de {ymLabel(ym).split(' ')[0]} · pago com o dinheiro de 30/
              {ymAnt.slice(5)} (plano de {ymLabel(ymAnt)})
            </div>
            <ul>
              {comeco.map((i, k) => {
                const marca = marcaDe(i);
                return (
                  <li key={k}>
                    <span>
                      <i className={`mk ${marca.cls}`} aria-hidden="true">
                        {marca.txt}
                      </i>
                      {i.nome}
                      <small>
                        vence dia {i.dia} · {marca.det}
                      </small>
                    </span>
                    <b>{brl(i.val)}</b>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="pgrid">{conteudo}</div>

        <h3 className="sub-h">
          O que o {nomeLeitor} deu para {ymLabel(ym)}
        </h3>
        {podeEditar && (
          <p className="note" style={{ marginTop: 0 }}>
            Anote no mês das contas que o dinheiro paga, com a data em que ele deu. Ex.: o que ele
            deu em 30/11 para as contas de dezembro fica aqui em dezembro, com a data 30/11.
          </p>
        )}
        {recebidos.filter((r) => r.tipo !== 'retirada').length ? (
          recebidos
            .filter((r) => r.tipo !== 'retirada')
            .map((r) => (
              <div className="drow" key={r.id}>
                <span>
                  <b>{ROTULO[r.tipo]}</b>
                  <small>em {r.data}</small>
                </span>
                <b className="v">{brl(r.valor)}</b>
                <span />
                {podeEditar ? (
                  <button
                    className="x"
                    type="button"
                    onClick={() => p.aoMudarRecebidos((l) => l.filter((x) => x.id !== r.id))}
                  >
                    Remover
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))
        ) : (
          <div className="empty">Nada anotado neste mês ainda.</div>
        )}
        {podeEditar && <RecebiForm nomeLeitor={nomeLeitor} aoAnotar={p.aoMudarRecebidos} />}
      </div>
    </section>
  );
}

function RecebiForm({
  nomeLeitor,
  aoAnotar,
}: {
  nomeLeitor: string;
  aoAnotar: (fn: (r: Recebimento[]) => Recebimento[]) => void;
}) {
  const [valor, setValor] = useState('');
  const [data, setData] = useState(() => brParaIso(hoje()));
  const [tipo, setTipo] = useState<'contas' | 'caixinha'>('contas');
  const [erro, setErro] = useState(false);

  function anotar(e: FormEvent) {
    e.preventDefault();
    const v = parseValor(valor);
    if (!Number.isFinite(v) || v <= 0 || !data) {
      setErro(true);
      return;
    }
    setErro(false);
    aoAnotar((l) => [...l, { id: novoId(), data: isoParaBr(data), valor: v, tipo }]);
    setValor('');
  }

  return (
    <form className="add3" onSubmit={anotar}>
      <input
        className="txt num"
        inputMode="decimal"
        placeholder="R$ 0,00"
        aria-label={`Valor que o ${nomeLeitor} deu`}
        aria-invalid={erro}
        autoComplete="off"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
      />
      <input
        className="txt"
        type="date"
        aria-label="Data"
        required
        value={data}
        onChange={(e) => setData(e.target.value)}
      />
      <select
        className="txt"
        aria-label="Para onde vai"
        value={tipo}
        onChange={(e) => setTipo(e.target.value as 'contas' | 'caixinha')}
      >
        <option value="contas">para as contas</option>
        <option value="caixinha">para a caixinha</option>
      </select>
      <button className="btn" type="submit">
        Recebi do {nomeLeitor}
      </button>
    </form>
  );
}
