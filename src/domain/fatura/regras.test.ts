import { describe, expect, it } from 'vitest';
import { chaveDe, classificar, classificarFatura, type CategoriaId } from './categorias';
import { parteDoLeitor, totalDoLeitor, type Divisao } from './divisao';

const SEM_REGRAS: Record<string, never> = {};

function lanc(
  descricao: string,
  extra: { parcela?: string; dicaBanco?: string; valor?: number } = {},
) {
  return {
    descricao,
    parcela: extra.parcela ?? null,
    dicaBanco: extra.dicaBanco ?? null,
    valorCentavos: extra.valor ?? 1000,
  };
}

describe('chaveDe', () => {
  it('usa as duas primeiras palavras normalizadas, sem símbolos', () => {
    expect(chaveDe('DL *UberRides')).toBe('DL UBERRIDES');
    expect(chaveDe('Pão de Açúcar Loja 12')).toBe('PAO DE');
    expect(chaveDe('IFD*Restaurante Bom')).toBe('IFD RESTAURANTE');
  });
});

describe('classificar', () => {
  it.each<[string, CategoriaId]>([
    ['CARREFOUR HIPER', 'mercado'],
    ['IFD*PIZZARIA', 'delivery'],
    ['NETFLIX.COM', 'assinaturas'],
    ['UBER *TRIP', 'transporte'],
    ['SHOPEE *LOJA', 'compras'],
    ['SALAO DA ANA', 'beleza'],
    ['FACEBK *ADS', 'anuncios'],
    ['ANUIDADE DIFERENCIADA', 'juros'],
    ['LOJA QUALQUER', 'outros'],
  ])('"%s" → %s', (descricao, categoria) => {
    expect(classificar(lanc(descricao), SEM_REGRAS)).toBe(categoria);
  });

  it('respeita a ordem: juros antes de tudo (IOF não vira outra coisa)', () => {
    expect(classificar(lanc('IOF COMPRA UBER'), SEM_REGRAS)).toBe('juros');
  });

  it('parcelada vira "Compras parceladas", a não ser que seja juros', () => {
    expect(classificar(lanc('CARREFOUR', { parcela: '02/05' }), SEM_REGRAS)).toBe('parceladas');
    expect(classificar(lanc('PARCELAMENTO FATURA', { parcela: '02/05' }), SEM_REGRAS)).toBe(
      'juros',
    );
  });

  it('sem palavra-chave, usa a dica do banco', () => {
    expect(classificar(lanc('AUTO PECAS', { dicaBanco: 'VEICULOS' }), SEM_REGRAS)).toBe(
      'transporte',
    );
  });

  it('a categoria aprendida para a chave vence tudo', () => {
    const aprendidas = { 'LOJA QUALQUER': 'mercado' } as const;
    expect(classificar(lanc('Loja Qualquer Filial 2'), aprendidas)).toBe('mercado');
    expect(classificar(lanc('CARREFOUR'), { CARREFOUR: 'compras' })).toBe('compras');
  });
});

describe('classificarFatura: estornos de parceladas', () => {
  it('estorno da mesma loja de uma parcelada vai para "Compras parceladas"', () => {
    const lancamentos = [
      lanc('MAGALU LOJA 01/10', { parcela: '01/10' }),
      lanc('MAGALU ESTORNO', { valor: -500 }),
      lanc('SHOPEE ESTORNO', { valor: -300 }),
    ];
    expect(classificarFatura(lancamentos, SEM_REGRAS)).toEqual([
      'parceladas',
      'parceladas',
      'compras',
    ]);
  });

  it('não mexe num estorno com categoria aprendida', () => {
    const lancamentos = [
      lanc('MAGALU LOJA', { parcela: '01/10' }),
      lanc('MAGALU ESTORNO', { valor: -500 }),
    ];
    expect(classificarFatura(lancamentos, { 'MAGALU ESTORNO': 'outros' })).toEqual([
      'parceladas',
      'outros',
    ]);
  });
});

const div = (descricao: string, categoria: CategoriaId, dicaBanco: string | null = null) => ({
  descricao,
  categoria,
  dicaBanco,
});

describe('parteDoLeitor', () => {
  const sem: Record<string, Divisao> = {};

  it('Mercado e Delivery são divididos; o resto é da dona', () => {
    expect(parteDoLeitor(div('CARREFOUR', 'mercado'), sem)).toBe(0.5);
    expect(parteDoLeitor(div('IFD*PIZZA', 'delivery'), sem)).toBe(0.5);
    expect(parteDoLeitor(div('SHOPEE', 'compras'), sem)).toBe(0);
  });

  it('Netflix e HBO são divididos mesmo sendo "Assinaturas"', () => {
    expect(parteDoLeitor(div('NETFLIX.COM', 'assinaturas'), sem)).toBe(0.5);
    expect(parteDoLeitor(div('HBOMAX', 'assinaturas'), sem)).toBe(0.5);
    expect(parteDoLeitor(div('SPOTIFY', 'assinaturas'), sem)).toBe(0);
  });

  it('parcelada é dividida se a loja seria Mercado ou Delivery', () => {
    expect(parteDoLeitor(div('ATACADAO', 'parceladas'), sem)).toBe(0.5);
    expect(parteDoLeitor(div('MAGALU', 'parceladas'), sem)).toBe(0);
    expect(parteDoLeitor(div('LOJA X', 'parceladas', 'ALIMENTACAO'), sem)).toBe(0.5);
  });

  it('a escolha aprendida vence, inclusive "só o leitor" (100%)', () => {
    expect(parteDoLeitor(div('FARMACIA BOA', 'outros'), { 'FARMACIA BOA': 'so_leitor' })).toBe(1);
    expect(parteDoLeitor(div('CARREFOUR', 'mercado'), { CARREFOUR: 'nenhum' })).toBe(0);
    expect(parteDoLeitor(div('SHOPEE', 'compras'), { SHOPEE: 'dividir' })).toBe(0.5);
  });
});

describe('totalDoLeitor', () => {
  it('soma em meios centavos e arredonda uma vez só', () => {
    // 3 × 0,01 divididos: item a item daria 0+0+0 = 0; o certo é 1 centavo (1,5 → 1)
    const itens = [1, 1, 1].map((v) => ({ valorCentavos: v, parte: 0.5 as const }));
    expect(totalDoLeitor(itens)).toBe(1);
  });

  it('combina metade, inteiro, nada e estornos', () => {
    expect(
      totalDoLeitor([
        { valorCentavos: 1000, parte: 0.5 },
        { valorCentavos: 333, parte: 1 },
        { valorCentavos: 9999, parte: 0 },
        { valorCentavos: -200, parte: 0.5 },
      ]),
    ).toBe(500 + 333 - 100);
  });
});
