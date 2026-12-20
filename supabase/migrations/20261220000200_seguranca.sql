-- =============================================================================
-- Soma Imóveis · Regras de acesso (Row Level Security)
--
-- Perfis (coluna public.users.role):
--   admin, gestor, colaborador → leem e alteram o CRM ("equipe que edita")
--   consulta                   → só leem
--   parceiro                   → só os terrenos liberados no cadastro do parceiro
-- "Acesso mãe" (is_master) administra usuários.
-- Usuário desativado (is_active = false) não enxerga nada.
-- Rodar DEPOIS do esquema inicial.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Funções de perfil (security definer: leem public.users sem depender das regras)
-- -----------------------------------------------------------------------------
create or replace function public.app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid() and is_active
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
as $$
  select coalesce(public.app_role() in ('admin', 'gestor', 'colaborador', 'consulta'), false)
$$;

create or replace function public.is_writer()
returns boolean
language sql
stable
as $$
  select coalesce(public.app_role() in ('admin', 'gestor', 'colaborador'), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(public.app_role() = 'admin', false)
$$;

create or replace function public.is_master()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_master from public.users where id = auth.uid() and is_active), false)
$$;

-- Permissão do parceiro logado num terreno: null (sem acesso), 'view',
-- 'comment' ou 'attach'. O terreno é liberado individualmente
-- (allowed_land_ids) ou pela etapa em que está (allowed_stages).
create or replace function public.partner_land_permission(p_land uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
           nullif(p.land_permissions ->> p_land::text, ''),
           nullif(p.default_permission, ''),
           'view'
         )
  from public.partners p
  join public.users u on u.id = p.user_id and u.is_active and u.role = 'parceiro'
  left join public.lands l on l.id = p_land
  where p.user_id = auth.uid()
    and p.is_active
    and (
      (jsonb_typeof(p.allowed_land_ids) = 'array' and p.allowed_land_ids ? p_land::text)
      or (
        l.stage_id is not null
        and jsonb_typeof(p.allowed_stages) = 'array'
        and p.allowed_stages ? l.stage_id::text
      )
    )
  limit 1
$$;

create or replace function public.partner_can_see_land(p_land uuid)
returns boolean
language sql
stable
as $$
  select p_land is not null and public.partner_land_permission(p_land) is not null
$$;

-- -----------------------------------------------------------------------------
-- CPF/CNPJ dos proprietários: saem de lands.owners_data e ficam em
-- land_private, que parceiro não lê. A equipe recebe os dois juntos.
-- -----------------------------------------------------------------------------
alter table public.land_private
  drop constraint land_private_land_id_fkey,
  add constraint land_private_land_id_fkey
    foreign key (land_id) references public.lands (id)
    on delete cascade deferrable initially deferred;

create or replace function public.split_owner_documents()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  docs jsonb := '[]'::jsonb;
  stripped jsonb := '[]'::jsonb;
  owner jsonb;
begin
  if new.owners_data is null or jsonb_typeof(new.owners_data) <> 'array' then
    return new;
  end if;
  for owner in select value from jsonb_array_elements(new.owners_data)
  loop
    if jsonb_typeof(owner) = 'object' then
      docs := docs || jsonb_build_array(coalesce(owner -> 'document_id', '""'::jsonb));
      stripped := stripped || jsonb_build_array(owner - 'document_id');
    else
      docs := docs || jsonb_build_array('""'::jsonb);
      stripped := stripped || jsonb_build_array(owner);
    end if;
  end loop;
  new.owners_data := stripped;
  insert into public.land_private (land_id, owners_documents, updated)
  values (new.id, docs, now())
  on conflict (land_id) do update
    set owners_documents = excluded.owners_documents, updated = now();
  return new;
end;
$$;

create trigger split_owner_documents
  before insert or update of owners_data on public.lands
  for each row execute function public.split_owner_documents();

-- -----------------------------------------------------------------------------
-- Liga a segurança por linha em todas as tabelas
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- users: cada um vê o próprio perfil; equipe vê a equipe; só o acesso mãe altera.
create policy users_select on public.users for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy users_update on public.users for update to authenticated
  using (public.is_master()) with check (public.is_master());

