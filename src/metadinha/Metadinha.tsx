import { useRef, useState } from 'react';
import { agruparLinhas, lerFatura } from '@/domain/fatura';
import { lerItensDoPdf } from '@/lib/pdf';
import { Caixinha } from './Caixinha';
import { Categorias } from './Categorias';
import { ContasFixas } from './ContasFixas';
import {
  analisar,
  capitalizar,
  hoje,
  mesDe,
  moverRecebido,
  ymAdd,
  ymHoje,
  ymLabel,
  type Estado,
  type FaturaSalva,
  type Tx,
} from './dados';
import { Deve } from './Deve';
import { FaturaTopo, type FonteFatura } from './FaturaTopo';
import { Historico } from './Historico';
import { Plano } from './Plano';
import { Regras } from './Regras';
import type { AlterarMes, MudarEstado } from './useEstado';

export interface Status {
  msg: string;
  err: boolean;
}

const DEMO: Tx[] = (
  [
    ['03/11', 'SUPERMERCADO BOM PRECO', 412.3, ''],
    ['05/11', 'IFD*PIZZARIA DO BAIRRO', 68.9, ''],
    ['06/11', 'DL*UberRides', 23.4, ''],
    ['07/11', 'NETFLIX.COM', 44.9, ''],
    ['08/11', 'FACEBK *ABC123', 35.0, ''],
    ['09/11', 'SHOPEE *LOJINHA', 89.99, ''],
    ['10/11', 'PARCELAMEN FATURA', 150.0, '02/10'],
    ['11/11', 'FARMACIA CENTRAL', 27.5, ''],
  ] as const
).map(([date, desc, value, parcela]) => ({ date, desc, value, parcela, hint: '' }));

function statusDoMes(ym: string, fatura: FaturaSalva | null): Status {
  return {
    msg: fatura
      ? `Fatura de ${ymLabel(ym)} carregada (${fatura.tx.length} lançamentos). Solte outro PDF pra trocar.`
      : `Nenhuma fatura em ${ymLabel(ym)} ainda. Escolha o PDF ou arraste pra cá.`,
    err: false,
  };
}

const rolar = (el: HTMLElement | null, block: ScrollLogicalPosition = 'start') => {
  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el?.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block });
};

interface Props {
  estado: Estado;
  setEstado: MudarEstado;
  alterarMes: AlterarMes;
}

