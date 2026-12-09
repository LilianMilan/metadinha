/**
 * Teste com uma fatura REAL, que fica só no computador (fora de qualquer Git):
 *
 *   fixtures/faturas/esperado.json  → os números certos (ver fixtures/README.md)
 *   fixtures/faturas/<arquivo>.pdf  → a fatura indicada no esperado.json
 *
 * Sem esses arquivos (ex.: num clone do repositório público), o teste é pulado.
 * Ele confere números exatos, sem snapshot: um snapshot gravaria as compras
 * num arquivo do repositório.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { processarFatura } from '../src/domain/fatura';
import { paraCentavos } from '../src/domain/fatura/texto';
import { extrairItens } from '../src/lib/pdf-itens';

const PASTA = join(import.meta.dirname, '..', 'fixtures', 'faturas');
const ESPERADO = join(PASTA, 'esperado.json');

interface Esperado {
  arquivo: string;
  lancamentos: number;
  /** como aparece no PDF: "6.614,38" */
  total: string;
  vencimento: string;
}

const esperado: Esperado | null = existsSync(ESPERADO)
  ? (JSON.parse(readFileSync(ESPERADO, 'utf8')) as Esperado)
  : null;

/** No Node usamos o build "legacy" do pdf.js, que roda sem navegador. */
async function lerPdfNoNode(caminho: string) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
    join(import.meta.dirname, '..', 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs'),
  ).href;
  const tarefa = pdfjs.getDocument({
    data: new Uint8Array(readFileSync(caminho)),
    // fontes padrão (Helvetica etc.) que o PDF não embute
    // (precisa terminar em barra, e o join do Windows tira a barra final)
    standardFontDataUrl: `${join(import.meta.dirname, '..', 'node_modules/pdfjs-dist/standard_fonts')}/`,
  });
  try {
    return await extrairItens(await tarefa.promise);
  } finally {
    await tarefa.destroy();
  }
}

describe.skipIf(!esperado)('fatura real (fixtures/faturas)', () => {
  it('lê exatamente os lançamentos, o total e o vencimento esperados', async () => {
    const e = esperado!;
    const paginas = await lerPdfNoNode(join(PASTA, e.arquivo));
    const f = processarFatura(paginas, { categorias: {}, divisoes: {} });

    expect(f.vencimento).toBe(e.vencimento);
    expect(f.totalCentavos).toBe(paraCentavos(e.total));
    expect(f.lancamentos).toHaveLength(e.lancamentos);
    // a conferência obrigatória: soma dos lidos = total impresso
    expect(f.conferencia.diferencaCentavos).toBe(0);
  }, 30_000);
});

/** Garante que a leitura do PDF no Node funciona, com um PDF sem dados reais. */
describe.skipIf(!process.env.PDF_VERIFICACAO)('leitura de PDF no Node', () => {
  it('extrai os pedaços de texto com posição', async () => {
    const paginas = await lerPdfNoNode(process.env.PDF_VERIFICACAO!);
    expect(paginas[0]?.itens.map((i) => i.texto)).toEqual([
      '07/11',
      'DL *UberRides',
      '19,94',
      'Direita',
    ]);
  });
});
