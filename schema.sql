-- ============================================================
-- SOUZA BARBER SHOP — ESQUEMA DO BANCO (SUPABASE / POSTGRESQL)
-- Execute este arquivo no SQL Editor do Supabase.
-- Ele cria as tabelas, protege os dados e libera apenas as
-- funções usadas pelo site.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Chave do Gmail: ignora pontos e maiúsculas.
-- Ex.: luis.teste@gmail.com -> luisteste@gmail.com
-- ------------------------------------------------------------
create or replace function public.chave_email(p_email text)
returns text
language sql
immutable
as $$
  select case
    when p_email is null or position('@' in p_email) = 0 then null
    else replace(lower(split_part(trim(p_email), '@', 1)), '.', '')
         || '@' || lower(split_part(trim(p_email), '@', 2))
  end;
$$;

-- ------------------------------------------------------------
-- 1) CADASTROS
-- ------------------------------------------------------------
create table if not exists public.cadastros (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null,
  email text not null,
  email_chave text not null,
  senha_hash text not null,
  senha_sal text not null,
  origem text not null default 'site'
);

comment on table public.cadastros is
  'Cada cadastro feito no site. A senha é gravada somente como hash + sal.';

create unique index if not exists cadastros_email_chave_uidx
  on public.cadastros (email_chave);
create index if not exists cadastros_criado_em_idx
  on public.cadastros (criado_em desc);

-- ------------------------------------------------------------
-- 2) LOGINS / LOGOUTS
-- ------------------------------------------------------------
create table if not exists public.logins (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  nome text,
  email text,
  email_chave text,
  tipo text not null default 'login'
    check (tipo in ('login', 'logout', 'cadastro')),
  user_agent text
);

comment on table public.logins is
  'Histórico de entradas, saídas e cadastros realizados no site.';

create index if not exists logins_criado_em_idx
  on public.logins (criado_em desc);
create index if not exists logins_email_chave_idx
  on public.logins (email_chave);

-- ------------------------------------------------------------
-- 3) AGENDAMENTOS
-- ------------------------------------------------------------
create table if not exists public.agendamentos (
  id text primary key,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  nome text not null,
  celular text,
  email_conta text,
  email_chave text,
  servico text not null,
  data date not null,
  horario time not null,
  duracao_min integer not null default 30
    check (duracao_min between 5 and 240),
  status text not null default 'pendente'
    check (status in ('pendente', 'aceito', 'recusado', 'concluido'))
);

comment on table public.agendamentos is
  'Cada pedido de agendamento, com status atualizado pelo painel.';

create index if not exists agendamentos_data_idx
  on public.agendamentos (data, horario);
create index if not exists agendamentos_email_chave_idx
  on public.agendamentos (email_chave);
create index if not exists agendamentos_status_idx
  on public.agendamentos (status);

