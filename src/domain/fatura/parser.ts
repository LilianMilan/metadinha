/**
 * Lê os lançamentos da fatura do cartão Itaú a partir das linhas do PDF.
 *
 * Entram:
 *   - "Lançamentos: compras e saques"
 *   - "Lançamentos internacionais" (+ o repasse de IOF)
 *   - "Lançamentos: produtos e serviços"
 * Ficam de fora: pagamentos, "Compras parceladas - próximas faturas", limites,
 * encargos e simulações.
 * Compras parceladas entram só com a parcela do mês. Estornos (negativos) descontam.
 */
import type { Linha } from './linhas';
import { ehValor, normalizar, paraCentavos } from './texto';

export interface LancamentoLido {
  /** 'DD/MM' da compra; null no repasse de IOF */
  data: string | null;
  descricao: string;
  valorCentavos: number;
  /** 'NN/NN' nas compras parceladas */
  parcela: string | null;
  /** categoria que o banco escreve na linha de baixo (ex.: 'VEICULOS') */
  dicaBanco: string | null;
  cidade: string | null;
}

export interface FaturaLida {
  lancamentos: LancamentoLido[];
  /** "Total dos lançamentos atuais", em centavos */
  totalCentavos: number | null;
  /** 'DD/MM/AAAA' */
  vencimento: string | null;
}

const RE_ENTRA =
  /^LANCAMENTOS: COMPRAS E SAQUES|^LANCAMENTOS INTERNACIONAIS|^LANCAMENTOS: PRODUTOS E SERVICOS/;
const RE_SAI =
  /^PAGAMENTOS EFETUADOS|^COMPRAS PARCELADAS|^LIMITES DE CREDITO|^ENCARGOS COBRADOS|^SIMULACAO|PROXIMAS FATURAS/;
// data + descrição + valor no fim (as partes vêm separadas por 2+ espaços)
const RE_COMPRA = /^(\d{2}\/\d{2})\s+(.+?)\s{2,}((?:-\s?)?\d{1,3}(?:\.\d{3})*,\d{2})$/;
const RE_PARCELA_NO_FIM = /\s?(\d{2}\/\d{2})$/;
// linhas que não são continuação de uma compra (cabeçalhos, cotação do dólar...)
const RE_NAO_CONTINUACAO = /LANCAMENTOS NO CARTAO|\(FINAL|^DATA|^TOTAL|DOLAR|PRINCIPAL/;

function ultimoValor(partes: readonly string[]): number | null {
  const valores = partes.filter(ehValor);
  const ultimo = valores.at(-1);
  return ultimo === undefined ? null : paraCentavos(ultimo);
}

export function lerFatura(linhas: readonly Linha[]): FaturaLida {
  const lancamentos: LancamentoLido[] = [];
  let totalCentavos: number | null = null;
  let vencimento: string | null = null;
  let dentro = false;
  // a compra lida por último, esperando a linha de continuação (dica do banco)
  let ultima: LancamentoLido | null = null;

  for (const linha of linhas) {
    const T = normalizar(linha.texto);

    if (!vencimento) {
      const m = /Vencimento:?\s*(\d{2}\/\d{2}\/\d{4})/.exec(linha.texto);
      if (m) vencimento = m[1]!;
    }

    if (T.includes('TOTAL DOS LANCAMENTOS ATUAIS')) {
      const v = ultimoValor(linha.partes);
      if (v !== null) totalCentavos = v;
      dentro = false;
      continue;
    }
    if (RE_ENTRA.test(T)) {
      dentro = true;
      ultima = null;
      continue;
    }
    if (RE_SAI.test(T)) {
      dentro = false;
      ultima = null;
      continue;
    }
    if (!dentro) continue;

    if (T.startsWith('REPASSE DE IOF')) {
      const v = ultimoValor(linha.partes);
      if (v !== null) {
        lancamentos.push({
          data: null,
          descricao: 'IOF compras internacionais',
          valorCentavos: v,
          parcela: null,
          dicaBanco: null,
          cidade: null,
        });
      }
      continue;
    }

    const compra = RE_COMPRA.exec(linha.texto);
    if (compra && !/PAGAMENTO EFETUADO/.test(normalizar(compra[2]!))) {
      let descricao = compra[2]!.replace(/\s+/g, ' ').trim();
      let parcela: string | null = null;
      const p = RE_PARCELA_NO_FIM.exec(descricao);
      if (p) {
        parcela = p[1]!;
        descricao = descricao.slice(0, -p[0].length).trim();
      }
      ultima = {
        data: compra[1]!,
        descricao,
        valorCentavos: paraCentavos(compra[3]!),
        parcela,
        dicaBanco: null,
        cidade: null,
      };
      lancamentos.push(ultima);
      continue;
    }

    // linha de continuação: "VEICULOS .SAO PAULO" logo abaixo da compra
    if (
      ultima &&
      !/^\d{2}\/\d{2}/.test(linha.texto) &&
      !RE_NAO_CONTINUACAO.test(T) &&
      !linha.partes.some(ehValor)
    ) {
      if (!ultima.dicaBanco) {
        const h = /^([A-Z ]+?)\s?\./.exec(T);
        ultima.dicaBanco = h ? h[1]!.trim() : null;
        ultima.cidade = linha.texto.replace(/^.*\.\s?/, '') || null;
      }
      ultima = null;
      continue;
    }

    if (/LANCAMENTOS NO CARTAO|\(FINAL/.test(T)) ultima = null;
  }

  return { lancamentos, totalCentavos, vencimento };
}

export interface Conferencia {
  somaCentavos: number;
  totalCentavos: number | null;
  /** soma - total; 0 quando bate */
  diferencaCentavos: number | null;
  bate: boolean;
}

/** A soma dos lançamentos lidos tem que ser igual ao total impresso no PDF. */
export function conferir(fatura: FaturaLida): Conferencia {
  const somaCentavos = fatura.lancamentos.reduce((s, l) => s + l.valorCentavos, 0);
  const diferencaCentavos =
    fatura.totalCentavos === null ? null : somaCentavos - fatura.totalCentavos;
  return {
    somaCentavos,
    totalCentavos: fatura.totalCentavos,
    diferencaCentavos,
    bate: diferencaCentavos === 0,
  };
}

/** A fatura entra no mês do vencimento: '17/12/2026' → '2026-12'. */
export function mesDoVencimento(vencimento: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(vencimento);
  if (!m) throw new Error(`Vencimento inválido: "${vencimento}"`);
  return `${m[3]}-${m[2]}`;
}
