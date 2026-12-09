-- =============================================================================
-- Metadinha: quem pode ler e escrever
--
-- Duas camadas, como numa portaria:
--   1. GRANT (a porta): o papel "authenticated" (qualquer pessoa logada) pode
--      usar a tabela pela API? O papel "anon" (não logado) não recebe nada.
--   2. RLS (o porteiro): de cada linha, quem pode ver e mexer.
--      Com RLS ligada e nenhuma policy, ninguém vê nada. Cada policy abre
--      uma passagem específica.
--
-- Regra geral: membros da casa leem; só a dona escreve.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Funções auxiliares, num schema "private" que a API não expõe
--
-- security definer: a função roda com a permissão de quem a criou (o dono do
-- banco), não de quem chamou. Precisamos disso porque a policy de "membros"
-- consulta a própria "membros": sem security definer, essa consulta passaria de
-- novo pela RLS, que consultaria de novo... recursão infinita.
--
-- set search_path = '': obriga a escrever public.membros por extenso. Evita
-- que alguém crie uma tabela "membros" falsa em outro schema e engane a função.
-- -----------------------------------------------------------------------------

create schema private;

create function private.eh_membro(p_casa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros m
    where m.casa_id = p_casa_id
      and m.user_id = (select auth.uid())
  );
$$;

create function private.eh_dona(p_casa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros m
    where m.casa_id = p_casa_id
      and m.user_id = (select auth.uid())
      and m.papel = 'dona'
  );
$$;

-- Por padrão o Postgres deixa QUALQUER papel executar uma função nova.
-- Tiramos de todos e devolvemos só para quem está logado.
revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.eh_membro(uuid), private.eh_dona(uuid) to authenticated;


-- -----------------------------------------------------------------------------
-- Camada 1: GRANT
-- (o projeto foi criado com "Grant API access to new tables" desligado,
-- então nada fica exposto sem estar escrito aqui)
-- -----------------------------------------------------------------------------

revoke all on all tables in schema public from anon;

-- casas e membros não têm INSERT: só nascem pelas funções criar_casa e
-- aceitar_convite, lá embaixo.
grant select, update         on public.casas    to authenticated;
grant select, update, delete on public.membros  to authenticated;
grant select, insert, delete on public.convites to authenticated;

grant select, insert, update, delete on
  public.meses,
  public.lancamentos,
  public.contas_fixas,
  public.pagamentos,
  public.regras,
  public.acertos
to authenticated;


-- -----------------------------------------------------------------------------
-- Camada 2: RLS
-- using      → quais linhas existentes a pessoa enxerga ou pode mexer
-- with check → se a linha nova (ou como ela fica depois do update) é permitida
-- -----------------------------------------------------------------------------

alter table public.casas        enable row level security;
alter table public.membros      enable row level security;
alter table public.convites     enable row level security;
alter table public.meses        enable row level security;
alter table public.lancamentos  enable row level security;
alter table public.contas_fixas enable row level security;
alter table public.pagamentos   enable row level security;
alter table public.regras       enable row level security;
alter table public.acertos      enable row level security;

-- casas ---------------------------------------------------------------------
create policy "membros veem a casa" on public.casas
  for select to authenticated
  using (private.eh_membro(id));

create policy "dona renomeia a casa" on public.casas
  for update to authenticated
  using (private.eh_dona(id))
  with check (private.eh_dona(id));

-- membros -------------------------------------------------------------------
create policy "membros veem os membros da casa" on public.membros
  for select to authenticated
  using (private.eh_membro(casa_id));

-- a dona pode corrigir o nome de exibição de qualquer membro
create policy "dona altera membros" on public.membros
  for update to authenticated
  using (private.eh_dona(casa_id))
  with check (private.eh_dona(casa_id));

-- a dona pode tirar um leitor, mas não a si mesma
create policy "dona remove leitores" on public.membros
  for delete to authenticated
  using (private.eh_dona(casa_id) and papel = 'leitor');

-- Impede trocar papel, casa ou usuário num UPDATE: a policy acima deixa a
-- dona alterar a linha, este gatilho limita O QUE pode mudar (só o nome).
create function private.membros_so_nome_muda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.casa_id <> old.casa_id or new.user_id <> old.user_id or new.papel <> old.papel then
    raise exception 'Só o nome do membro pode ser alterado';
  end if;
  return new;
