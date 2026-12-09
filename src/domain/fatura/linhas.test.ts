import { describe, expect, it } from 'vitest';
import { agruparLinhas, type ItemTexto, type PaginaItens } from './linhas';

/** Página A4 (pontos) com os pedaços dados. Coluna da direita começa em 595 × 0,58 ≈ 345. */
function pagina(itens: ItemTexto[]): PaginaItens {
  return { largura: 595, altura: 842, itens };
}

/** Pedaço com largura aproximada pelo número de letras (5 pontos por letra). */
function item(x: number, y: number, texto: string, largura = texto.length * 5): ItemTexto {
  return { x, y, largura, texto };
}

describe('agruparLinhas', () => {
  it('emenda sem espaço uma palavra que o pdf.js fatiou no acento', () => {
    // "LANÇAMENTOS" chega em três pedaços colados
    const linhas = agruparLinhas([
      pagina([
        item(20, 100, 'LAN', 15),
        item(35, 100, 'Ç', 5),
        item(40, 100, 'AMENTOS: COMPRAS E SAQUES'),
      ]),
    ]);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.texto).toBe('LANÇAMENTOS: COMPRAS E SAQUES');
  });

  it('separa em partes os pedaços afastados (data | descrição | valor)', () => {
    const linhas = agruparLinhas([
      pagina([item(20, 200, '07/11', 25), item(60, 200, 'DL *UberRides'), item(280, 200, '19,94')]),
    ]);
    expect(linhas[0]?.partes).toEqual(['07/11', 'DL *UberRides', '19,94']);
    expect(linhas[0]?.texto).toBe('07/11  DL *UberRides  19,94');
  });

  it('não mistura as duas colunas quando estão na mesma altura', () => {
    // compra na esquerda e outra na direita, exatamente no mesmo y
    const linhas = agruparLinhas([
      pagina([
        item(20, 300, '05/11', 25),
        item(60, 300, 'MERCADO A'),
        item(280, 300, '50,00'),
        item(360, 300, '06/11', 25),
        item(400, 300, 'FARMACIA B'),
        item(540, 300, '30,00'),
      ]),
    ]);
    expect(linhas.map((l) => [l.coluna, l.texto])).toEqual([
      [0, '05/11  MERCADO A  50,00'],
      [1, '06/11  FARMACIA B  30,00'],
    ]);
  });

  it('lê a coluna da esquerda inteira antes da direita, de cima para baixo', () => {
    const linhas = agruparLinhas([
      pagina([
        item(400, 100, 'direita topo'),
        item(20, 500, 'esquerda baixo'),
        item(20, 100, 'esquerda topo'),
        item(400, 500, 'direita baixo'),
      ]),
    ]);
    expect(linhas.map((l) => l.texto)).toEqual([
      'esquerda topo',
      'esquerda baixo',
      'direita topo',
      'direita baixo',
    ]);
  });

  it('junta pedaços com y quase igual (até 2,5) na mesma linha', () => {
    const linhas = agruparLinhas([
      pagina([item(20, 400, 'Vencimento:', 55), item(80, 401.8, '17/11/2026')]),
    ]);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.partes).toEqual(['Vencimento:', '17/11/2026']);
  });

  it('ignora pedaços vazios e numera as páginas', () => {
    const linhas = agruparLinhas([
      pagina([item(20, 100, '   '), item(20, 120, 'página 1')]),
      pagina([item(20, 100, 'página 2')]),
    ]);
    expect(linhas.map((l) => [l.pagina, l.texto])).toEqual([
      [1, 'página 1'],
      [2, 'página 2'],
    ]);
  });
});
