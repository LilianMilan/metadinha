import { describe, expect, it } from 'vitest';
import { ehValor, normalizar, paraCentavos } from './texto';

describe('paraCentavos', () => {
  it.each([
    ['0,01', 1],
    ['19,94', 1994],
    ['6.614,38', 661438],
    ['1.234.567,89', 123456789],
    ['-19,94', -1994],
    ['- 19,94', -1994],
    ['-1.234,56', -123456],
  ])('"%s" → %i centavos', (texto, esperado) => {
    expect(paraCentavos(texto)).toBe(esperado);
  });

  it('não sofre arredondamento de float', () => {
    // em float, 0,1 + 0,2 = 0,30000000000000004; em centavos inteiros é exato
    expect(paraCentavos('0,10') + paraCentavos('0,20')).toBe(paraCentavos('0,30'));
    // 1.005,99 em float × 100 dá 100598.99999999999
    expect(paraCentavos('1.005,99')).toBe(100599);
  });

  it.each(['19.94', '1,2', 'abc', '', '12,345', '1234,56'])('recusa "%s"', (texto) => {
    expect(() => paraCentavos(texto)).toThrow('Valor inválido');
  });
});

describe('ehValor', () => {
  it('reconhece valores no formato brasileiro', () => {
    expect(ehValor('6.614,38')).toBe(true);
    expect(ehValor('- 19,94')).toBe(true);
    expect(ehValor('07/11')).toBe(false);
    expect(ehValor('DL *UberRides')).toBe(false);
  });
});

describe('normalizar', () => {
  it('tira acentos e passa para maiúsculas', () => {
    expect(normalizar('Lançamentos: produtos e serviços')).toBe('LANCAMENTOS: PRODUTOS E SERVICOS');
    expect(normalizar('Pão de Açúcar')).toBe('PAO DE ACUCAR');
  });
});
