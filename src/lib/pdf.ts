import type { PaginaItens } from '@/domain/fatura/linhas';
import { extrairItens } from './pdf-itens';

/**
 * Lê um PDF NO NAVEGADOR. O arquivo nunca sai do aparelho: só os lançamentos
 * extraídos dele vão para o banco.
 *
 * O pdf.js (≈ 1 MB) é carregado só quando alguém abre uma fatura, com import
 * dinâmico, para não pesar na abertura do app.
 *
 * Worker: o pdf.js faz o trabalho pesado numa thread separada (Web Worker).
 * O sufixo "?url" faz o Vite copiar o arquivo do worker para o build e devolver
 * a URL final dele, que entregamos ao pdf.js.
 */
export async function lerItensDoPdf(arquivo: Blob | ArrayBuffer): Promise<PaginaItens[]> {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const dados = arquivo instanceof ArrayBuffer ? arquivo : await arquivo.arrayBuffer();
  // na v6, quem libera a memória é a tarefa de carregamento, não o documento
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(dados) });
  try {
    return await extrairItens(await tarefa.promise);
  } finally {
    await tarefa.destroy();
  }
}
