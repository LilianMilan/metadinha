import { describe, expect, it } from 'vitest';
import { brl } from './format';

describe('brl', () => {
  it('formata em reais com separadores brasileiros', () => {
    // Intl usa espaço não separável (U+00A0) entre "R$" e o número
    expect(brl(1234.5)).toBe('R$ 1.234,50');
  });

  it('formata valores negativos (estornos)', () => {
    expect(brl(-19.94)).toBe('-R$ 19,94');
  });
});
