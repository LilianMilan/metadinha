import { normalizar } from './texto';

export const CATEGORIAS = [
  { id: 'mercado', nome: 'Mercado', cor: '#8fd3ff' },
  { id: 'delivery', nome: 'Delivery e restaurantes', cor: '#ff5c8a' },
  { id: 'transporte', nome: 'Transporte', cor: '#ffc46b' },
  { id: 'assinaturas', nome: 'Assinaturas', cor: '#b9a4ff' },
  { id: 'anuncios', nome: 'Anúncios', cor: '#5fe0d0' },
  { id: 'parceladas', nome: 'Compras parceladas', cor: '#ffe08a' },
  { id: 'compras', nome: 'Compras', cor: '#ff9a6b' },
  { id: 'beleza', nome: 'Cabelo e unhas', cor: '#c6f27a' },
  { id: 'juros', nome: 'Juros e encargos', cor: '#e8e8e8' },
  { id: 'outros', nome: 'Outros', cor: '#6f8aa8' },
] as const;

export type CategoriaId = (typeof CATEGORIAS)[number]['id'];

/**
 * Regras por palavra-chave, NA ORDEM em que são testadas: a primeira que casar
 * vence. Juros vem primeiro para "PARCELAMENTO" e "IOF" não caírem em outra.
 */
export const REGRAS: readonly (readonly [CategoriaId, RegExp])[] = [
  ['juros', /PARCELAMEN|\bIOF\b|JUROS|ENCARGO|ANUIDADE|TARIFA|MULTA/],
  [
    'beleza',
    /CORTE? ?ATEL|ATELL?I?YER|CABELEIR|CAOBELEIR|SALAO|UNHA|MANICURE|NATHY|NAIL|ESMALT|BARBEAR|ESTETICA/,
  ],
  ['anuncios', /FACEBK|FACEBOOK|META ADS|GOOGLE ADS|TIKTOK ADS/],
  [
    'assinaturas',
    /IFOOD CLUB|NETFLIX|SPOTIFY|APPLE\.COM|HBO|CRUNCHYROLL|DISNEY|PRIME VIDEO|AMAZONPRIME|YOUTUBE|DEEZER|GLOBOPLAY|PARAMOUNT|VIVO|CLARO|\bTIM\b|ANTHROPIC|CLAUDE|OPENAI|CHATGPT|ROCKETSEAT|CANVA|MAX STREAM/,
  ],
  [
    'mercado',
    /CARREFOUR|ATACAD|ASSAI|SUPERMERC|MINIMERC|MERCADINHO|MERCEARIA|HORTIFRUT|HORTI FRUTI|SACOLAO|PAO DE ACUCAR|COVABRA|ENXUTO|SAVEGNAGO|TENDA ATAC|SONDA|OBA HORTI|ACOUGUE|DIA BRASIL/,
  ],
  [
    'compras',
    /MAGALU|MAGAZINE|SHOPEE|MERCADOLIV|MERCADO\*MERCADO|MLP \*|KABUM|AMAZON|CASAS BAHIA|AMERICANAS|ALIEXPRESS|SHEIN|TEMU|RENNER|RIACHUELO|C&A|TEM DE TUDO|CENTAURO|NETSHOES/,
  ],
  [
    'delivery',
    /IFD\*|IFOOD|99FOOD|ZE DELIVERY|RAPPI|AIQFOME|UBER ?EATS|PIZZ|BURGER|MCDONALD|HABIB|LANCH|RESTAUR|PADARIA|CONFEIT|ADEGA|CERVEJ|\bBAR\b|CHOPP|SUSHI|CAFE|SORVET|ACAI|FRITARIA|LUCKY FRIENDS|OUTBACK|SUBWAY|KFC/,
  ],
  [
    'transporte',
    /UBER|99APP|99POP|\b99\b|CABIFY|POSTO|SHELL|IPIRANGA|PETROBRAS|ESTACION|PEDAGIO|SEM PARAR|VELOE|CONECTCAR|METRO|ONIBUS|BLABLACAR|BUSER/,
  ],
];

/** Categoria que o banco escreve embaixo da compra → nossa categoria. */
export const DICAS_DO_BANCO: Readonly<Record<string, CategoriaId>> = {
  VEICULOS: 'transporte',
  ALIMENTACAO: 'delivery',
  VESTUARIO: 'compras',
};

