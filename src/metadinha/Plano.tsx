import {
  brl,
  diaDe,
  hoje,
  novoId,
  ymLabel,
  type Conta,
  type Deve,
  type TxAnalisada,
} from './dados';
import { useQuem } from './quem';

interface Item {
  nome: string;
  dia: number | null;
  val: number;
}

interface Props {
  contas: Conta[];
  /** lançamentos da fatura real do mês (vazio no exemplo) */
  tx: TxAnalisada[];
  venc: string;
  ym: string;
  deve: Deve[];
  aoMudarDeve: (fn: (d: Deve[]) => Deve[]) => void;
}

const quando = (d: number | null) =>
  d === null ? 'sem dia de vencimento' : `vence dia ${d}${d < 15 ? ' do mês seguinte' : ''}`;

/** Vence entre os dias 15 e 29: entra no pagamento do dia 15. */
const in15 = (d: number | null) => d !== null && d >= 15 && d < 30;
/** Ordem no dia 30: 30 e 31 primeiro, depois os do mês seguinte; sem dia por último. */
const ordem30 = (d: number | null) => (d === null ? 99 : d >= 30 ? d - 30 : d + 2);

export function Plano({ contas, tx, venc, ym, aoMudarDeve }: Props) {
  const { nomeLeitor, podeEditar } = useQuem();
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

  let conteudo;
  if (!items.length) {
    conteudo = (
      <div className="empty">
        Coloque os valores das contas (e a fatura do mês) pra ver quanto o {nomeLeitor} paga em cada
        data.
      </div>
    );
  } else {
    const T = items.reduce((a, i) => a + i.val, 0);
    const A = items.filter((i) => in15(i.dia)).toSorted((x, y) => x.dia! - y.dia!);
    const B = items.filter((i) => !in15(i.dia)).toSorted((x, y) => ordem30(x.dia) - ordem30(y.dia));
    const p15 = A.reduce((a, i) => a + i.val, 0);
    const p30 = T - p15;
    const dif = (p15 - p30) / 2;

    const li = (i: Item, k: number) => (
      <li key={k}>
        <span>
          {i.nome}
          <small>{quando(i.dia)}</small>
        </span>
        <b>{brl(i.val)}</b>
      </li>
    );

    function anotar() {
      const v = Math.round(dif * 100) / 100;
      const desc = `Adiantamento das contas de ${ymLabel(ym)}`;
      aoMudarDeve((d) =>
        d.some((x) => !x.pago && x.desc === desc)
          ? d.map((x) => (!x.pago && x.desc === desc ? { ...x, valor: v } : x))
          : [...d, { id: novoId(), desc, valor: v, data: hoje(), pago: false, pagoEm: '' }],
      );
      requestAnimationFrame(() =>
        document.getElementById('devTot')?.scrollIntoView({ block: 'center' }),
      );
    }

    conteudo = (
      <>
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
        <div className="pgrid">{conteudo}</div>
      </div>
    </section>
  );
}
