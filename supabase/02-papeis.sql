-- =====================================================================
-- 02-papeis.sql — colaboradora x supervisora (etapa 4)
-- ---------------------------------------------------------------------
-- COMO USAR: no Supabase, "SQL Editor", cole este arquivo INTEIRO e
-- clique em "Run". Rode DEPOIS do 01-tabelas.sql. Pode rodar de novo
-- sem problema: não apaga dados.
--
-- O que muda:
--   • nova tabela "perfis": uma linha por pessoa cadastrada, com nome e
--     papel ("colaboradora" ou "supervisora"). Quem for cadastrada no
--     futuro ganha o perfil sozinha, como colaboradora.
--   • TODAS continuam vendo os registros de todas.
--   • Cada uma só EDITA e APAGA o que ela mesma registrou.
--   • A supervisora pode registrar ORIENTAÇÃO e marcar "resolvido" nos
--     pedidos de apoio de qualquer pessoa, mas não altera o resto.
--   • Prioridades da semana: cada uma edita as suas; a supervisora vê
--     as de todas.
--
-- PARA ESCOLHER A SUPERVISORA: Table Editor → perfis → na linha dela,
-- troque "papel" para supervisora (e, se quiser, preencha "nome").
-- =====================================================================


-- ---------- PERFIS ----------
create table if not exists public.perfis (
  id    uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  nome  text not null default '',                 -- como aparece no sistema
  papel text not null default 'colaboradora'
        check (papel in ('colaboradora', 'supervisora'))
);

-- Quem já está cadastrada ganha um perfil agora.
insert into public.perfis (id, email)
  select id, coalesce(email, '') from auth.users
on conflict (id) do nothing;

-- Quem for cadastrada depois ganha o perfil sozinha.
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- Pergunta usada nas regras abaixo: "quem está logada é supervisora?"
create or replace function public.e_supervisora()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'supervisora');
$$;

-- Todas podem ler os perfis (para mostrar nomes e o filtro "Pessoa").
-- Ninguém muda o próprio papel pelo site: só pelo painel do Supabase.
revoke all on public.perfis from anon, authenticated;
grant select on public.perfis to authenticated;
alter table public.perfis enable row level security;
drop policy if exists "equipe vê perfis" on public.perfis;
create policy "equipe vê perfis" on public.perfis for select to authenticated using (true);


-- ---------- REGISTROS: quem edita e quem apaga ----------
drop policy if exists "equipe edita registros"  on public.registros;
drop policy if exists "equipe apaga registros"  on public.registros;
drop policy if exists "autora ou supervisora edita" on public.registros;
drop policy if exists "só a autora apaga"           on public.registros;

create policy "autora ou supervisora edita" on public.registros for update to authenticated
  using (autor_id = auth.uid() or public.e_supervisora())
  with check (autor_id = auth.uid() or public.e_supervisora());
create policy "só a autora apaga" on public.registros for delete to authenticated
  using (autor_id = auth.uid());

-- Proteção extra: quando a supervisora mexe no registro de outra pessoa,
-- só "orientacao" e "apoio_resolvido" podem mudar. E ninguém troca o
-- autor de um registro.
create or replace function public.proteger_registro()
returns trigger language plpgsql as $$
begin
  -- Renomear empresa atualiza os registros "em cascata": isso pode.
  if pg_trigger_depth() > 1 then return new; end if;
  new.id := old.id; new.autor_id := old.autor_id;
  new.autor_email := old.autor_email; new.criado_em := old.criado_em;
  if old.autor_id is distinct from auth.uid() then
    if (to_jsonb(new) - 'orientacao' - 'apoio_resolvido')
       is distinct from (to_jsonb(old) - 'orientacao' - 'apoio_resolvido') then
      raise exception 'Só quem registrou pode alterar este registro.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists proteger_registro on public.registros;
create trigger proteger_registro before update on public.registros
  for each row execute function public.proteger_registro();


-- ---------- SEMANAS ----------
-- Cada uma edita as suas; todas podem LER as de todas (para o resumo
-- semanal de uma colega ou da equipe).
drop policy if exists "cada uma cuida das suas semanas" on public.semanas;
drop policy if exists "equipe vê semanas"               on public.semanas;
drop policy if exists "cada uma edita as suas semanas"  on public.semanas;
create policy "equipe vê semanas" on public.semanas for select to authenticated using (true);
create policy "cada uma edita as suas semanas" on public.semanas for all to authenticated
  using (autor_id = auth.uid()) with check (autor_id = auth.uid());