/**
 * A "chave" de um lançamento: as duas primeiras palavras da descrição,
 * normalizadas. Escolhas de categoria e de divisão valem para a chave toda.
 * "DL *UberRides" → "DL UBERRIDES".
 */
export function chaveDe(descricao: string): string {
  const n = normalizar(descricao);
  const palavras = n
    .replace(/[^A-Z ]/g, ' ')
    .split(/\s+/)
    .filter((p) => p.length > 1);
  return palavras.slice(0, 2).join(' ') || n;
}

export interface Classificavel {
  descricao: string;
  parcela: string | null;
  dicaBanco: string | null;
  /** 'DD/MM' da compra; usado na chave das compras parceladas */
  data?: string | null;
}

/**
 * A chave usada para guardar as escolhas (categoria e divisão) de um lançamento.
 *
 * Compra normal: as duas primeiras palavras (ver chaveDe), então a escolha vale
 * para todas as compras daquela loja.
 *
 * Compra parcelada: cada compra é única. A chave junta descrição, data da compra
 * e total de parcelas, que se repetem iguais em todos os meses da mesma compra:
 * "MERCADOLIVRE*M · 11/09 · 4x". Assim a escolha vale só para essa compra
 * (inclusive nas próximas parcelas) e não para as outras da mesma loja.
 */
export function chaveDoLancamento(
  l: Pick<Classificavel, 'descricao' | 'parcela' | 'data'>,
): string {
  const total = l.parcela ? /\/(\d{2})$/.exec(l.parcela)?.[1] : undefined;
  if (!total) return chaveDe(l.descricao);
  const desc = normalizar(l.descricao).replace(/\s+/g, ' ').trim();
  return `${desc} · ${l.data ?? ''} · ${Number(total)}x`;
}

/** Categoria só pelas palavras-chave e pela dica do banco (ignora parcela e aprendidas). */
export function categoriaPorPalavras(
  l: Pick<Classificavel, 'descricao' | 'dicaBanco'>,
): CategoriaId {
  const d = normalizar(l.descricao);
  for (const [categoria, re] of REGRAS) if (re.test(d)) return categoria;
  return (l.dicaBanco && DICAS_DO_BANCO[l.dicaBanco]) || 'outros';
}

/**
 * Categoria de um lançamento. Ordem:
 *   1. o que foi aprendido para a chave (escolha manual da dona);
 *   2. parcelada → "Compras parceladas" (a não ser que seja juros);
 *   3. palavras-chave; 4. dica do banco; 5. "Outros".
 */
export function classificar(
  l: Classificavel,
  aprendidas: Readonly<Record<string, CategoriaId>>,
): CategoriaId {
  const aprendida = aprendidas[chaveDoLancamento(l)];
  if (aprendida) return aprendida;
  const d = normalizar(l.descricao);
  if (l.parcela && !REGRAS[0]![1].test(d)) return 'parceladas';
  return categoriaPorPalavras(l);
}

const primeiraPalavra = (s: string) => normalizar(s).split(/[^A-Z0-9]+/)[0] ?? '';

/**
 * Classifica a fatura inteira. Além de classificar cada lançamento, trata os
 * estornos de compras parceladas: um estorno (valor negativo) cuja primeira
 * palavra é a mesma de uma compra parcelada vai para "Compras parceladas",
 * para descontar no lugar certo. Lançamentos com categoria aprendida não mudam.
 */
export function classificarFatura<T extends Classificavel & { valorCentavos: number }>(
  lancamentos: readonly T[],
  aprendidas: Readonly<Record<string, CategoriaId>>,
): CategoriaId[] {
  const categorias = lancamentos.map((l) => classificar(l, aprendidas));
  const lojasParceladas = new Set(
    lancamentos
      .filter((_, i) => categorias[i] === 'parceladas')
      .map((l) => primeiraPalavra(l.descricao)),
  );
  return lancamentos.map((l, i) => {
    const atual = categorias[i]!;
    const manual = chaveDoLancamento(l) in aprendidas;
    if (
      !manual &&
      l.valorCentavos < 0 &&
      atual !== 'parceladas' &&
      lojasParceladas.has(primeiraPalavra(l.descricao))
    ) {
      return 'parceladas';
    }
    return atual;
  });
}
