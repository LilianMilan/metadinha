import { categoriaPorPalavras, chaveDoLancamento, type CategoriaId } from './categorias';
import { normalizar } from './texto';

/** Mesmos valores do enum "divisao" do banco: dividir (50%), so_leitor (100%), nenhum (0%). */
export type Divisao = 'dividir' | 'so_leitor' | 'nenhum';

/** Quanto do lançamento o leitor paga: nada, metade ou tudo. */
export type ParteDoLeitor = 0 | 0.5 | 1;

const PARTE: Readonly<Record<Divisao, ParteDoLeitor>> = {
  dividir: 0.5,
  so_leitor: 1,
  nenhum: 0,
};

export interface Divisivel {
  descricao: string;
  dicaBanco: string | null;
  /** a categoria já decidida (ver classificarFatura) */
  categoria: CategoriaId;
  /** parcela e data entram na chave das compras parceladas (ver chaveDoLancamento) */
  parcela?: string | null;
  data?: string | null;
}

/**
 * Parte do leitor num lançamento. Ordem:
 *   1. a escolha aprendida para a chave, se houver;
 *   2. Netflix e HBO são divididos;
 *   3. Mercado e Delivery são divididos;
 *   4. parceladas são divididas se a loja, pelas palavras-chave, seria
 *      Mercado ou Delivery;
 *   5. o resto é só da dona.
 */
export function parteDoLeitor(
  l: Divisivel,
  aprendidas: Readonly<Record<string, Divisao>>,
): ParteDoLeitor {
  const aprendida = aprendidas[chaveDoLancamento({ ...l, parcela: l.parcela ?? null })];
  if (aprendida) return PARTE[aprendida];

  if (/NETFLIX|HBO/.test(normalizar(l.descricao))) return 0.5;
  if (l.categoria === 'mercado' || l.categoria === 'delivery') return 0.5;
  if (l.categoria === 'parceladas') {
    const loja = categoriaPorPalavras(l);
    return loja === 'mercado' || loja === 'delivery' ? 0.5 : 0;
  }
  return 0;
}

/**
 * Total que o leitor paga, em centavos inteiros.
 *
 * Soma tudo em "meios centavos" (valor × 0, 1 ou 2) e divide por 2 uma única
 * vez no final. Arredondar item por item acumularia erro (até meio centavo
 * por lançamento ímpar). Se sobrar meio centavo, fica com a dona.
 */
export function totalDoLeitor(
  itens: readonly { valorCentavos: number; parte: ParteDoLeitor }[],
): number {
  const meiosCentavos = itens.reduce((s, i) => s + i.valorCentavos * i.parte * 2, 0);
  return Math.trunc(meiosCentavos / 2);
}
