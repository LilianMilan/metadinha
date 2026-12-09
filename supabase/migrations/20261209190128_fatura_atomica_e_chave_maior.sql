-- =============================================================================
-- Metadinha: fatura gravada numa operação só + chave de regra maior
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Chave das regras: até 300 caracteres
--
-- A chave das compras parceladas inclui a descrição inteira, a data e o total
-- de parcelas ("MERCADOLIVRE*M · 11/09 · 4x"), e pode passar de 100.
-- -----------------------------------------------------------------------------

alter table public.regras drop constraint regras_chave_check;
alter table public.regras
  add constraint regras_chave_check check (char_length(chave) between 1 and 300);


-- -----------------------------------------------------------------------------
-- 2. salvar_fatura: troca a fatura de um mês de uma vez
--
-- Trocar a fatura = gravar total/vencimento no mês, apagar os lançamentos
-- antigos e inserir os novos. Uma função no banco roda tudo numa TRANSAÇÃO:
-- se algo falhar no meio (ex.: internet cai), nada é gravado e a fatura antiga
-- continua lá.
--
-- security invoker (o padrão): a função roda com as permissões de QUEM CHAMOU.
-- A RLS continua valendo, então só a dona consegue; para o leitor, o insert
-- no mês é recusado.
-- -----------------------------------------------------------------------------

create function public.salvar_fatura(
  p_casa_id     uuid,
  p_ym          text,
  p_total       numeric,
  p_vencimento  date,
  p_arquivo     text,
  -- lista de lançamentos em JSON:
  -- [{ "ordem": 1, "data": "07/11", "descricao": "...", "valor": 19.94,
  --    "parcela": null, "dica_banco": "VEICULOS", "cidade": "SAO PAULO" }, ...]
  p_lancamentos jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_mes_id uuid;
begin
  -- cria o mês se não existir; se existir, atualiza os dados da fatura
  insert into public.meses (casa_id, ym, fatura_total, fatura_vencimento, fatura_arquivo)
  values (p_casa_id, p_ym, p_total, p_vencimento, p_arquivo)
  on conflict (casa_id, ym) do update
    set fatura_total = excluded.fatura_total,
        fatura_vencimento = excluded.fatura_vencimento,
        fatura_arquivo = excluded.fatura_arquivo
  returning id into v_mes_id;

  delete from public.lancamentos where mes_id = v_mes_id;

  -- jsonb_to_recordset transforma a lista JSON em linhas de uma tabela
  insert into public.lancamentos
    (casa_id, mes_id, ordem, data, descricao, valor, parcela, dica_banco, cidade)
  select p_casa_id, v_mes_id, x.ordem, x.data, x.descricao, x.valor, x.parcela, x.dica_banco, x.cidade
  from jsonb_to_recordset(p_lancamentos) as x(
    ordem integer, data text, descricao text, valor numeric,
    parcela text, dica_banco text, cidade text
  );

  return v_mes_id;
end;
$$;

-- remover_fatura: tira a fatura do mês (o mês e as contas fixas continuam)
create function public.remover_fatura(p_casa_id uuid, p_ym text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_mes_id uuid;
begin
  select id into v_mes_id from public.meses where casa_id = p_casa_id and ym = p_ym;
  if v_mes_id is null then
    return;
  end if;
  delete from public.lancamentos where mes_id = v_mes_id;
  update public.meses
    set fatura_total = null, fatura_vencimento = null, fatura_arquivo = null
    where id = v_mes_id;
end;
$$;

revoke execute on function
  public.salvar_fatura(uuid, text, numeric, date, text, jsonb),
  public.remover_fatura(uuid, text)
from public, anon;
grant execute on function
  public.salvar_fatura(uuid, text, numeric, date, text, jsonb),
  public.remover_fatura(uuid, text)
to authenticated;
