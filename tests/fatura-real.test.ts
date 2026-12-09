/**
 * Teste com uma fatura REAL, que fica só no computador (fora de qualquer Git):
 *
 *   fixtures/faturas/esperado.json  → os números certos (ver fixtures/README.md)
 *   fixtures/faturas/<qualquer>.pdf → a fatura (se houver mais de uma, diga
 *                                      qual no campo "arquivo" do esperado.json)
 *
 * Sem esses arquivos (ex.: num clone do repositório público), o teste é pulado.
 * Ele confere números exatos, sem snapshot: um snapshot gravaria as compras
 * num arquivo do repositório.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { processarFatura } from '../src/domain/fatura';
import { extrairItens } from '../src/lib/pdf-itens';

const PASTA = join(import.meta.dirname, '..', 'fixtures', 'faturas');
const ESPERADO = join(PASTA, 'esperado.json');

interface Esperado {
  lancamentos: number;
  /** total dos lançamentos atuais, em centavos: R$ 6.614,38 → 661438 */
  totalCentavos: number;
  /** 'DD/MM/AAAA' */
  vencimento: string;
  /** opcional: qual PDF usar, se houver mais de um na pasta */
  arquivo?: string;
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

/** O PDF indicado no esperado.json ou, se não indicado, o único PDF da pasta. */
function acharPdf(e: Esperado): string {
  if (e.arquivo) return join(PASTA, e.arquivo);
  const pdfs = readdirSync(PASTA).filter((f) => f.toLowerCase().endsWith('.pdf'));
  if (pdfs.length !== 1) {
    throw new Error(
      `Esperava 1 PDF em fixtures/faturas, achei ${pdfs.length}. Indique qual no campo "arquivo" do esperado.json.`,
    );
  }
  return join(PASTA, pdfs[0]!);
}

describe.skipIf(!esperado)('fatura real (fixtures/faturas)', () => {
  it('lê exatamente os lançamentos, o total e o vencimento esperados', async () => {
    const e = esperado!;
    const paginas = await lerPdfNoNode(acharPdf(e));
    const f = processarFatura(paginas, { categorias: {}, divisoes: {} });

    // expect.soft: confere tudo e mostra TODAS as diferenças, não só a primeira
    expect.soft(f.vencimento, 'vencimento').toBe(e.vencimento);
    expect.soft(f.totalCentavos, 'total impresso (centavos)').toBe(e.totalCentavos);
    expect.soft(f.lancamentos.length, 'quantidade de lançamentos').toBe(e.lancamentos);
    // a conferência obrigatória: soma dos lidos = total impresso
    expect.soft(f.conferencia.diferencaCentavos, 'soma - total (centavos)').toBe(0);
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
