-- =============================================================================
-- Metadinha: schema inicial
--
-- Só as tabelas e as regras de integridade (o que é um dado válido).
-- Quem pode ler e escrever (RLS) fica na migration seguinte.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------

-- Papel de cada pessoa na casa.
create type public.papel as enum ('dona', 'leitor');

-- Como um lançamento é dividido:
--   dividir   → o leitor paga 50%
--   so_leitor → o leitor paga 100%
--   nenhum    → é só da dona
create type public.divisao as enum ('dividir', 'so_leitor', 'nenhum');


-- -----------------------------------------------------------------------------
-- casas e membros
-- -----------------------------------------------------------------------------

create table public.casas (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null check (char_length(nome) between 1 and 60),
  criado_em timestamptz not null default now()
);

create table public.membros (
  casa_id   uuid not null references public.casas (id) on delete cascade,
  -- auth.users é a tabela de usuários do Supabase Auth (quem fez login)
  user_id   uuid not null references auth.users (id) on delete cascade,
  papel     public.papel not null,
  -- nome de exibição ("Felipe"): vem do banco, nunca fixo no código
  nome      text not null check (char_length(nome) between 1 and 40),
  criado_em timestamptz not null default now(),
  primary key (casa_id, user_id),
  -- cada pessoa participa de no máximo uma casa
  unique (user_id)
);

-- No máximo uma dona por casa. É um "índice parcial": a regra de unicidade
-- só vale para as linhas onde papel = 'dona'.
create unique index membros_uma_dona_por_casa
  on public.membros (casa_id) where papel = 'dona';


-- -----------------------------------------------------------------------------
-- convites
-- -----------------------------------------------------------------------------

create table public.convites (
  id         uuid primary key default gen_random_uuid(),
  casa_id    uuid not null references public.casas (id) on delete cascade,
  -- guardado sempre em minúsculas, para comparar com o e-mail do login
  email      text not null check (email = lower(email) and email like '%_@_%._%'),
  -- só dá para convidar leitores; a dona é quem cria a casa
  papel      public.papel not null default 'leitor' check (papel = 'leitor'),
  nome       text not null check (char_length(nome) between 1 and 40),
  criado_em  timestamptz not null default now(),
  aceito_em  timestamptz,
  aceito_por uuid references auth.users (id) on delete set null
);

-- Um convite pendente por e-mail em cada casa (aceitos não contam).
create unique index convites_um_pendente_por_email
  on public.convites (casa_id, email) where aceito_em is null;


-- -----------------------------------------------------------------------------
-- meses
-- -----------------------------------------------------------------------------

create table public.meses (
  id                uuid primary key default gen_random_uuid(),
  casa_id           uuid not null references public.casas (id) on delete cascade,
  -- 'AAAA-MM'. A fatura entra no mês do vencimento (vence 17/12 → '2026-12').
  ym                text not null check (ym ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  -- numeric e nunca float: float erra centavos (0.1 + 0.2 = 0.30000000000000004)
  fatura_total      numeric(12, 2),
  fatura_vencimento date,
  -- só o NOME do arquivo, para referência. O PDF nunca sai do aparelho.
  fatura_arquivo    text,
  criado_em         timestamptz not null default now(),
  unique (casa_id, ym),
  -- necessário para as tabelas filhas apontarem para (id, casa_id), ver abaixo
  unique (id, casa_id)
);


-- -----------------------------------------------------------------------------
-- Tabelas de cada mês
--
-- Todas guardam casa_id, mesmo já tendo mes_id. É uma repetição de propósito:
-- a regra de acesso (RLS) vira "é membro desta casa?", sem join com meses.
--
-- A chave estrangeira composta (mes_id, casa_id) → meses (id, casa_id) garante
-- que o casa_id da linha é o mesmo do mês. Sem ela, daria para gravar um
-- lançamento num mês da casa A dizendo que é da casa B.
-- -----------------------------------------------------------------------------

create table public.lancamentos (
  id          uuid primary key default gen_random_uuid(),
  casa_id     uuid not null,
  mes_id      uuid not null,
  -- posição na fatura, para manter a ordem original
  ordem       integer not null,
  -- 'DD/MM' como vem no PDF (o ano não aparece; o repasse de IOF não tem data)
  data        text check (data ~ '^[0-9]{2}/[0-9]{2}$'),
  descricao   text not null check (char_length(descricao) between 1 and 200),
  -- negativo = estorno
  valor       numeric(12, 2) not null,
  -- parcela 'NN/NN' das compras parceladas
  parcela     text check (parcela ~ '^[0-9]{2}/[0-9]{2}$'),
  -- categoria que o banco informa na linha de baixo (ex.: 'VEICULOS')
  dica_banco  text,
  cidade      text,
  foreign key (mes_id, casa_id) references public.meses (id, casa_id) on delete cascade,
  unique (mes_id, ordem)
);

create table public.contas_fixas (
  id      uuid primary key default gen_random_uuid(),
  casa_id uuid not null,
  mes_id  uuid not null,
  ordem   integer not null default 0,
  nome    text not null check (char_length(nome) between 1 and 60),
  valor   numeric(12, 2) not null default 0 check (valor >= 0),
  -- dia do vencimento; vazio = ainda não definido (entra no dia 30)
  dia     smallint check (dia between 1 and 31),
  dividir boolean not null default true,
  foreign key (mes_id, casa_id) references public.meses (id, casa_id) on delete cascade
);
create index contas_fixas_mes_id on public.contas_fixas (mes_id);

create table public.pagamentos (
  id             uuid primary key default gen_random_uuid(),
  casa_id        uuid not null,
  mes_id         uuid not null,
  dia            smallint not null check (dia in (15, 30)),
  valor_previsto numeric(12, 2) not null check (valor_previsto >= 0),
  -- preenchido quando a dona marca "recebido"
  recebido_em    date,
  foreign key (mes_id, casa_id) references public.meses (id, casa_id) on delete cascade,
  unique (mes_id, dia)
);


-- -----------------------------------------------------------------------------
-- Tabelas da casa (não dependem do mês)
-- -----------------------------------------------------------------------------

-- Escolhas aprendidas por "chave" (as duas primeiras palavras da descrição).
-- Valem para todas as faturas, inclusive as próximas.
create table public.regras (
  id            uuid primary key default gen_random_uuid(),
  casa_id       uuid not null references public.casas (id) on delete cascade,
  chave         text not null check (char_length(chave) between 1 and 100),
  categoria     text check (categoria in (
                  'mercado', 'delivery', 'transporte', 'assinaturas', 'anuncios',
                  'parceladas', 'compras', 'beleza', 'juros', 'outros')),
  divisao       public.divisao,
  atualizado_em timestamptz not null default now(),
  unique (casa_id, chave),
  -- uma regra sem categoria e sem divisão não diz nada
  check (categoria is not null or divisao is not null)
);

-- "Fulano me deve": valores que a dona adiantou pela parte do leitor.
create table public.acertos (
  id           uuid primary key default gen_random_uuid(),
  casa_id      uuid not null references public.casas (id) on delete cascade,
  descricao    text not null check (char_length(descricao) between 1 and 80),
  valor        numeric(12, 2) not null check (valor > 0),
  criado_em    date not null default current_date,
  devolvido_em date,
  check (devolvido_em is null or devolvido_em >= criado_em)
);
create index acertos_casa_id on public.acertos (casa_id);
