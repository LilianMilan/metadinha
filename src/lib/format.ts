const brlFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata um número como moeda brasileira: 1234.5 → "R$ 1.234,50". */
export function brl(value: number): string {
  return brlFormatter.format(value);
}
