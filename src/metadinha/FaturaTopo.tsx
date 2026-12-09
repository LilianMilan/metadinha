import { useRef, useState, type RefObject } from 'react';
import { CATEGORIAS } from '@/domain/fatura';
import { brl, contasTot, ymLabel, type Conta, type Tx, type TxAnalisada } from './dados';
import type { Status } from './Metadinha';
import { useQuem } from './quem';

export interface FonteFatura {
  tx: Tx[];
  total: number | null;
  venc: string;
  demo: boolean;
}

interface Props {
  mesNome: string;
  mnameRef: RefObject<HTMLDivElement | null>;
  heroRef: RefObject<HTMLDivElement | null>;
  status: Status;
  fonte: FonteFatura | null;
  tx: TxAnalisada[];
  contas: Conta[];
  ymAtual: string;
  aoAnterior: () => void;
  aoProximo: () => void;
  aoArquivo: (f: File | undefined) => void;
  aoDemo: () => void;
  aoTirarFatura: () => void;
}

export function FaturaTopo(p: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const [textoCopiar, setTextoCopiar] = useState('Copiar totais');
  const { podeEditar } = useQuem();

  return (
    <section className="band">
      <div className="wrap">
        <div className="marca">Metadinha</div>
        <h1>Fatura por categoria</h1>
        <p className="sub">
          {podeEditar
            ? 'Solte o PDF da fatura do cartão Itaú (Magalu) e veja quanto foi para mercado, delivery, transporte e o resto. O PDF é lido aqui no seu navegador; só os lançamentos vão para a sua conta.'
            : 'Quanto foi para mercado, delivery, transporte e o resto, e a parte de cada um.'}
        </p>
        <div className="mbar">
          <button className="x" type="button" aria-label="Mês anterior" onClick={p.aoAnterior}>
            ‹
          </button>
          <div className="mname" ref={p.mnameRef}>
            {p.mesNome}
          </div>
          <button className="x" type="button" aria-label="Próximo mês" onClick={p.aoProximo}>
            ›
          </button>
        </div>
        {!podeEditar && !p.fonte && (
          <p className="status">Nenhuma fatura em {ymLabel(p.ymAtual)} ainda.</p>
        )}
        {podeEditar && (
          <>
            <label
              className={`drop${arrastando ? ' over' : ''}`}
              onDragEnter={(e) => {
                e.preventDefault();
                setArrastando(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setArrastando(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setArrastando(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setArrastando(false);
                p.aoArquivo(e.dataTransfer.files[0]);
              }}
            >
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hide"
                onChange={(e) => {
                  p.aoArquivo(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <span
                className="btn"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    inputRef.current?.click();
                  }
                }}
              >
                Escolher PDF da fatura
              </span>
              <span className={`status${p.status.err ? ' err' : ''}`}>{p.status.msg}</span>
            </label>
            <button
              className="btn ghost"
              type="button"
              style={{ marginTop: 12 }}
              onClick={p.aoDemo}
            >
              Ver com dados de exemplo
            </button>
          </>
        )}

        {p.fonte && (
          <Hero
            fonte={p.fonte}
            tx={p.tx}
            contas={p.contas}
            ymAtual={p.ymAtual}
            heroRef={p.heroRef}
            textoCopiar={textoCopiar}
            setTextoCopiar={setTextoCopiar}
            aoTirarFatura={p.aoTirarFatura}
          />
        )}
      </div>
    </section>
  );
}

const fmt = (v: number) => v.toFixed(2).replace('.', ',');

function Hero({
  fonte,
  tx,
  contas,
  ymAtual,
  heroRef,
  textoCopiar,
  setTextoCopiar,
  aoTirarFatura,
}: {
  fonte: FonteFatura;
  tx: TxAnalisada[];
  contas: Conta[];
  ymAtual: string;
  heroRef: RefObject<HTMLDivElement | null>;
  textoCopiar: string;
  setTextoCopiar: (s: string) => void;
  aoTirarFatura: () => void;
}) {
  const { nomeLeitor, nomeDona, podeEditar } = useQuem();
  const sums = Object.fromEntries(CATEGORIAS.map((c) => [c.id, 0])) as Record<string, number>;
  for (const t of tx) sums[t.cat] = (sums[t.cat] ?? 0) + t.value;
  const soma = tx.reduce((a, t) => a + t.value, 0);
  const half = tx.reduce((a, t) => a + t.value * t.split, 0);
  const ct = contasTot(contas);
  const { total, venc, demo } = fonte;

  const ordem = CATEGORIAS.filter((c) => Math.abs(sums[c.id]!) > 0.004).toSorted(
    (a, b) => sums[b.id]! - sums[a.id]!,
  );
  const max = Math.max(...ordem.map((c) => sums[c.id]!), 1);

  let check: { cls: string; txt: string };
  if (total === null) {
    check = { cls: 'check bad', txt: 'Não achei o total da fatura pra conferir a soma.' };
  } else if (Math.abs(total - soma) < 0.01) {
    check = {
      cls: 'check ok',
      txt: `Confere com o total de lançamentos da fatura (${brl(total)})`,
    };
  } else {
    check = {
      cls: 'check bad',
      txt: `A soma não bate com a fatura (${brl(total)}). Diferença de ${brl(total - soma)}: alguma compra pode não ter sido lida.`,
    };
  }

  async function copiar() {
    const porCat: Record<string, number> = {};
    for (const t of tx) porCat[t.cat] = (porCat[t.cat] ?? 0) + t.value;
    const txt = CATEGORIAS.filter((c) => porCat[c.id])
      .map((c) => `${c.nome}\t${fmt(porCat[c.id]!)}`)
      .join('\n');
    const txt2 =
      (contas.length
        ? `\n${contas.map((c) => `${c.nome}\t${fmt(Number(c.valor) || 0)}`).join('\n')}`
        : '') + `\nParte do ${nomeLeitor} (cartão + contas)\t${fmt(half + ct.half)}`;
    try {
      await navigator.clipboard.writeText(txt + txt2);
      setTextoCopiar('Copiado!');
    } catch {
      setTextoCopiar('Não deu pra copiar');
    }
    setTimeout(() => setTextoCopiar('Copiar totais'), 2000);
  }

  return (
    <div className="hero" ref={heroRef}>
      <div>
        <div className="lbl">
          {(demo ? 'Exemplo' : `Fatura de ${ymLabel(ymAtual)}`) + (venc ? ` · vence ${venc}` : '')}
        </div>
        <div className="big">{brl(soma)}</div>
        <div className="lbl">em lançamentos nesta fatura</div>
        <div className={check.cls}>{check.txt}</div>
        <div className="split">
          <div>
            <div className="lbl">Parte do {nomeLeitor}</div>
            <div className="mid" id="felipe">
              {brl(half + ct.half)}
            </div>
            <div className="det">
              {ct.tot ? `cartão ${brl(half)} + contas ${brl(ct.half)}` : 'só do cartão'}
            </div>
          </div>
          <div>
            <div className="lbl">{podeEditar ? 'Sua parte' : `Parte de ${nomeDona}`}</div>
            <div className="mid">{brl(soma + ct.tot - half - ct.half)}</div>
            <div className="det">cartão + contas fixas</div>
          </div>
        </div>
        {demo && <div className="note">Dados fictícios de exemplo.</div>}
        <div className="row">
          <button className="btn ghost" type="button" onClick={() => void copiar()}>
            {textoCopiar}
          </button>
          {podeEditar && (
            <button className="btn ghost" type="button" onClick={aoTirarFatura}>
              Tirar fatura deste mês
            </button>
          )}
        </div>
      </div>
      <div className="bars">
        {ordem.map((c) => (
          <div className="bar" key={c.id}>
            <b>{c.nome}</b>
            <span className="v">
              {brl(sums[c.id]!)}
              <small>{Math.round((sums[c.id]! / soma) * 100)}%</small>
            </span>
            <div className="track">
              <div
                className="fill"
                style={{
                  width: `${Math.max(0, (sums[c.id]! / max) * 100).toFixed(1)}%`,
                  background: c.cor,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