-- stages: todos os usuários ativos leem; equipe que edita altera.
create policy stages_select on public.stages for select to authenticated
  using (public.app_role() is not null);
create policy stages_write on public.stages for all to authenticated
  using (public.is_writer()) with check (public.is_writer());

-- lands
create policy lands_select on public.lands for select to authenticated
  using (public.is_staff() or public.partner_can_see_land(id));
create policy lands_insert on public.lands for insert to authenticated
  with check (public.is_writer());
create policy lands_update on public.lands for update to authenticated
  using (public.is_writer()) with check (public.is_writer());
create policy lands_delete on public.lands for delete to authenticated
  using (public.is_writer());

-- land_private (CPF/CNPJ): só a equipe lê; escrita apenas pelo gatilho.
create policy land_private_select on public.land_private for select to authenticated
  using (public.is_staff());

-- land_documents: parceiro anexa se tiver permissão 'attach' no terreno.
create policy land_documents_select on public.land_documents for select to authenticated
  using (public.is_staff() or public.partner_can_see_land(land_id));
create policy land_documents_insert on public.land_documents for insert to authenticated
  with check (public.is_writer() or public.partner_land_permission(land_id) = 'attach');
create policy land_documents_update on public.land_documents for update to authenticated
  using (public.is_writer()) with check (public.is_writer());
create policy land_documents_delete on public.land_documents for delete to authenticated
  using (public.is_writer());

-- land_history: parceiro comenta com permissão 'comment' ou 'attach'.
create policy land_history_select on public.land_history for select to authenticated
  using (public.is_staff() or public.partner_can_see_land(land_id));
create policy land_history_insert on public.land_history for insert to authenticated
  with check (
    public.is_writer()
    or public.partner_land_permission(land_id) in ('comment', 'attach')
  );
create policy land_history_update on public.land_history for update to authenticated
  using (public.is_writer()) with check (public.is_writer());
create policy land_history_delete on public.land_history for delete to authenticated
  using (public.is_writer());

-- Tabelas internas: equipe lê, equipe que edita altera.
do $$
declare
  t text;
begin
  foreach t in array array[
    'land_proposals', 'land_tasks', 'settings_crm',
    'developments', 'development_sales_tables', 'development_typologies',
    'development_typology_monthly', 'municipalities'
  ]
  loop
    execute format(
      'create policy %1$s_select on public.%1$I for select to authenticated using (public.is_staff())',
      t
    );
    execute format(
      'create policy %1$s_write on public.%1$I for all to authenticated using (public.is_writer()) with check (public.is_writer())',
      t
    );
  end loop;
end;
$$;

-- partners: parceiro vê só o próprio cadastro.
create policy partners_select on public.partners for select to authenticated
  using (public.is_staff() or (user_id = auth.uid() and public.app_role() = 'parceiro'));
create policy partners_write on public.partners for all to authenticated
  using (public.is_writer()) with check (public.is_writer());

-- email_sends: gravado pelo servidor; equipe lê; admin apaga.
create policy email_sends_select on public.email_sends for select to authenticated
  using (public.is_staff());
create policy email_sends_delete on public.email_sends for delete to authenticated
  using (public.is_admin());

-- geo_features / geo_files: parceiro vê as áreas dos terrenos liberados.
create policy geo_features_select on public.geo_features for select to authenticated
  using (public.is_staff() or public.partner_can_see_land(land_id));
create policy geo_features_write on public.geo_features for all to authenticated
  using (public.is_writer()) with check (public.is_writer());
create policy geo_files_select on public.geo_files for select to authenticated
  using (public.is_staff() or public.partner_can_see_land(land_id));
create policy geo_files_write on public.geo_files for all to authenticated
  using (public.is_writer()) with check (public.is_writer());

-- users_admin_audit: só admin lê; gravado pelo servidor.
create policy users_admin_audit_select on public.users_admin_audit for select to authenticated
  using (public.is_admin());

-- ai_land_conversations: só o servidor (nenhuma regra para usuários).

-- Permissões das tabelas: as regras acima decidem as linhas; aqui só o acesso
-- à API. Usuários logados e o servidor (chave secreta) acessam; visitantes não.
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- Visitantes sem login não acessam nada.
revoke all on all tables in schema public from anon;