-- ------------------------------------------------------------
-- 4) SERVIÇOS
-- ------------------------------------------------------------
create table if not exists public.servicos (
  id bigint generated always as identity primary key,
  nome text not null,
  nome_chave text not null unique,
  duracao_min integer not null default 30
    check (duracao_min between 5 and 240),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.servicos is
  'Serviços disponíveis, duração em minutos e se estão ativos.';

-- ------------------------------------------------------------
-- 5) FUNCIONAMENTO POR DIA
-- ------------------------------------------------------------
create table if not exists public.funcionamento (
  data date primary key,
  aberto boolean not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.funcionamento is
  'Status da barbearia em cada dia: aberto ou fechado.';

create table if not exists public.status_site (
  id boolean primary key default true check (id),
  aberto boolean not null default false,
  atualizado_em timestamptz not null default now()
);

insert into public.status_site (id, aberto)
values (
  true,
  coalesce((select aberto from public.funcionamento order by data desc limit 1), false)
)
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- 6) GALERIA PÚBLICA
-- ------------------------------------------------------------
create table if not exists public.galeria (
  id text primary key default gen_random_uuid()::text,
  nome text not null,
  src text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.galeria is
  'Imagens publicadas no carrossel do site.';

-- ============================================================
-- FUNÇÕES USADAS PELO SITE
-- ============================================================

-- Cadastro (idempotente: não duplica o mesmo Gmail)
create or replace function public.registrar_cadastro(
  p_nome text,
  p_email text,
  p_senha_hash text,
  p_senha_sal text,
  p_criado_em timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(trim(p_email));
  v_chave text := public.chave_email(p_email);
begin
  if v_email is null or v_email = '' or position('@' in v_email) = 0 then
    raise exception 'E-mail inválido.';
  end if;
  if p_nome is null or trim(p_nome) = '' then
    raise exception 'Nome obrigatório.';
  end if;

  insert into public.cadastros
    (criado_em, nome, email, email_chave, senha_hash, senha_sal)
  values
    (coalesce(p_criado_em, now()), trim(p_nome), v_email, v_chave,
     p_senha_hash, p_senha_sal)
  on conflict (email_chave) do nothing;
end;
$$;

-- Login, logout ou cadastro
create or replace function public.registrar_login(
  p_nome text,
  p_email text,
  p_tipo text default 'login',
  p_user_agent text default null,
  p_criado_em timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tipo text := case
    when p_tipo in ('login', 'logout', 'cadastro') then p_tipo
    else 'login'
  end;
  v_email text := nullif(lower(trim(p_email)), '');
begin
  insert into public.logins
    (criado_em, nome, email, email_chave, tipo, user_agent)
  values
    (coalesce(p_criado_em, now()), nullif(trim(p_nome), ''), v_email,
     public.chave_email(v_email), v_tipo, left(p_user_agent, 500));
end;
$$;

-- Lista os agendamentos ativos para o formulário compartilhado.
-- A chave pública pode usar esta função, mas não pode ler nem alterar as tabelas.
create or replace function public.listar_agendamentos(
  p_a_partir date default current_date
)
returns jsonb
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'nome', nome,
        'celular', celular,
        'email_conta', email_conta,
        'servico', servico,
        'data', data,
        'horario', horario,
        'duracao_min', duracao_min,
        'status', status,
        'criado_em', criado_em,
        'atualizado_em', atualizado_em
      )
      order by data, horario
    ),
    '[]'::jsonb
  )
  from public.agendamentos
  where data >= coalesce(p_a_partir, current_date);
$$;

