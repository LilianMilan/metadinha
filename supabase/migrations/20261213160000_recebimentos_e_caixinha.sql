-- =============================================================================
-- Dinheiro que o leitor entrega à dona, e a caixinha.
--
-- Cada linha é um movimento de dinheiro num mês do plano:
--   contas   → o leitor pagou a parte dele nas contas (abate o previsto do mês)
--   caixinha → o leitor deu dinheiro para guardar na caixinha do banco
--   retirada → vocês tiraram dinheiro da caixinha
--   me_deve  → parte do que ele deu foi usada para devolver adiantamentos
--              ("Fulano me deve"); fica separada para não contar duas vezes
--
-- Substitui a tabela `pagamentos`, que foi criada no começo e nunca foi usada.
-- =============================================================================

drop table public.pagamentos;

create type public.tipo_movimento as enum ('contas', 'caixinha', 'retirada', 'me_deve');

create table public.recebimentos (
  id        uuid primary key default gen_random_uuid(),
  casa_id   uuid not null,
  -- mês do plano a que o dinheiro pertence (o plano vai do dia 15 ao dia 14 seguinte)
  mes_id    uuid not null,
  data      date not null default current_date,
  valor     numeric(12, 2) not null check (valor > 0),
  tipo      public.tipo_movimento not null default 'contas',
  obs       text check (char_length(obs) <= 80),
  criado_em timestamptz not null default now(),
  foreign key (mes_id, casa_id) references public.meses (id, casa_id) on delete cascade
);
create index recebimentos_casa_id on public.recebimentos (casa_id);
create index recebimentos_mes_id on public.recebimentos (mes_id);

-- Mesmas regras das outras tabelas de dados: membros leem, só a dona escreve.
grant select, insert, update, delete on public.recebimentos to authenticated;
alter table public.recebimentos enable row level security;

create policy "membros leem" on public.recebimentos for select to authenticated
  using (private.eh_membro(casa_id));
create policy "dona insere" on public.recebimentos for insert to authenticated
  with check (private.eh_dona(casa_id));
create policy "dona altera" on public.recebimentos for update to authenticated
  using (private.eh_dona(casa_id)) with check (private.eh_dona(casa_id));
create policy "dona apaga" on public.recebimentos for delete to authenticated
  using (private.eh_dona(casa_id));
