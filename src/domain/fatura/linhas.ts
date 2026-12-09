/**
 * Transforma os pedaços de texto do PDF em linhas.
 *
 * O pdf.js não entrega "linhas": entrega pedaços soltos, cada um com posição
 * (x, y) e largura. Às vezes uma palavra vem fatiada ("LAN" + "ÇAMENTOS",
 * principalmente perto de acentos). E a fatura tem DUAS COLUNAS, então duas
 * compras diferentes podem estar na mesma altura.
 *
 * Por isso:
 *   1. cada pedaço vai para a coluna da esquerda ou da direita pelo x;
 *   2. dentro da coluna, pedaços com y quase igual formam uma linha;
 *   3. na linha, pedaços colados (distância pequena) são emendados sem espaço,
 *      e pedaços afastados viram "partes" separadas (ex.: descrição | valor).
 *
 * Função pura: recebe dados já extraídos do PDF (ver src/lib/pdf.ts), sem
 * depender do pdf.js. Por isso dá para testar com pedaços inventados.
 */

export interface ItemTexto {
  /** posição horizontal do início do pedaço */
  x: number;
  /** posição vertical medida DE CIMA para baixo */
  y: number;
  largura: number;
  texto: string;
}

export interface PaginaItens {
  largura: number;
  altura: number;
  itens: ItemTexto[];
}

export interface Linha {
  pagina: number;
  coluna: 0 | 1;
  y: number;
  /** pedaços afastados entre si (ex.: ["07/11", "DL *UberRides", "19,94"]) */
  partes: string[];
  /** as partes unidas por dois espaços */
  texto: string;
}

export const OPCOES_PADRAO = {
  /** onde a coluna da direita começa, como fração da largura da página */
  divisaoColunas: 0.58,
  /** diferença máxima de y para considerar a mesma linha */
  toleranciaY: 2.5,
  /** distância mínima entre pedaços para virarem partes separadas */
  espacoEntrePartes: 3.5,
} as const;

export function agruparLinhas(
  paginas: readonly PaginaItens[],
  opcoes: typeof OPCOES_PADRAO = OPCOES_PADRAO,
): Linha[] {
  const saida: Linha[] = [];

  paginas.forEach((pagina, indice) => {
    const corte = pagina.largura * opcoes.divisaoColunas;
    // uma lista de linhas (y → pedaços) para cada coluna
    const colunas: [Map<number, ItemTexto[]>, Map<number, ItemTexto[]>] = [new Map(), new Map()];

    for (const item of pagina.itens) {
      if (!item.texto.trim()) continue;
      const coluna = colunas[item.x < corte ? 0 : 1];
      let chave: number | undefined;
      for (const y of coluna.keys()) {
        if (Math.abs(y - item.y) < opcoes.toleranciaY) {
          chave = y;
          break;
        }
      }
      if (chave === undefined) {
        chave = item.y;
        coluna.set(chave, []);
      }
      coluna.get(chave)!.push(item);
    }

    // primeiro toda a coluna da esquerda, de cima para baixo; depois a da direita
    for (const c of [0, 1] as const) {
      const ys = [...colunas[c].keys()].toSorted((a, b) => a - b);
      for (const y of ys) {
        const itens = colunas[c].get(y)!.toSorted((a, b) => a.x - b.x);
        const partes = juntarPartes(itens, opcoes.espacoEntrePartes);
        saida.push({ pagina: indice + 1, coluna: c, y, partes, texto: partes.join('  ') });
      }
    }
  });

  return saida;
}

function juntarPartes(itens: readonly ItemTexto[], espaco: number): string[] {
  const partes: string[] = [];
  let atual = '';
  let fim = -Infinity;
  for (const item of itens) {
    if (atual && item.x - fim > espaco) {
      partes.push(atual.trim());
      atual = '';
    }
    atual += item.texto;
    fim = item.x + item.largura;
  }
  if (atual.trim()) partes.push(atual.trim());
  return partes;
}