-- Cria ou atualiza um agendamento pelo ID gerado no site
create or replace function public.salvar_agendamento(
  p_id text,
  p_nome text,
  p_celular text,
  p_email_conta text,
  p_servico text,
  p_data date,
  p_horario time,
  p_duracao_min integer,
  p_status text,
  p_criado_em timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text := case
    when p_status in ('pendente', 'aceito', 'recusado', 'concluido') then p_status
    else 'pendente'
  end;
  v_duracao integer := least(240, greatest(5, coalesce(p_duracao_min, 30)));
  v_inicio integer;
  v_fim integer;
begin
  if p_id is null or trim(p_id) = '' then
    raise exception 'ID do agendamento obrigatório.';
  end if;
  if p_data is null or p_horario is null then
    raise exception 'Data e horário são obrigatórios.';
  end if;

  v_inicio := extract(hour from p_horario)::integer * 60
            + extract(minute from p_horario)::integer;
  v_fim := v_inicio + v_duracao;

  if v_status in ('pendente', 'aceito') then
    if exists (
      select 1
      from public.agendamentos existente
      where existente.id <> trim(p_id)
        and existente.data = p_data
        and existente.status in ('pendente', 'aceito')
        and v_inicio < (
          extract(hour from existente.horario)::integer * 60
          + extract(minute from existente.horario)::integer
          + existente.duracao_min
        )
        and (
          extract(hour from existente.horario)::integer * 60
          + extract(minute from existente.horario)::integer
        ) < v_fim
    ) then
      raise exception 'Este horário já está ocupado por outro agendamento.';
    end if;
  end if;

  insert into public.agendamentos
    (id, criado_em, atualizado_em, nome, celular, email_conta, email_chave,
     servico, data, horario, duracao_min, status)
  values
    (trim(p_id), coalesce(p_criado_em, now()), now(), trim(p_nome),
     nullif(trim(p_celular), ''), nullif(lower(trim(p_email_conta)), ''),
     public.chave_email(p_email_conta), trim(p_servico), p_data, p_horario,
     v_duracao, v_status)
  on conflict (id) do update set
    atualizado_em = now(),
    nome = excluded.nome,
    celular = excluded.celular,
    email_conta = excluded.email_conta,
    email_chave = excluded.email_chave,
    servico = excluded.servico,
    data = excluded.data,
    horario = excluded.horario,
    duracao_min = excluded.duracao_min,
    status = excluded.status;
end;
$$;

-- Cria ou atualiza um serviço
create or replace function public.salvar_servico(
  p_nome text,
  p_duracao_min integer default 30,
  p_ativo boolean default true
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nome text;
  v_chave text;
  v_duracao integer := least(240, greatest(5, coalesce(p_duracao_min, 30)));
begin
  v_nome := trim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  if v_nome = '' then
    raise exception 'Nome do serviço obrigatório.';
  end if;
  v_chave := lower(v_nome);

  insert into public.servicos (nome, nome_chave, duracao_min, ativo)
  values (v_nome, v_chave, v_duracao, coalesce(p_ativo, true))
  on conflict (nome_chave) do update set
    nome = excluded.nome,
    duracao_min = excluded.duracao_min,
    ativo = excluded.ativo,
    atualizado_em = now();
end;
$$;

-- Sincroniza a lista inteira: ativa os serviços enviados e
-- desativa os que saíram do painel.
create or replace function public.sincronizar_servicos(p_servicos jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  item jsonb;
  v_nome text;
  v_chave text;
  v_duracao integer;
begin
  update public.servicos
     set ativo = false, atualizado_em = now()
   where ativo = true;

  if p_servicos is null or jsonb_typeof(p_servicos) <> 'array' then
    return;
  end if;

  for item in select value from jsonb_array_elements(p_servicos)
  loop
    v_nome := trim(regexp_replace(coalesce(item->>'nome', ''), '\s+', ' ', 'g'));
    continue when v_nome = '';

    v_chave := lower(v_nome);
    v_duracao := least(240, greatest(5, coalesce((item->>'duracao_min')::integer, 30)));

    insert into public.servicos (nome, nome_chave, duracao_min, ativo)
    values (v_nome, v_chave, v_duracao, true)
    on conflict (nome_chave) do update set
      nome = excluded.nome,
      duracao_min = excluded.duracao_min,
      ativo = true,
      atualizado_em = now();
  end loop;
end;
$$;

create or replace function public.listar_servicos()
returns jsonb
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object('nome', nome, 'duracao_min', duracao_min)
      order by nome_chave
    ),
    '[]'::jsonb
  )
  from public.servicos
  where ativo = true;
$$;

create or replace function public.obter_versao_servicos()
returns text
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select md5(coalesce(
    string_agg(nome_chave || ':' || duracao_min::text || ':' || atualizado_em::text, ',' order by nome_chave),
    ''
  ))
  from public.servicos
  where ativo = true;
$$;

-- Registra o status de um dia (uma linha por data)
create or replace function public.registrar_funcionamento(
  p_data date default current_date,
  p_aberto boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.funcionamento (data, aberto)
  values (coalesce(p_data, current_date), coalesce(p_aberto, false))
  on conflict (data) do update set
    aberto = excluded.aberto,
    atualizado_em = now();

  insert into public.status_site (id, aberto)
  values (true, coalesce(p_aberto, false))
  on conflict (id) do update set
    aberto = excluded.aberto,
    atualizado_em = now();
end;
$$;

-- Retorna o último status definido no painel, mesmo em outro dia.
create or replace function public.obter_status_barbearia()
returns text
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select case when coalesce(
    (select aberto from public.status_site where id = true),
    (select aberto from public.funcionamento order by data desc limit 1),
    false
  ) then 'aberto' else 'fechado' end;
$$;

create or replace function public.listar_imagens_galeria()
returns jsonb
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'src', src) order by criado_em, id),
    '[]'::jsonb
  )
  from public.galeria;
$$;