end;
$$;

create trigger membros_so_nome_muda
  before update on public.membros
  for each row execute function private.membros_so_nome_muda();

-- convites ------------------------------------------------------------------
-- só a dona vê os convites (o leitor não precisa ver e-mails)
create policy "dona ve convites" on public.convites
  for select to authenticated
  using (private.eh_dona(casa_id));

create policy "dona cria convites" on public.convites
  for insert to authenticated
  with check (private.eh_dona(casa_id) and aceito_em is null and aceito_por is null);

create policy "dona apaga convites" on public.convites
  for delete to authenticated
  using (private.eh_dona(casa_id));

-- tabelas de dados: membros leem, dona escreve -------------------------------
-- As mesmas 4 policies em 6 tabelas: um laço gera todas, em vez de repetir
-- 24 blocos iguais. format('%I', ...) escreve o nome da tabela com segurança.
do $$
declare
  t text;
begin
  foreach t in array array['meses', 'lancamentos', 'contas_fixas', 'pagamentos', 'regras', 'acertos']
  loop
    execute format(
      'create policy "membros leem" on public.%I for select to authenticated
         using (private.eh_membro(casa_id))', t);
    execute format(
      'create policy "dona insere" on public.%I for insert to authenticated
         with check (private.eh_dona(casa_id))', t);
    execute format(
      'create policy "dona altera" on public.%I for update to authenticated
         using (private.eh_dona(casa_id)) with check (private.eh_dona(casa_id))', t);
    execute format(
      'create policy "dona apaga" on public.%I for delete to authenticated
         using (private.eh_dona(casa_id))', t);
  end loop;
end;
$$;


-- -----------------------------------------------------------------------------
-- Funções chamadas pelo app (RPC)
--
-- Ficam no schema public para a API expô-las: o app chama com
-- supabase.rpc('criar_casa', { ... }). São security definer porque fazem o que
-- a RLS não deixaria (criar a casa e o primeiro membro), mas cada uma confere
-- tudo antes de agir.
-- -----------------------------------------------------------------------------

-- Cria a casa e coloca quem chamou como dona, numa operação só.
create function public.criar_casa(p_nome_casa text, p_meu_nome text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_casa_id uuid;
begin
  if v_uid is null then
    raise exception 'É preciso estar logada';
  end if;

  if exists (select 1 from public.membros where user_id = v_uid) then
    raise exception 'Você já participa de uma casa';
  end if;

  insert into public.casas (nome)
  values (trim(p_nome_casa))
  returning id into v_casa_id;

  insert into public.membros (casa_id, user_id, papel, nome)
  values (v_casa_id, v_uid, 'dona', trim(p_meu_nome));

  return v_casa_id;
end;
$$;

-- Chamada logo depois do login. Se existe um convite pendente para o e-mail
-- de quem entrou, vira membro como leitor. Devolve a casa da pessoa (ou null).
create function public.aceitar_convite()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_casa_id uuid;
  v_convite public.convites;
begin
  if v_uid is null then
    raise exception 'É preciso estar logado';
  end if;

  -- já é membro de alguma casa? só devolve qual
  select casa_id into v_casa_id from public.membros where user_id = v_uid;
  if v_casa_id is not null then
    return v_casa_id;
  end if;

  -- o e-mail vem do cadastro do Auth (confirmado pelo login),
  -- não de um parâmetro: ninguém consegue fingir ser outra pessoa
  select lower(email) into v_email from auth.users where id = v_uid;

  -- "for update" trava o convite até o fim da transação: se a função rodar
  -- duas vezes ao mesmo tempo, o convite não é aceito em dobro
  select * into v_convite
  from public.convites
  where email = v_email and aceito_em is null
  order by criado_em
  limit 1
  for update;

  if not found then
    return null;
  end if;

  insert into public.membros (casa_id, user_id, papel, nome)
  values (v_convite.casa_id, v_uid, v_convite.papel, v_convite.nome);

  update public.convites
  set aceito_em = now(), aceito_por = v_uid
  where id = v_convite.id;

  return v_convite.casa_id;
end;
$$;

revoke execute on function public.criar_casa(text, text), public.aceitar_convite() from public, anon;
grant execute on function public.criar_casa(text, text), public.aceitar_convite() to authenticated;
