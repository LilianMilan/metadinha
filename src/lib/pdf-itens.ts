import type { ItemTexto, PaginaItens } from '@/domain/fatura/linhas';

/**
 * O pedaço do pdf.js que usamos, descrito "pelo formato". Assim a mesma função
 * serve para o build do navegador (src/lib/pdf.ts) e para o build "legacy" que
 * os testes usam no Node.
 */
export interface DocumentoPdf {
  numPages: number;
  getPage(numero: number): Promise<PaginaPdf>;
}

interface PaginaPdf {
  getViewport(opcoes: { scale: number }): { width: number; height: number };
  getTextContent(): Promise<{ items: readonly unknown[] }>;
}

interface TextItemPdf {
  str: string;
  /** matriz [a, b, c, d, x, y]: x e y ficam nas posições 4 e 5 */
  transform: number[];
  width: number;
}

function ehTextItem(item: unknown): item is TextItemPdf {
  return typeof item === 'object' && item !== null && 'str' in item && 'transform' in item;
}

/** Lê todas as páginas e devolve os pedaços de texto com posição. */
export async function extrairItens(pdf: DocumentoPdf): Promise<PaginaItens[]> {
  const paginas: PaginaItens[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const pagina = await pdf.getPage(n);
    const { width, height } = pagina.getViewport({ scale: 1 });
    const conteudo = await pagina.getTextContent();
    const itens: ItemTexto[] = [];
    for (const item of conteudo.items) {
      if (!ehTextItem(item) || !item.str.trim()) continue;
      itens.push({
        x: item.transform[4] ?? 0,
        // o PDF mede y de baixo para cima; invertemos para ler de cima para baixo
        y: height - (item.transform[5] ?? 0),
        largura: item.width || 0,
        texto: item.str,
      });
    }
    paginas.push({ largura: width, altura: height, itens });
  }
  return paginas;
}
