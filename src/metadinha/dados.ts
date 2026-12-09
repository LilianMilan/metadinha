/**
 * Modelo de dados e regras da página original, em TypeScript.
 * Os dados ficam no Supabase (veja nuvem.ts). A leitura do localStorage fica
 * aqui só para enviar à conta o que estava salvo neste aparelho.
 */
import {
  CATEGORIAS,
  chaveDoLancamento,
  classificarFatura,
  normalizar,
  parteDoLeitor,
  type CategoriaId,
  type Divisao,
  type ParteDoLeitor,
} from '@/domain/fatura';

export const NOME_LEITOR = import.meta.env.VITE_NOME_LEITOR?.trim() || 'Parceiro';

// ---------- Tipos (iguais aos da página) ----------

export interface Conta {
  id: string;
  nome: string;
  valor: number;
  dividir: boolean;
  dia: number | null;
}

export interface Tx {
  date: string;
  desc: string;
  value: number;
  parcela: string;
  hint: string;
}

export interface FaturaSalva {
  tx: Tx[];
  total: number | null;
  venc: string;
  arquivo: string;
}

export interface Mes {
  saved: boolean;
  contas: Conta[];
  fatura: FaturaSalva | null;
}

export interface Deve {
  id: string;
  desc: string;
  valor: number;
  data: string;
  pago: boolean;
  pagoEm: string;
}

/** splitL: true = dividir, false = nenhum, 'felipe' = só o leitor */
export type SplitValor = boolean | 'felipe';

export interface Estado {
  meses: Record<string, Mes>;
  learned: Record<string, CategoriaId>;
  splitL: Record<string, SplitValor>;
  deve: Deve[];
}

// ---------- localStorage ----------

const LS = {
  learned: 'fatura-cat-regras-v1',
  split: 'fatura-divide-v1',
  deve: 'fatura-deve-v1',
  meses: 'fatura-meses-v1',
  contasAntigas: 'fatura-contas-v1',
} as const;

function lerJson(chave: string, padrao: unknown): unknown {
  try {
    return JSON.parse(localStorage.getItem(chave) ?? '') ?? padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* sem espaço ou modo privado: segue só em memória */
  }
}

const ehObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

export const diaOk = (v: unknown): number | null => {
  const n = Number.parseInt(String(v), 10);
  return n >= 1 && n <= 31 ? n : null;
};

const limparContas = (a: unknown): Conta[] =>
  Array.isArray(a)
    ? a.filter(ehObjeto).map((c) => ({
        id: String(c.id ?? ''),
        nome: String(c.nome ?? '').slice(0, 60),
        valor: Number(c.valor) || 0,
        dividir: Boolean(c.dividir),
        dia: diaOk(c.dia),
      }))
    : [];

function limparFatura(f: unknown): FaturaSalva | null {
  if (!ehObjeto(f) || !Array.isArray(f.tx)) return null;
  return {
    tx: f.tx.filter(ehObjeto).map((t) => ({
      date: String(t.date ?? ''),
      desc: String(t.desc ?? ''),
      value: Number(t.value) || 0,
      parcela: String(t.parcela ?? ''),
      hint: String(t.hint ?? ''),
    })),
    total: f.total === null || f.total === undefined ? null : Number(f.total),
    venc: String(f.venc ?? ''),
    arquivo: String(f.arquivo ?? ''),
  };
}

const limparDeve = (a: unknown): Deve[] =>
  Array.isArray(a)
    ? a.filter(ehObjeto).map((x) => ({
        id: String(x.id ?? ''),
        desc: String(x.desc ?? '').slice(0, 80),
        valor: Number(x.valor) || 0,
        data: String(x.data ?? ''),
        pago: Boolean(x.pago),
        pagoEm: String(x.pagoEm ?? ''),
      }))
    : [];

export function carregarEstado(): Estado {
  const learnedBruto = lerJson(LS.learned, {});
  const learned: Record<string, CategoriaId> = {};
  if (ehObjeto(learnedBruto)) {
    for (const [k, v] of Object.entries(learnedBruto)) {
      if (CATEGORIAS.some((c) => c.id === v)) learned[k] = v as CategoriaId;
    }
  }

  const splitBruto = lerJson(LS.split, {});
  const splitL: Record<string, SplitValor> = {};
  if (ehObjeto(splitBruto)) {
    for (const [k, v] of Object.entries(splitBruto)) {
      if (typeof v === 'boolean' || v === 'felipe') splitL[k] = v;
    }
  }

  const meses: Record<string, Mes> = {};
  const mesesBruto = lerJson(LS.meses, {});
  if (ehObjeto(mesesBruto)) {
    for (const [k, v] of Object.entries(mesesBruto)) {
      if (/^\d{4}-\d{2}$/.test(k) && ehObjeto(v)) {
        meses[k] = {
          saved: Boolean(v.saved),
          contas: limparContas(v.contas),
          fatura: limparFatura(v.fatura),
        };
      }
    }
  }
  // formato mais antigo: uma lista única de contas
  const antigas = localStorage.getItem(LS.contasAntigas);
  if (antigas !== null && !meses[ymHoje()]) {
    meses[ymHoje()] = {
      saved: true,
      contas: limparContas(lerJson(LS.contasAntigas, [])),
      fatura: null,
    };
  }

  return { meses, learned, splitL, deve: limparDeve(lerJson(LS.deve, [])) };
}