create or replace function public.obter_versao_galeria()
returns text
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select md5(coalesce(string_agg(id || ':' || atualizado_em::text, ',' order by id), ''))
  from public.galeria;
$$;

create or replace function public.salvar_imagem_galeria(
  p_id text,
  p_nome text,
  p_src text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_id is null or trim(p_id) = '' then
    raise exception 'ID da imagem obrigatório.';
  end if;
  if p_nome is null or trim(p_nome) = '' then
    raise exception 'Nome da imagem obrigatório.';
  end if;
  if p_src is null or p_src not like 'data:image/%' then
    raise exception 'Arquivo de imagem inválido.';
  end if;

  insert into public.galeria (id, nome, src)
  values (trim(p_id), trim(p_nome), p_src)
  on conflict (id) do update set
    nome = excluded.nome,
    src = excluded.src,
    atualizado_em = now();
end;
$$;

create or replace function public.remover_imagem_galeria(p_id text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.galeria where id = p_id;
$$;

-- ============================================================
-- SEGURANÇA (RLS)
-- O site só grava pelas funções acima. Nenhuma tabela pode ser
-- lida, alterada ou apagada com a chave pública.
-- ============================================================
alter table public.cadastros enable row level security;
alter table public.logins enable row level security;
alter table public.agendamentos enable row level security;
alter table public.servicos enable row level security;
alter table public.funcionamento enable row level security;
alter table public.status_site enable row level security;
alter table public.galeria enable row level security;

revoke all on table public.cadastros from anon, authenticated;
revoke all on table public.logins from anon, authenticated;
revoke all on table public.agendamentos from anon, authenticated;
revoke all on table public.servicos from anon, authenticated;
revoke all on table public.funcionamento from anon, authenticated;
revoke all on table public.status_site from anon, authenticated;
revoke all on table public.galeria from anon, authenticated;

revoke all on function public.chave_email(text) from public;
revoke all on function public.registrar_cadastro(text, text, text, text, timestamptz) from public;
revoke all on function public.registrar_login(text, text, text, text, timestamptz) from public;
revoke all on function public.listar_agendamentos(date) from public;
revoke all on function public.salvar_agendamento(text, text, text, text, text, date, time, integer, text, timestamptz) from public;
revoke all on function public.salvar_servico(text, integer, boolean) from public;
revoke all on function public.sincronizar_servicos(jsonb) from public;
revoke all on function public.listar_servicos() from public;
revoke all on function public.obter_versao_servicos() from public;
revoke all on function public.registrar_funcionamento(date, boolean) from public;
revoke all on function public.obter_status_barbearia() from public;
revoke all on function public.listar_imagens_galeria() from public;
revoke all on function public.obter_versao_galeria() from public;
revoke all on function public.salvar_imagem_galeria(text, text, text) from public;
revoke all on function public.remover_imagem_galeria(text) from public;

grant execute on function public.registrar_cadastro(text, text, text, text, timestamptz) to anon, authenticated;
grant execute on function public.registrar_login(text, text, text, text, timestamptz) to anon, authenticated;
grant execute on function public.listar_agendamentos(date) to anon, authenticated;
grant execute on function public.salvar_agendamento(text, text, text, text, text, date, time, integer, text, timestamptz) to anon, authenticated;
grant execute on function public.salvar_servico(text, integer, boolean) to anon, authenticated;
grant execute on function public.sincronizar_servicos(jsonb) to anon, authenticated;
grant execute on function public.listar_servicos() to anon, authenticated;
grant execute on function public.obter_versao_servicos() to anon, authenticated;
grant execute on function public.registrar_funcionamento(date, boolean) to anon, authenticated;
grant execute on function public.obter_status_barbearia() to anon, authenticated;
grant execute on function public.listar_imagens_galeria() to anon, authenticated;
grant execute on function public.obter_versao_galeria() to anon, authenticated;
grant execute on function public.salvar_imagem_galeria(text, text, text) to anon, authenticated;
grant execute on function public.remover_imagem_galeria(text) to anon, authenticated;

-- Atualiza o cache do PostgREST para as novas tabelas/funções.
notify pgrst, 'reload schema';
