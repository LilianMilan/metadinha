import { classificarFatura, type CategoriaId } from './categorias';
import { parteDoLeitor, type Divisao, type ParteDoLeitor } from './divisao';
import { agruparLinhas, type PaginaItens } from './linhas';
import { conferir, lerFatura, type Conferencia, type LancamentoLido } from './parser';

export * from './categorias';
export * from './divisao';
export * from './linhas';
export * from './parser';
export * from './texto';

export interface LancamentoClassificado extends LancamentoLido {
  categoria: CategoriaId;
  parte: ParteDoLeitor;
}

export interface RegrasAprendidas {
  categorias: Readonly<Record<string, CategoriaId>>;
  divisoes: Readonly<Record<string, Divisao>>;
}

/** Do PDF já extraído até os lançamentos classificados e conferidos. */
export function processarFatura(paginas: readonly PaginaItens[], regras: RegrasAprendidas) {
  const fatura = lerFatura(agruparLinhas(paginas));
  const categorias = classificarFatura(fatura.lancamentos, regras.categorias);
  const lancamentos: LancamentoClassificado[] = fatura.lancamentos.map((l, i) => {
    const categoria = categorias[i]!;
    return { ...l, categoria, parte: parteDoLeitor({ ...l, categoria }, regras.divisoes) };
  });
  const conferencia: Conferencia = conferir(fatura);
  return { ...fatura, lancamentos, conferencia };
}