export function salvarEstado(e: Estado) {
  gravar(LS.learned, e.learned);
  gravar(LS.split, e.splitL);
  gravar(LS.deve, e.deve);
  gravar(LS.meses, e.meses);
}

// ---------- Meses ----------

const MN = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function ymHoje(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const ymLabel = (ym: string) => {
  const [y, m] = ym.split('-');
  return `${MN[Number(m) - 1]} de ${y}`;
};

export const capitalizar = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export const ymAdd = (ym: string, k: number) => {
  let [y = 0, m = 1] = ym.split('-').map(Number);
  m += k;
  while (m > 12) {
    m -= 12;
    y++;
  }
  while (m < 1) {
    m += 12;
    y--;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
};

/** O mês como está salvo ou, se ainda não existe, começando com as contas do último mês salvo. */
export function mesDe(meses: Record<string, Mes>, ym: string): Mes {
  const existente = meses[ym];
  if (existente) return existente;
  const anterior = Object.keys(meses)
    .filter((k) => k < ym && meses[k]?.saved)
    .toSorted()
    .at(-1);
  return {
    saved: false,
    contas: anterior ? meses[anterior]!.contas.map((c) => ({ ...c })) : [],
    fatura: null,
  };
}

// ---------- Contas ----------

const DIA_PADRAO: [RegExp, number][] = [
  [/NUBANK/, 5],
  [/\bLUZ\b|ENERGIA|CPFL/, 15],
  [/\bGAS\b/, 17],
  [/ALUGUEL/, 27],
  [/INTERNET|VIVO FIBRA|CLARO NET/, 20],
];

export function diaDe(c: { dia?: number | null; nome: string }): number | null {
  return diaOk(c.dia) ?? DIA_PADRAO.find(([re]) => re.test(normalizar(c.nome)))?.[1] ?? null;
}

export function contasTot(lista: readonly Conta[]) {
  let tot = 0;
  let half = 0;
  for (const c of lista) {
    const v = Number(c.valor) || 0;
    tot += v;
    if (c.dividir) half += v / 2;
  }
  return { tot, half };
}

export const SUGESTOES = ['Fatura Nubank', 'Aluguel', 'Luz', 'Internet', 'Gás'];

// ---------- Utilitários ----------

export function parseValor(entrada: string): number {
  let v = String(entrada).replace(/R\$|\s/g, '');
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : Number.NaN;
}

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const hoje = () => new Date().toLocaleDateString('pt-BR');
/** Id no formato do banco (uuid). */
export const novoId = () => crypto.randomUUID();

// ---------- Análise da fatura ----------

export interface TxAnalisada extends Tx {
  cat: CategoriaId;
  /** parte do leitor: 0, 0,5 ou 1 */
  split: ParteDoLeitor;
}

const DIVISAO: Record<string, Divisao> = { true: 'dividir', false: 'nenhum', felipe: 'so_leitor' };

/** Classifica e calcula a divisão de cada lançamento (mesmas regras da página). */
export function analisar(
  tx: readonly Tx[],
  learned: Estado['learned'],
  splitL: Estado['splitL'],
): TxAnalisada[] {
  const divisoes: Record<string, Divisao> = {};
  for (const [k, v] of Object.entries(splitL)) divisoes[k] = DIVISAO[String(v)]!;
  const lancs = tx.map((t) => ({
    descricao: t.desc,
    parcela: t.parcela || null,
    dicaBanco: t.hint || null,
    valorCentavos: Math.round(t.value * 100),
    data: t.date || null,
  }));
  const cats = classificarFatura(lancs, learned);
  return tx.map((t, i) => {
    const cat = cats[i]!;
    return {
      ...t,
      cat,
      // lancs[i] leva parcela e data: a chave das compras parceladas depende delas
      split: parteDoLeitor({ ...lancs[i]!, categoria: cat }, divisoes),
    };
  });
}

/** Chave das escolhas de um lançamento (compras parceladas têm chave própria). */
export const chave = (t: Tx) =>
  chaveDoLancamento({ descricao: t.desc, parcela: t.parcela || null, data: t.date || null });

/** Resumo de um mês para o histórico. */
export function resumoDoMes(m: Mes, e: Pick<Estado, 'learned' | 'splitL'>) {
  const ct = contasTot(m.contas);
  let card = 0;
  let fh = 0;
  if (m.fatura) {
    for (const t of analisar(m.fatura.tx, e.learned, e.splitL)) {
      card += t.value;
      fh += t.value * t.split;
    }
  }
  const nub = m.contas
    .filter((c) => /NUBANK/.test(normalizar(c.nome)))
    .reduce((a, c) => a + (Number(c.valor) || 0), 0);
  return { card, ct, fh, nub, has: Boolean(m.fatura) };
}
