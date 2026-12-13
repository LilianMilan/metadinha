/**
 * Modelo de dados e regras da página original, em TypeScript.
 * Os dados ficam no Supabase: veja nuvem.ts e useEstado.ts.
 */
import {
  chaveDoLancamento,
  classificarFatura,
  normalizar,
  parteDoLeitor,
  type CategoriaId,
  type Divisao,
  type ParteDoLeitor,
} from '@/domain/fatura';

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

/** Para onde foi o dinheiro que o leitor entregou (ou que saiu da caixinha). */
export type TipoMovimento = 'contas' | 'caixinha' | 'retirada' | 'me_deve';

export interface Recebimento {
  id: string;
  /** 'DD/MM/AAAA' */
  data: string;
  valor: number;
  tipo: TipoMovimento;
}

export interface Mes {
  saved: boolean;
  contas: Conta[];
  fatura: FaturaSalva | null;
  /** dinheiro recebido do leitor neste mês do plano (e movimentos da caixinha) */
  recebidos: Recebimento[];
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

// ---------- Validação ----------

export const diaOk = (v: unknown): number | null => {
  const n = Number.parseInt(String(v), 10);
  return n >= 1 && n <= 31 ? n : null;
};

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
    recebidos: [],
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
  // o que ele entregou para as contas (inclui a parte usada para devolver adiantamentos)
  const recebido = somaDe(m.recebidos, 'contas') + somaDe(m.recebidos, 'me_deve');
  return { card, ct, fh, nub, recebido, has: Boolean(m.fatura) };
}

// ---------- Dinheiro recebido e caixinha ----------

/** Soma dos movimentos de um tipo. */
export const somaDe = (lista: readonly Recebimento[], tipo: TipoMovimento) =>
  lista.filter((r) => r.tipo === tipo).reduce((a, r) => a + r.valor, 0);

/** Arredonda para centavos (evita 0,1 + 0,2 = 0,30000000000000004). */
export const centavos = (v: number) => Math.round(v * 100) / 100;

/** Total guardado na caixinha, somando todos os meses. */
export function saldoCaixinha(meses: Record<string, Mes>): number {
  let total = 0;
  for (const m of Object.values(meses)) {
    total += somaDe(m.recebidos, 'caixinha') - somaDe(m.recebidos, 'retirada');
  }
  return centavos(total);
}

/**
 * Passa `valor` do que foi recebido para as contas para outro destino
 * (caixinha ou devolução de adiantamentos), começando pelo recebimento mais
 * recente. Se um recebimento é maior que o que falta mover, ele vira dois.
 */
export function moverRecebido(
  lista: readonly Recebimento[],
  valor: number,
  destino: TipoMovimento,
): Recebimento[] {
  let falta = centavos(valor);
  const resultado = [...lista];
  const novos: Recebimento[] = [];
  for (let i = resultado.length - 1; i >= 0 && falta > 0.004; i--) {
    const r = resultado[i]!;
    if (r.tipo !== 'contas') continue;
    if (r.valor <= falta + 0.004) {
      resultado[i] = { ...r, tipo: destino };
      falta = centavos(falta - r.valor);
    } else {
      resultado[i] = { ...r, valor: centavos(r.valor - falta) };
      novos.push({ id: novoId(), data: r.data, valor: falta, tipo: destino });
      falta = 0;
    }
  }
  return [...resultado, ...novos];
}

/**
 * Abate o dinheiro recebido nas contas, na ordem em que elas vencem dentro do
 * período do plano (dia 15 até o dia 14 do mês seguinte).
 */
export function abater<T extends { val: number }>(
  itensEmOrdem: readonly T[],
  recebido: number,
): (T & { pago: number })[] {
  let resta = centavos(recebido);
  return itensEmOrdem.map((i) => {
    const pago = centavos(Math.min(i.val, Math.max(resta, 0)));
    resta = centavos(resta - pago);
    return { ...i, pago };
  });
}
