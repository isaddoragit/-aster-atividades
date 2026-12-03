-- =====================================================================
-- 01-tabelas.sql — cria o banco do Diário da Consultoria no Supabase
-- ---------------------------------------------------------------------
-- COMO USAR: no painel do Supabase, abra "SQL Editor", cole este arquivo
-- INTEIRO e clique em "Run". Pode rodar mais de uma vez sem problema:
-- ele não apaga nada e não duplica nada.
--
-- O que ele cria:
--   empresas  → a lista de empresas (ALM, CONECT, ...)
--   registros → cada atividade registrada (um por linha)
--   semanas   → as prioridades da semana de cada pessoa
--
-- SEGURANÇA (RLS = "Row Level Security", segurança por linha):
-- o banco só responde para quem ENTROU no sistema com e-mail e senha.
-- Sem login, ninguém lê nem grava nada, mesmo sabendo o endereço.
-- Nesta etapa, toda a equipe logada vê e edita os registros de todas.
-- Na etapa 4 a gente separa: colaboradora x supervisora.
-- =====================================================================


-- ---------- EMPRESAS ----------
-- "nome" é a chave: não pode ter duas empresas com o mesmo nome.
-- "ativa = false" é como o botão "Remover" funciona: a empresa sai da
-- lista de escolha, mas os registros antigos dela continuam.
create table if not exists public.empresas (
  nome      text primary key,
  ativa     boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Empresas atuais da Aster (se já existirem, não faz nada).
insert into public.empresas (nome) values
  ('ALM'), ('CONECT'), ('DOMINUS'), ('IN9VE'), ('NETONDA'), ('TRÂMITES')
on conflict (nome) do nothing;


-- ---------- REGISTROS ----------
create table if not exists public.registros (
  id              uuid primary key default gen_random_uuid(),
  demanda         uuid,                         -- liga registros do mesmo assunto
  data            date not null default current_date,
  -- "on update cascade": se a empresa for renomeada, os registros
  -- dela mudam de nome junto, automaticamente.
  projeto         text not null references public.empresas(nome) on update cascade,
  setor           text not null default '',
  tipo            text not null default '',
  atividade       text not null,
  resultado       text not null default '',
  status          text not null default 'concluida'
                  check (status in ('concluida','andamento','aguardando','afazer')),
  aguardando_de   text not null default '',
  proximo         text not null default '',
  prazo           date,
  impedimento     text not null default '',
  apoio           boolean not null default false,
  apoio_motivo    text not null default '',
  apoio_resolvido boolean not null default false,
  orientacao      text not null default '',
  tempo           integer not null default 0,   -- minutos
  jira            text not null default '',
  lucid           text not null default '',
  -- Quem registrou: preenchido sozinho com a pessoa logada.
  autor_id        uuid default auth.uid() references auth.users(id) on delete set null,
  autor_email     text not null default coalesce(auth.jwt() ->> 'email', ''),
  criado_em       timestamptz not null default now()
);

create index if not exists registros_data_idx on public.registros (data desc);


-- ---------- SEMANAS ----------
-- Cada pessoa tem as próprias prioridades por semana.
create table if not exists public.semanas (
  autor_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semana      date not null,                    -- a segunda-feira da semana
  prioridades text not null default '',
  primary key (autor_id, semana)
);


-- ---------- PERMISSÕES ----------
-- Só quem está logado ("authenticated") pode usar as tabelas.
revoke all on public.empresas, public.registros, public.semanas from anon;
grant select, insert, update, delete on public.empresas, public.registros, public.semanas to authenticated;

alter table public.empresas  enable row level security;
alter table public.registros enable row level security;
alter table public.semanas   enable row level security;

-- Empresas: a equipe logada vê, inclui e renomeia. (Não apaga: "Remover"
-- só marca como inativa, para não perder o histórico.)
drop policy if exists "equipe vê empresas"     on public.empresas;
drop policy if exists "equipe inclui empresas" on public.empresas;
drop policy if exists "equipe edita empresas"  on public.empresas;
create policy "equipe vê empresas"     on public.empresas for select to authenticated using (true);
create policy "equipe inclui empresas" on public.empresas for insert to authenticated with check (true);
create policy "equipe edita empresas"  on public.empresas for update to authenticated using (true) with check (true);

-- Registros: a equipe logada vê e edita todos; ao criar, o autor é
-- obrigatoriamente quem está logado.
drop policy if exists "equipe vê registros"     on public.registros;
drop policy if exists "equipe cria registros"   on public.registros;
drop policy if exists "equipe edita registros"  on public.registros;
drop policy if exists "equipe apaga registros"  on public.registros;
create policy "equipe vê registros"    on public.registros for select to authenticated using (true);
create policy "equipe cria registros"  on public.registros for insert to authenticated with check (autor_id = auth.uid());
create policy "equipe edita registros" on public.registros for update to authenticated using (true) with check (true);
create policy "equipe apaga registros" on public.registros for delete to authenticated using (true);

-- Semanas: cada pessoa só vê e mexe nas próprias prioridades.
drop policy if exists "cada uma cuida das suas semanas" on public.semanas;
create policy "cada uma cuida das suas semanas" on public.semanas for all to authenticated
  using (autor_id = auth.uid()) with check (autor_id = auth.uid());