export function Metadinha({ estado, setEstado, alterarMes }: Props) {
  const [cur, setCur] = useState(ymHoje);
  const [demo, setDemo] = useState(false);
  const [status, setStatus] = useState<Status>(() =>
    statusDoMes(cur, mesDe(estado.meses, cur).fatura),
  );
  const heroRef = useRef<HTMLDivElement>(null);
  const mnameRef = useRef<HTMLDivElement>(null);

  const mes = mesDe(estado.meses, cur);

  // a fatura mostrada: a de exemplo ou a salva no mês
  const fonte: FonteFatura | null = demo
    ? { tx: DEMO, total: DEMO.reduce((a, t) => a + t.value, 0), venc: '', demo: true }
    : mes.fatura
      ? { tx: mes.fatura.tx, total: mes.fatura.total, venc: mes.fatura.venc, demo: false }
      : null;
  const tx = fonte ? analisar(fonte.tx, estado.learned, estado.splitL) : [];

  // mês anterior (só se existir de verdade): as contas do começo deste mês são
  // pagas com o dinheiro do dia 30 de lá
  const mesAnt = estado.meses[ymAdd(cur, -1)];
  const anterior = {
    contas: mesAnt?.contas ?? [],
    tx: mesAnt?.fatura ? analisar(mesAnt.fatura.tx, estado.learned, estado.splitL) : [],
    venc: mesAnt?.fatura?.venc ?? '',
    recebidos: mesAnt?.recebidos ?? [],
  };

  function trocarMes(ym: string) {
    setCur(ym);
    setDemo(false);
    setStatus(statusDoMes(ym, mesDe(estado.meses, ym).fatura));
  }

  async function lerArquivo(f: File | undefined) {
    if (!f) return;
    if (!/pdf$/i.test(f.name) && f.type !== 'application/pdf') {
      setStatus({ msg: 'Esse arquivo não é PDF.', err: true });
      return;
    }
    setStatus({ msg: `Lendo ${f.name}…`, err: false });
    try {
      const r = lerFatura(agruparLinhas(await lerItensDoPdf(f)));
      if (!r.lancamentos.length) {
        setStatus({
          msg: 'Não encontrei compras nesse PDF. Ele é uma fatura do cartão Itaú?',
          err: true,
        });
        return;
      }
      const vm = /\d{2}\/(\d{2})\/(\d{4})/.exec(r.vencimento ?? '');
      const ym = vm ? `${vm[2]}-${vm[1]}` : cur;
      const fatura: FaturaSalva = {
        tx: r.lancamentos.map((l) => ({
          date: l.data ?? '',
          desc: l.descricao,
          value: l.valorCentavos / 100,
          parcela: l.parcela ?? '',
          hint: l.dicaBanco ?? '',
        })),
        total: r.totalCentavos === null ? null : r.totalCentavos / 100,
        venc: r.vencimento ?? '',
        arquivo: f.name.slice(0, 80),
      };
      alterarMes(ym, (m) => ({ ...m, fatura }));
      setCur(ym);
      setDemo(false);
      setStatus({
        msg: `${f.name}: ${fatura.tx.length} lançamentos, registrada em ${ymLabel(ym)}`,
        err: false,
      });
      requestAnimationFrame(() => rolar(heroRef.current));
    } catch (err) {
      const e = err as { name?: string; message?: string };
      setStatus({
        msg:
          e.name === 'PasswordException'
            ? 'Esse PDF tem senha. Abra no leitor de PDF, salve uma cópia sem senha e tente de novo.'
            : `Não consegui ler esse PDF (${e.message ?? String(err)}).`,
        err: true,
      });
    }
  }

  return (
    <>
      <FaturaTopo
        mesNome={capitalizar(ymLabel(cur))}
        mnameRef={mnameRef}
        heroRef={heroRef}
        status={status}
        fonte={fonte}
        tx={tx}
        contas={mes.contas}
        ymAtual={cur}
        aoAnterior={() => trocarMes(ymAdd(cur, -1))}
        aoProximo={() => trocarMes(ymAdd(cur, 1))}
        aoArquivo={(f) => void lerArquivo(f)}
        aoDemo={() => {
          setDemo(true);
          setStatus({ msg: 'Mostrando exemplo fictício', err: false });
        }}
        aoTirarFatura={() => {
          if (!mes.fatura || demo) return;
          alterarMes(cur, (m) => ({ ...m, fatura: null }));
          setStatus(statusDoMes(cur, null));
        }}
      />

      <ContasFixas
        contas={mes.contas}
        aoMudar={(fn) => alterarMes(cur, (m) => ({ ...m, contas: fn(m.contas) }))}
      />

      <Plano
        contas={mes.contas}
        tx={fonte && !fonte.demo ? tx : []}
        venc={fonte && !fonte.demo ? fonte.venc : ''}
        ym={cur}
        anterior={anterior}
        deve={estado.deve}
        recebidos={mes.recebidos}
        aoMudarDeve={(fn) => setEstado((e) => ({ ...e, deve: fn(e.deve) }))}
        aoMudarRecebidos={(fn) => alterarMes(cur, (m) => ({ ...m, recebidos: fn(m.recebidos) }))}
        aoAbaterMeDeve={(valor, ids) => {
          // numa mudança só: a parte usada sai das contas e os adiantamentos ficam quitados
          alterarMes(cur, (m) => ({
            ...m,
            recebidos: moverRecebido(m.recebidos, valor, 'me_deve'),
          }));
          setEstado((e) => ({
            ...e,
            deve: e.deve.map((x) =>
              ids.includes(x.id) ? { ...x, pago: true, pagoEm: hoje() } : x,
            ),
          }));
        }}
      />

      <Deve deve={estado.deve} aoMudar={(fn) => setEstado((e) => ({ ...e, deve: fn(e.deve) }))} />

      <Caixinha meses={estado.meses} ym={cur} alterarMes={alterarMes} />

      {fonte && (
        <Categorias
          tx={tx}
          aoDividir={(k, valor) =>
            setEstado((e) => ({ ...e, splitL: { ...e.splitL, [k]: valor } }))
          }
          aoCategoria={(k, cat) =>
            setEstado((e) => ({ ...e, learned: { ...e.learned, [k]: cat } }))
          }
        />
      )}

      <Historico
        estado={estado}
        ymAtual={cur}
        aoAbrir={(ym) => {
          trocarMes(ym);
          requestAnimationFrame(() => rolar(mnameRef.current, 'center'));
        }}
      />

      <Regras
        learned={estado.learned}
        temSplit={Object.keys(estado.splitL).length > 0}
        aoEsquecer={() => setEstado((e) => ({ ...e, learned: {}, splitL: {} }))}
      />
    </>
  );
}
