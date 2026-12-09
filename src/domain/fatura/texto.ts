/**
 * Utilitários de texto da fatura.
 *
 * Dinheiro é sempre tratado em CENTAVOS INTEIROS (number sem casas decimais).
 * "6.614,38" vira 661438 trocando só os caracteres, sem parseFloat no meio:
 * assim nenhuma soma ou comparação sofre arredondamento de ponto flutuante.
 */

/** Valor em reais como aparece no PDF: "19,94", "1.234,56", "-19,94", "- 19,94". */
const RE_VALOR = /^(-\s?)?\d{1,3}(?:\.\d{3})*,\d{2}$/;

export function ehValor(s: string): boolean {
  return RE_VALOR.test(s);
}

/** "6.614,38" → 661438; "- 19,94" → -1994. Lança erro se o texto não for um valor. */
export function paraCentavos(s: string): number {
  const t = s.trim();
  if (!RE_VALOR.test(t)) throw new Error(`Valor inválido: "${s}"`);
  const negativo = t.startsWith('-');
  // tira sinal, espaços, pontos de milhar e a vírgula: "6.614,38" → "661438"
  const digitos = t.replace(/[^0-9]/g, '');
  const centavos = Number.parseInt(digitos, 10);
  return negativo ? -centavos : centavos;
}

/** Remove acentos e passa para maiúsculas: "Lançamentos" → "LANCAMENTOS". */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
}
