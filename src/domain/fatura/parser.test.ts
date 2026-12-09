import { describe, expect, it } from 'vitest';
import type { Linha } from './linhas';
import { conferir, lerFatura, mesDoVencimento } from './parser';

/** Linha já agrupada, a partir das partes. Dados inventados. */
function L(...partes: string[]): Linha {
  return { pagina: 1, coluna: 0, y: 0, partes, texto: partes.join('  ') };
}

const CABECALHO = [L('Vencimento:', '17/11/2026'), L('Total desta fatura', '999,99')];

describe('lerFatura', () => {
  it('lê data, descrição e valor das compras e o vencimento', () => {
    const f = lerFatura([
      ...CABECALHO,
      L('Lançamentos: compras e saques'),
      L('07/11', 'DL *UberRides', '19,94'),
      L('08/11', 'PADARIA DO ZE', '1.234,50'),
    ]);
    expect(f.vencimento).toBe('17/11/2026');
    expect(f.lancamentos.map((l) => [l.data, l.descricao, l.valorCentavos])).toEqual([
      ['07/11', 'DL *UberRides', 1994],
      ['08/11', 'PADARIA DO ZE', 123450],
    ]);
  });

  it('separa a parcela do fim da descrição', () => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('15/08', 'LOJA DE MOVEIS 04/10', '250,00'),
    ]);
    expect(f.lancamentos[0]).toMatchObject({ descricao: 'LOJA DE MOVEIS', parcela: '04/10' });
  });

  it('estornos (valores negativos) entram negativos', () => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('09/11', 'ESTORNO LOJA', '- 40,00'),
    ]);
    expect(f.lancamentos[0]?.valorCentavos).toBe(-4000);
  });

  it('linha de continuação vira dica do banco e cidade', () => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('07/11', 'DL *UberRides', '19,94'),
      L('VEICULOS .SAO PAULO'),
      L('08/11', 'OUTRA LOJA', '10,00'),
    ]);
    expect(f.lancamentos[0]).toMatchObject({ dicaBanco: 'VEICULOS', cidade: 'SAO PAULO' });
    expect(f.lancamentos[1]?.dicaBanco).toBeNull();
  });

  it('inclui internacionais e o repasse de IOF', () => {
    const f = lerFatura([
      L('Lançamentos internacionais'),
      L('03/11', 'APP STORE', '50,00'),
      L('Dólar de conversão', 'R$ 5,40'),
      L('Repasse de IOF em R$', '1,75'),
    ]);
    expect(f.lancamentos.map((l) => [l.descricao, l.valorCentavos, l.data])).toEqual([
      ['APP STORE', 5000, '03/11'],
      ['IOF compras internacionais', 175, null],
    ]);
  });

  it('inclui "produtos e serviços"', () => {
    const f = lerFatura([
      L('Lançamentos: produtos e serviços'),
      L('10/11', 'SEGURO CARTAO', '9,90'),
    ]);
    expect(f.lancamentos).toHaveLength(1);
  });

  it.each([
    'Pagamentos efetuados',
    'Compras parceladas - próximas faturas',
    'Limites de crédito',
    'Encargos cobrados nesta fatura',
    'Simulação de saque',
  ])('ignora o que vem depois de "%s"', (secao) => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('07/11', 'COMPRA VALIDA', '10,00'),
      L(secao),
      L('20/12', 'NAO ENTRA', '99,00'),
    ]);
    expect(f.lancamentos.map((l) => l.descricao)).toEqual(['COMPRA VALIDA']);
  });

  it('ignora linhas de pagamento dentro de uma seção que entra', () => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('05/11', 'PAGAMENTO EFETUADO', '- 500,00'),
      L('07/11', 'COMPRA', '10,00'),
    ]);
    expect(f.lancamentos.map((l) => l.descricao)).toEqual(['COMPRA']);
  });

  it('ignora compras fora de qualquer seção', () => {
    const f = lerFatura([L('07/11', 'SOLTA NO CABECALHO', '10,00')]);
    expect(f.lancamentos).toHaveLength(0);
  });

  it('lê o "Total dos lançamentos atuais" e para de ler depois dele', () => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('07/11', 'COMPRA', '10,00'),
      L('Total dos lançamentos atuais', '10,00'),
      L('07/11', 'DEPOIS DO TOTAL', '5,00'),
    ]);
    expect(f.totalCentavos).toBe(1000);
    expect(f.lancamentos).toHaveLength(1);
  });
});

describe('conferir', () => {
  it('bate quando a soma é igual ao total, em centavos exatos', () => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('01/11', 'A', '0,10'),
      L('02/11', 'B', '0,20'),
      L('03/11', 'ESTORNO C', '- 0,05'),
      L('Total dos lançamentos atuais', '0,25'),
    ]);
    expect(conferir(f)).toEqual({
      somaCentavos: 25,
      totalCentavos: 25,
      diferencaCentavos: 0,
      bate: true,
    });
  });

  it('mostra a diferença quando não bate', () => {
    const f = lerFatura([
      L('Lançamentos: compras e saques'),
      L('01/11', 'A', '10,00'),
      L('Total dos lançamentos atuais', '12,50'),
    ]);
    expect(conferir(f)).toMatchObject({ diferencaCentavos: -250, bate: false });
  });

  it('não bate quando o total não foi encontrado', () => {
    expect(conferir(lerFatura([])).bate).toBe(false);
  });
});

describe('mesDoVencimento', () => {
  it('a fatura vai para o mês do vencimento', () => {
    expect(mesDoVencimento('17/12/2026')).toBe('2026-12');
    expect(mesDoVencimento('17/01/2027')).toBe('2027-01');
  });
});
