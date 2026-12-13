/**
 * Ponte entre o estado do app (o mesmo formato da página original) e as
 * tabelas do Supabase.
 *
 * - carregarDaNuvem: lê tudo da casa e monta o Estado.
 * - enviarDiferencas: compara o estado de antes com o de depois e grava no
 *   banco só o que mudou. Assim as telas continuam alterando o estado como
 *   antes, sem saber que existe um banco por trás.
 *
 * Quem pode gravar é decidido pela RLS do banco (só a dona), não por este código.
 */
import { CATEGORIAS, type CategoriaId, type Divisao } from '@/domain/fatura';
import type { Db } from '@/lib/supabase';
import type { Conta, Deve, Estado, FaturaSalva, Mes, Recebimento, SplitValor, Tx } from './dados';

/** O que o app precisa lembrar entre uma gravação e outra. */
export interface Contexto {
  casaId: string;
  /** id da linha em `meses` para cada 'AAAA-MM' que já existe no banco */
  mesIds: Map<string, string>;
}

// ---------- Conversões ----------

/** '17/12/2026' → '2026-12-17' (formato de data do banco) */
export function dataIso(br: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br.trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** '2026-12-17' → '17/12/2026' */
export function dataBr(iso: string | null): string {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

const hojeIso = () => dataIso(new Date().toLocaleDateString('pt-BR'))!;

const DIVISAO_DO_SPLIT = (v: SplitValor | undefined): Divisao | null =>
  v === undefined ? null : v === 'felipe' ? 'so_leitor' : v ? 'dividir' : 'nenhum';

const SPLIT_DA_DIVISAO: Record<Divisao, SplitValor> = {
  dividir: true,
  nenhum: false,
  so_leitor: 'felipe',
};

const ehCategoria = (c: string | null): c is CategoriaId => CATEGORIAS.some((x) => x.id === c);

/** O Supabase devolve erros como objetos com `message`; nem sempre são Error. */
export function mensagemDe(e: unknown): string {
  if (typeof e === 'object' && e !== null && 'message' in e) return String(e.message);
  return String(e);
}

// ---------- Leitura ----------

/**
 * O Supabase devolve no máximo 1000 linhas por pedido. Os lançamentos passam
 * disso depois de alguns meses, então lemos em lotes até acabar.
 */
async function todas<T>(
  pedir: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const LOTE = 1000;
  const linhas: T[] = [];
  for (let de = 0; ; de += LOTE) {
    const { data, error } = await pedir(de, de + LOTE - 1);
    if (error) throw error;
    linhas.push(...(data ?? []));
    if (!data || data.length < LOTE) return linhas;
  }
}

export async function carregarDaNuvem(
  sb: Db,
  casaId: string,
): Promise<{ estado: Estado; contexto: Contexto }> {
  const [meses, lancamentos, contas, regras, acertos, recebimentos] = await Promise.all([
    todas((de, ate) =>
      sb.from('meses').select('*').eq('casa_id', casaId).order('ym').range(de, ate),
    ),
    todas((de, ate) =>
      sb
        .from('lancamentos')
        .select('mes_id, ordem, data, descricao, valor, parcela, dica_banco')
        .eq('casa_id', casaId)
        .order('mes_id')
        .order('ordem')
        .range(de, ate),
    ),
    todas((de, ate) =>
      sb
        .from('contas_fixas')
        .select('*')
        .eq('casa_id', casaId)
        .order('mes_id')
        .order('ordem')
        .range(de, ate),
    ),
    todas((de, ate) =>
      sb
        .from('regras')
        .select('chave, categoria, divisao')
        .eq('casa_id', casaId)
        .order('chave')
        .range(de, ate),
    ),
    todas((de, ate) =>
      sb
        .from('acertos')
        .select('*')
        .eq('casa_id', casaId)
        .order('criado_em')
        .order('id')
        .range(de, ate),
    ),
    todas((de, ate) =>
      sb
        .from('recebimentos')
        .select('id, mes_id, data, valor, tipo')
        .eq('casa_id', casaId)
        .order('data')
        .order('criado_em')
        .range(de, ate),
    ),
  ]);

  // lançamentos e contas agrupados pelo mês
  const txPorMes = new Map<string, Tx[]>();
  for (const l of lancamentos) {
    const lista = txPorMes.get(l.mes_id) ?? [];
    lista.push({
      date: l.data ?? '',
      desc: l.descricao,
      value: Number(l.valor),
      parcela: l.parcela ?? '',
      hint: l.dica_banco ?? '',
    });
    txPorMes.set(l.mes_id, lista);
  }
  const contasPorMes = new Map<string, Conta[]>();
  for (const c of contas) {
    const lista = contasPorMes.get(c.mes_id) ?? [];
    lista.push({ id: c.id, nome: c.nome, valor: Number(c.valor), dividir: c.dividir, dia: c.dia });
    contasPorMes.set(c.mes_id, lista);
  }
  const recebidosPorMes = new Map<string, Recebimento[]>();
  for (const r of recebimentos) {
    const lista = recebidosPorMes.get(r.mes_id) ?? [];
    lista.push({ id: r.id, data: dataBr(r.data), valor: Number(r.valor), tipo: r.tipo });
    recebidosPorMes.set(r.mes_id, lista);
  }

  const estado: Estado = { meses: {}, learned: {}, splitL: {}, deve: [] };
  const mesIds = new Map<string, string>();

  for (const m of meses) {
    mesIds.set(m.ym, m.id);
    const tx = txPorMes.get(m.id) ?? [];
    const temFatura = tx.length > 0 || m.fatura_arquivo !== null;
    estado.meses[m.ym] = {
      // existir no banco = estar salvo (aparece no histórico)
      saved: true,
      contas: contasPorMes.get(m.id) ?? [],
      fatura: temFatura
        ? {
            tx,
            total: m.fatura_total === null ? null : Number(m.fatura_total),
            venc: dataBr(m.fatura_vencimento),
            arquivo: m.fatura_arquivo ?? '',
          }
        : null,
      recebidos: recebidosPorMes.get(m.id) ?? [],
    };
  }

  for (const r of regras) {
    if (ehCategoria(r.categoria)) estado.learned[r.chave] = r.categoria;
    if (r.divisao) estado.splitL[r.chave] = SPLIT_DA_DIVISAO[r.divisao];
  }

  estado.deve = acertos.map((a) => ({
    id: a.id,
    desc: a.descricao,
    valor: Number(a.valor),
    data: dataBr(a.criado_em),
    pago: a.devolvido_em !== null,
    pagoEm: dataBr(a.devolvido_em),
  }));

  return { estado, contexto: { casaId, mesIds } };
}

// ---------- Escrita ----------

/** Garante que o mês existe no banco e devolve o id dele. */
async function garantirMes(sb: Db, ctx: Contexto, ym: string): Promise<string> {
  const conhecido = ctx.mesIds.get(ym);
  if (conhecido) return conhecido;
  // upsert: cria o mês ou, se outro aparelho já criou, só devolve o id
  const { data, error } = await sb
    .from('meses')
    .upsert({ casa_id: ctx.casaId, ym }, { onConflict: 'casa_id,ym' })
    .select('id')
    .single();
  if (error) throw error;
  ctx.mesIds.set(ym, data.id);
  return data.id;
}

async function gravarFatura(sb: Db, ctx: Contexto, ym: string, f: FaturaSalva) {
  // salvar_fatura (função no banco) troca o mês e os lançamentos de uma vez só:
  // se algo falhar no meio, nada muda.
  const { data, error } = await sb.rpc('salvar_fatura', {
    p_casa_id: ctx.casaId,
    p_ym: ym,
    // os tipos gerados não sabem que estes três aceitam null; o banco aceita
    p_total: f.total as number,
    p_vencimento: dataIso(f.venc) as string,
    p_arquivo: (f.arquivo || null) as string,
    p_lancamentos: f.tx.map((t, i) => ({
      ordem: i,
      data: t.date || null,
      descricao: t.desc.slice(0, 200),
      valor: t.value,
      parcela: t.parcela || null,
      dica_banco: t.hint || null,
      cidade: null,
    })),
  });
  if (error) throw error;
  ctx.mesIds.set(ym, data);
}

async function removerFatura(sb: Db, ctx: Contexto, ym: string) {
  const { error } = await sb.rpc('remover_fatura', { p_casa_id: ctx.casaId, p_ym: ym });
  if (error) throw error;
}

/** Itens novos ou alterados (inclusive de posição) e ids que sumiram. */
function diferencaPorId<T extends { id: string }>(antes: readonly T[], depois: readonly T[]) {
  const posicaoAntes = new Map(antes.map((x, i) => [x.id, { x, i }]));
  const idsDepois = new Set(depois.map((x) => x.id));
  return {
    gravar: depois
      .map((x, i) => ({ x, i }))
      .filter(({ x, i }) => {
        const a = posicaoAntes.get(x.id);
        // as telas criam um objeto novo só para o item que mudou
        return !a || a.i !== i || a.x !== x;
      }),
    apagar: antes.filter((x) => !idsDepois.has(x.id)).map((x) => x.id),
  };
}

async function gravarContas(
  sb: Db,
  ctx: Contexto,
  ym: string,
  antes: readonly Conta[],
  depois: readonly Conta[],
) {
  const { gravar, apagar } = diferencaPorId(antes, depois);
  if (apagar.length) {
    const { error } = await sb.from('contas_fixas').delete().in('id', apagar);
    if (error) throw error;
  }
  if (gravar.length) {
    const mesId = await garantirMes(sb, ctx, ym);
    const { error } = await sb.from('contas_fixas').upsert(
      gravar.map(({ x, i }) => ({
        id: x.id,
        casa_id: ctx.casaId,
        mes_id: mesId,
        ordem: i,
        nome: x.nome,
        valor: x.valor,
        dia: x.dia,
        dividir: x.dividir,
      })),
    );
    if (error) throw error;
  }
}

async function gravarRecebidos(
  sb: Db,
  ctx: Contexto,
  ym: string,
  antes: readonly Recebimento[],
  depois: readonly Recebimento[],
) {
  const { gravar, apagar } = diferencaPorId(antes, depois);
  if (apagar.length) {
    const { error } = await sb.from('recebimentos').delete().in('id', apagar);
    if (error) throw error;
  }
  if (gravar.length) {
    const mesId = await garantirMes(sb, ctx, ym);
    const { error } = await sb.from('recebimentos').upsert(
      gravar.map(({ x }) => ({
        id: x.id,
        casa_id: ctx.casaId,
        mes_id: mesId,
        data: dataIso(x.data) ?? hojeIso(),
        valor: x.valor,
        tipo: x.tipo,
      })),
    );
    if (error) throw error;
  }
}

async function gravarMes(sb: Db, ctx: Contexto, ym: string, antes: Mes | undefined, depois: Mes) {
  // mês novo: cria a linha mesmo sem fatura nem contas, para entrar no histórico
  if (!antes) await garantirMes(sb, ctx, ym);

  if (antes?.fatura !== depois.fatura) {
    if (depois.fatura) await gravarFatura(sb, ctx, ym, depois.fatura);
    else if (antes?.fatura) await removerFatura(sb, ctx, ym);
  }
  if (antes?.contas !== depois.contas) {
    await gravarContas(sb, ctx, ym, antes?.contas ?? [], depois.contas);
  }
  if (antes?.recebidos !== depois.recebidos) {
    await gravarRecebidos(sb, ctx, ym, antes?.recebidos ?? [], depois.recebidos);
  }
}

async function gravarRegras(sb: Db, ctx: Contexto, antes: Estado, depois: Estado) {
  const chaves = new Set([
    ...Object.keys(antes.learned),
    ...Object.keys(antes.splitL),
    ...Object.keys(depois.learned),
    ...Object.keys(depois.splitL),
  ]);
  const agora = new Date().toISOString();
  const gravar = [];
  const apagar = [];
  for (const chave of chaves) {
    const cat = depois.learned[chave] ?? null;
    const div = DIVISAO_DO_SPLIT(depois.splitL[chave]);
    if (cat === (antes.learned[chave] ?? null) && div === DIVISAO_DO_SPLIT(antes.splitL[chave]))
      continue;
    if (cat === null && div === null) apagar.push(chave);
    else
      gravar.push({
        casa_id: ctx.casaId,
        chave,
        categoria: cat,
        divisao: div,
        atualizado_em: agora,
      });
  }
  // "Esquecer escolhas" pode apagar muitas de uma vez: vai em lotes para a URL não ficar enorme
  for (let i = 0; i < apagar.length; i += 50) {
    const { error } = await sb
      .from('regras')
      .delete()
      .eq('casa_id', ctx.casaId)
      .in('chave', apagar.slice(i, i + 50));
    if (error) throw error;
  }
  if (gravar.length) {
    const { error } = await sb.from('regras').upsert(gravar, { onConflict: 'casa_id,chave' });
    if (error) throw error;
  }
}

async function gravarAcertos(sb: Db, ctx: Contexto, antes: Deve[], depois: Deve[]) {
  const { gravar, apagar } = diferencaPorId(antes, depois);
  if (apagar.length) {
    const { error } = await sb.from('acertos').delete().in('id', apagar);
    if (error) throw error;
  }
  if (gravar.length) {
    const { error } = await sb.from('acertos').upsert(
      gravar.map(({ x }) => ({
        id: x.id,
        casa_id: ctx.casaId,
        descricao: x.desc,
        valor: x.valor,
        criado_em: dataIso(x.data) ?? hojeIso(),
        devolvido_em: x.pago ? (dataIso(x.pagoEm) ?? hojeIso()) : null,
      })),
    );
    if (error) throw error;
  }
}

/** Grava no banco tudo o que mudou entre `antes` e `depois`. */
export async function enviarDiferencas(sb: Db, ctx: Contexto, antes: Estado, depois: Estado) {
  if (antes.meses !== depois.meses) {
    for (const [ym, mes] of Object.entries(depois.meses)) {
      if (antes.meses[ym] !== mes) await gravarMes(sb, ctx, ym, antes.meses[ym], mes);
    }
  }
  if (antes.learned !== depois.learned || antes.splitL !== depois.splitL) {
    await gravarRegras(sb, ctx, antes, depois);
  }
  if (antes.deve !== depois.deve) await gravarAcertos(sb, ctx, antes.deve, depois.deve);
}
