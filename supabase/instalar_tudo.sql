-- =============================================================================
-- Soma Imóveis · INSTALAÇÃO COMPLETA DO BANCO (Supabase)
-- Junta, na ordem, os 7 arquivos de supabase/migrations. Use este arquivo OU
-- os 7 separados, nunca os dois. Cole tudo no SQL Editor e clique em Run.
-- Gerado a partir das migrations; não edite à mão.
-- =============================================================================

-- =============================================================================
-- Soma Imóveis · Gestão de Terrenos — esquema inicial (Supabase)
-- Tabelas, índices, carimbo de data de atualização e cadastro automático do
-- perfil (public.users) quando um usuário é criado em Authentication.
-- Rodar PRIMEIRO, no SQL Editor do Supabase.
-- =============================================================================

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  name text default '',
  avatar text default '',
  phone text default '',
  role text not null default 'consulta',
  partner_id text default '',
  is_master boolean default false,
  is_active boolean not null default true,
  company text default '',
  creci text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.stages (
  id uuid primary key default gen_random_uuid(),
  name text default '' not null,
  color text default '' not null,
  "order" double precision default 0 not null,
  is_active boolean default true,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.lands (
  id uuid primary key default gen_random_uuid(),
  code text default '' not null,
  name text default '' not null,
  address text default '',
  address_number text default '',
  complement text default '',
  neighborhood text default '',
  city text default '' not null,
  state text default '' not null,
  zip_code text default '',
  maps_url text default '',
  registry_numbers text default '',
  tax_id_iptu text default '',
  internal_id text default '',
  stage_id uuid references public.stages (id) on delete set null,
  is_archived boolean default false,
  responsible_id uuid references public.users (id) on delete set null,
  responsible_name text default '',
  total_area double precision default 0,
  usable_area double precision default 0,
  lots_count double precision default 0,
  terrain_shape text default '',
  topography text default '',
  documentation_status text default '',
  area_features text default '',
  total_price double precision default 0,
  sqm_price double precision default 0,
  regional_sqm_price double precision default 0,
  regional_price_source text default '',
  price_research_date text default '',
  reference_price double precision default 0,
  is_estimated_price boolean default false,
  financial_notes text default '',
  owners_data jsonb,
  main_owner_name text default '',
  partners_data jsonb,
  has_partner boolean default false,
  main_partner_name text default '',
  zoning text default '',
  urban_parameters text default '',
  utilization_coefficient double precision default 0,
  occupancy_rate double precision default 0,
  permeability_rate double precision default 0,
  max_height text default '',
  setbacks text default '',
  estimated_building_potential text default '',
  environmental_restrictions text default '',
  urban_restrictions text default '',
  needs_public_consultation boolean default false,
  zoning_consultation_url text default '',
  zoning_consultation_date text default '',
  zoning_source text default '',
  technical_notes text default '',
  product_categories jsonb,
  product_tiers jsonb,
  product_faixa_display text default '',
  general_notes text default '',
  next_action text default '',
  return_date text default '',
  next_action_responsible text default '',
  pending_issues text default '',
  has_pending_documents boolean default false,
  cadastro_origem text default '',
  map_lat double precision default 0,
  map_lng double precision default 0,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.land_documents (
  id uuid primary key default gen_random_uuid(),
  land_id uuid not null references public.lands (id) on delete cascade,
  title text default '' not null,
  category text default '' not null,
  file text default '',
  version double precision default 0,
  notes text default '',
  is_pending boolean default false,
  uploaded_by_id uuid references public.users (id) on delete set null,
  uploaded_by_name text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.land_history (
  id uuid primary key default gen_random_uuid(),
  land_id uuid not null references public.lands (id) on delete cascade,
  action_type text default '' not null,
  description text default '' not null,
  previous_stage text default '',
  new_stage text default '',
  user_id uuid references public.users (id) on delete set null,
  user_name text default '',
  details_json jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.land_proposals (
  id uuid primary key default gen_random_uuid(),
  land_id uuid not null references public.lands (id) on delete cascade,
  proponent_name text default '' not null,
  proposal_type text default '',
  amount double precision default 0 not null,
  date text default '' not null,
  status text default '' not null,
  terms_and_conditions text default '',
  notes text default '',
  created_by_name text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.land_tasks (
  id uuid primary key default gen_random_uuid(),
  land_id uuid references public.lands (id) on delete cascade,
  land_code_name text default '',
  title text default '' not null,
  description text default '',
  due_date text default '',
  due_time text default '',
  task_type text default '',
  priority text default '',
  is_completed boolean default false,
  assigned_to_name text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.settings_crm (
  id uuid primary key default gen_random_uuid(),
  "key" text default '' not null,
  data jsonb not null,
  description text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text default '' not null,
  partner_type text default '',
  contact_name text default '',
  phone text default '',
  whatsapp text default '',
  email text default '',
  notes text default '',
  is_active boolean default true,
  user_id uuid references public.users (id) on delete set null,
  login_email text default '',
  has_login boolean default false,
  default_permission text default '',
  allowed_stages jsonb,
  allowed_land_ids jsonb,
  land_permissions jsonb,
  creci text default '',
  company text default '',
  interest_areas jsonb,
  segments jsonb,
  products jsonb,
  operating_regions jsonb,
  contacts_data jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.email_sends (
  id uuid primary key default gen_random_uuid(),
  land_id uuid not null references public.lands (id) on delete cascade,
  land_code text default '' not null,
  land_name text default '' not null,
  recipients jsonb not null,
  cc jsonb,
  bcc jsonb,
  recipient_name text default '',
  subject text default '' not null,
  message_notes text default '',
  sent_by_id uuid references public.users (id) on delete set null,
  sent_by_name text default '' not null,
  sent_by_email text default '',
  attached_docs jsonb,
  attachments_count double precision default 0,
  attachments_size_bytes double precision default 0,
  status text default '' not null,
  provider_message_id text default '',
  error_message text default '',
  metadata jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.geo_features (
  id uuid primary key default gen_random_uuid(),
  land_id uuid references public.lands (id) on delete cascade,
  label text default '',
  geom_type text default '' not null,
  geometry jsonb not null,
  properties jsonb,
  area_sqm double precision default 0,
  perimeter_m double precision default 0,
  source text default '',
  notes text default '',
  created_by_name text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.geo_files (
  id uuid primary key default gen_random_uuid(),
  land_id uuid references public.lands (id) on delete cascade,
  name text default '' not null,
  file text default '',
  geojson jsonb not null,
  is_visible boolean default false,
  feature_count double precision default 0,
  source_format text default '',
  notes text default '',
  created_by_name text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.developments (
  id uuid primary key default gen_random_uuid(),
  name text default '' not null,
  builder text default '',
  developer text default '',
  city text default '' not null,
  neighborhood text default '',
  address text default '',
  state text default '',
  zip_code text default '',
  lat double precision default 0,
  lng double precision default 0,
  stage text default '',
  launch_year double precision default 0,
  delivery_date text default '',
  notes text default '',
  website_url text default '',
  created_by_name text default '',
  region text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.development_sales_tables (
  id uuid primary key default gen_random_uuid(),
  development_id uuid not null references public.developments (id) on delete cascade,
  version_name text default '' not null,
  reference_date text default '' not null,
  source_type text default '',
  source_file_name text default '',
  units_count double precision default 0,
  units_data jsonb not null,
  notes text default '',
  created_by_name text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.municipalities (
  id uuid primary key default gen_random_uuid(),
  name text default '' not null,
  uf text default '' not null,
  population double precision default 0,
  mcmv_faixa2_limit double precision default 0,
  mcmv_faixa3_limit double precision default 0,
  mcmv_faixa4_limit double precision default 0,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.development_typologies (
  id uuid primary key default gen_random_uuid(),
  development_id uuid not null references public.developments (id) on delete cascade,
  name text default '' not null,
  dormitorios double precision default 0,
  suites double precision default 0,
  vagas double precision default 0,
  area_coberta double precision default 0,
  area_varanda double precision default 0,
  area_descoberta double precision default 0,
  area_terreno double precision default 0,
  area_origem text default '',
  unidades_total double precision default 0,
  is_archived boolean default false,
  archived_at timestamptz,
  archived_reason text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.development_typology_monthly (
  id uuid primary key default gen_random_uuid(),
  typology_id uuid not null references public.development_typologies (id) on delete cascade,
  mes_referencia timestamptz not null,
  preco_tabela double precision default 0,
  ticket_liquido double precision default 0,
  estoque double precision default 0,
  vendas_mes double precision default 0,
  lancadas_mes double precision default 0,
  distratos_mes double precision default 0,
  source_hash text default '',
  source_file_name text default '',
  is_archived boolean default false,
  archived_at timestamptz,
  archived_reason text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.users_admin_audit (
  id uuid primary key default gen_random_uuid(),
  action_type text default '' not null,
  target_user_id text default '',
  target_user_name text default '',
  target_user_email text default '',
  target_user_role text default '',
  partner_unlinked boolean default false,
  partner_id text default '',
  actor_user_id text default '',
  actor_user_name text default '',
  actor_user_email text default '',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

create table public.ai_land_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  messages jsonb not null default '[]'::jsonb,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);

-- Documentos dos proprietários (CPF/CNPJ) separados de lands.owners_data,
-- para que parceiros nunca os recebam.
create table public.land_private (
  land_id uuid primary key references public.lands (id) on delete cascade,
  owners_documents jsonb not null default '[]'::jsonb,
  updated timestamptz not null default now()
);


-- -----------------------------------------------------------------------------
-- Índices das consultas mais usadas
-- -----------------------------------------------------------------------------
create unique index lands_code_key on public.lands (code) where code <> '';
create index lands_stage_idx on public.lands (stage_id);
create index lands_archived_idx on public.lands (is_archived);
create index land_documents_land_idx on public.land_documents (land_id);
create index land_history_land_idx on public.land_history (land_id);
create index land_proposals_land_idx on public.land_proposals (land_id);
create index land_tasks_land_idx on public.land_tasks (land_id);
create index email_sends_land_idx on public.email_sends (land_id);
create index geo_features_land_idx on public.geo_features (land_id);
create index geo_files_land_idx on public.geo_files (land_id);
create index partners_user_idx on public.partners (user_id);
create unique index settings_crm_key_key on public.settings_crm ("key");
create index sales_tables_dev_idx on public.development_sales_tables (development_id);
create index typologies_dev_idx on public.development_typologies (development_id);
create index typology_monthly_typ_idx on public.development_typology_monthly (typology_id);
create unique index municipalities_name_uf_key on public.municipalities (lower(name), upper(uf));
create index users_admin_audit_created_idx on public.users_admin_audit (created desc);
create index ai_land_conversations_user_idx on public.ai_land_conversations (user_id);

-- -----------------------------------------------------------------------------
-- Coluna "updated" atualizada em toda alteração
-- -----------------------------------------------------------------------------
create or replace function public.set_updated()
returns trigger
language plpgsql
as $$
begin
  new.updated := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'updated'
  loop
    execute format(
      'create trigger set_updated before update on public.%I for each row execute function public.set_updated()',
      t
    );
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Perfil criado automaticamente para cada usuário de Authentication.
-- Todo usuário novo nasce como "consulta"; o administrador muda o perfil.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, name, role, is_active)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    'consulta',
    true
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.handle_auth_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.users set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_auth_user_email_change();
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
-- =============================================================================
-- Soma Imóveis · Pasta de anexos (Supabase Storage)
-- Bucket privado "anexos". Caminhos:
--   land_documents/<id do documento>/<arquivo>
--   geo_files/<id do arquivo geográfico>/<arquivo>
--   ai-temp/<id do usuário>/<arquivo>   (leitura temporária do "Cadastrar com IA")
-- Rodar DEPOIS das regras de acesso.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'anexos',
  'anexos',
  false,
  52428800,
  array[
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/csv', 'text/plain',
    'application/vnd.google-earth.kml+xml',
    'application/vnd.google-earth.kmz',
    'application/geo+json', 'application/json',
    'application/zip', 'application/x-zip-compressed',
    'application/octet-stream'
  ]
)
on conflict (id) do nothing;

-- Terreno ao qual pertence um arquivo, a partir do caminho.
create or replace function public.anexo_land_id(p_name text)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  parts text[] := storage.foldername(p_name);
  rec_id uuid;
begin
  if array_length(parts, 1) is null or array_length(parts, 1) < 2 then
    return null;
  end if;
  begin
    rec_id := parts[2]::uuid;
  exception when others then
    return null;
  end;
  if parts[1] = 'land_documents' then
    return (select land_id from public.land_documents where id = rec_id);
  elsif parts[1] = 'geo_files' then
    return (select land_id from public.geo_files where id = rec_id);
  end if;
  return null;
end;
$$;

-- Leitura: equipe lê tudo; parceiro lê anexos dos terrenos liberados;
-- cada usuário lê a própria pasta temporária da IA.
create policy anexos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'anexos'
    and (
      (public.is_staff() and (storage.foldername(name))[1] in ('land_documents', 'geo_files'))
      or public.partner_can_see_land(public.anexo_land_id(name))
      or ((storage.foldername(name))[1] = 'ai-temp' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );

-- Envio: equipe que edita; parceiro com permissão 'attach' no terreno do
-- documento; pasta temporária da IA para a equipe que edita.
create policy anexos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'anexos'
    and (
      (public.is_writer() and (storage.foldername(name))[1] in ('land_documents', 'geo_files'))
      or (
        (storage.foldername(name))[1] = 'land_documents'
        and public.partner_land_permission(public.anexo_land_id(name)) = 'attach'
      )
      or (
        public.is_writer()
        and (storage.foldername(name))[1] = 'ai-temp'
        and (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );

create policy anexos_update on storage.objects for update to authenticated
  using (bucket_id = 'anexos' and public.is_writer())
  with check (bucket_id = 'anexos' and public.is_writer());

create policy anexos_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'anexos'
    and (
      public.is_writer()
      or ((storage.foldername(name))[1] = 'ai-temp' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );
-- =============================================================================
-- Soma Imóveis · Atualização em tempo real
-- O mapa recarrega sozinho quando empreendimentos ou tabelas de vendas mudam.
-- =============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.developments, public.development_sales_tables;
  end if;
end;
$$;
-- =============================================================================
-- Soma Imóveis · Dados iniciais: etapas do funil e opções de produto.
-- Rodar POR ÚLTIMO. Pode ser rodado de novo sem duplicar.
-- =============================================================================

insert into public.stages (name, color, "order", is_active)
select v.name, v.color, v.ord, v.active
from (values
  ('Captação do Terreno',               '#B4552D',  1, true),
  ('Validação de Potencial',            '#2B6CB0',  2, true),
  ('Apresentação de Parceiros',         '#2F855A',  3, true),
  ('Pré-Análise Construtor',            '#D97706',  4, true),
  ('Apresentação Estudo',               '#805AD5',  5, true),
  ('Agenda Terrenistas x Construtores', '#0D9488',  6, true),
  ('Estudo Aprofundado',                '#8C2442',  7, false),
  ('Negociação',                        '#EA580C',  8, true),
  ('Negociação / Contrapropostas',      '#4F46E5',  9, false),
  ('Contrato (Minuta para Análise)',    '#059669', 10, true),
  ('Negócio Fechado',                   '#0284C7', 11, true)
) as v(name, color, ord, active)
where not exists (select 1 from public.stages s where s.name = v.name);

insert into public.settings_crm ("key", description, data)
values (
  'product_options',
  'Categorias de produtos e faixas de padrão para terrenos',
  '{"categories": ["Residencial", "Condomínio", "Loteamento", "Vertical", "Minha Casa Minha Vida", "Comercial", "Misto", "Outros"], "tiers": ["Econômica", "Média", "Média-Alta", "Alto Padrão"]}'::jsonb
)
on conflict ("key") do nothing;

-- =============================================================================
-- Terreno Conectado · Arquivo original da tabela de vendas
-- Cada versão da tabela de vendas de um empreendimento pode guardar o arquivo de
-- origem (PDF, Excel ou print) como prova da fonte.
-- Caminho no Storage: development_sales_tables/<id da versão>/<arquivo>
-- Pode ser rodado mais de uma vez.
-- =============================================================================

alter table public.development_sales_tables
  add column if not exists source_file text default '';

-- Leitura: equipe interna também lê os arquivos das tabelas de vendas.
drop policy if exists anexos_select on storage.objects;
create policy anexos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'anexos'
    and (
      (
        public.is_staff()
        and (storage.foldername(name))[1] in ('land_documents', 'geo_files', 'development_sales_tables')
      )
      or public.partner_can_see_land(public.anexo_land_id(name))
      or ((storage.foldername(name))[1] = 'ai-temp' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );

-- Envio: equipe que edita também envia arquivos das tabelas de vendas.
drop policy if exists anexos_insert on storage.objects;
create policy anexos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'anexos'
    and (
      (
        public.is_writer()
        and (storage.foldername(name))[1] in ('land_documents', 'geo_files', 'development_sales_tables')
      )
      or (
        (storage.foldername(name))[1] = 'land_documents'
        and public.partner_land_permission(public.anexo_land_id(name)) = 'attach'
      )
      or (
        public.is_writer()
        and (storage.foldername(name))[1] = 'ai-temp'
        and (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );

-- =============================================================================
-- Terreno Conectado · Contatos dos proprietários protegidos
-- Antes só o CPF/CNPJ saía de lands.owners_data. Agora também telefone,
-- WhatsApp, e-mail, endereço, % de participação, observações e preferências
-- vão para land_private.owners_private, que parceiro não lê.
-- No terreno fica só o nome (e o id) de cada proprietário.
-- A equipe recebe tudo junto (o app junta as duas partes).
-- Pode ser rodado mais de uma vez.
-- =============================================================================

alter table public.land_private
  add column if not exists owners_private jsonb not null default '[]'::jsonb;

create or replace function public.owner_sensitive_keys()
returns text[]
language sql
immutable
as $$
  select array['document_id', 'phone', 'whatsapp', 'email', 'address',
               'share_percent', 'notes', 'preferences']
$$;

-- Separa os dados sensíveis a cada gravação de owners_data
create or replace function public.split_owner_documents()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sens text[] := public.owner_sensitive_keys();
  docs jsonb := '[]'::jsonb;
  privs jsonb := '[]'::jsonb;
  stripped jsonb := '[]'::jsonb;
  owner jsonb;
  priv jsonb;
begin
  if new.owners_data is null or jsonb_typeof(new.owners_data) <> 'array' then
    return new;
  end if;
  for owner in select value from jsonb_array_elements(new.owners_data)
  loop
    if jsonb_typeof(owner) = 'object' then
      select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into priv
        from jsonb_each(owner) where key = any(sens);
      docs := docs || jsonb_build_array(coalesce(owner -> 'document_id', '""'::jsonb));
      privs := privs || jsonb_build_array(priv);
      stripped := stripped || jsonb_build_array(owner - sens);
    else
      docs := docs || jsonb_build_array('""'::jsonb);
      privs := privs || jsonb_build_array('{}'::jsonb);
      stripped := stripped || jsonb_build_array(owner);
    end if;
  end loop;
  new.owners_data := stripped;
  insert into public.land_private (land_id, owners_documents, owners_private, updated)
  values (new.id, docs, privs, now())
  on conflict (land_id) do update
    set owners_documents = excluded.owners_documents,
        owners_private = excluded.owners_private,
        updated = now();
  return new;
end;
$$;

-- Terrenos já cadastrados: guarda os contatos (e o CPF já separado) em
-- owners_private e limpa o terreno, sem disparar a separação de novo
-- (ela apagaria os CPFs, que já não estão mais em owners_data).
alter table public.lands disable trigger split_owner_documents;

insert into public.land_private (land_id, owners_documents, owners_private, updated)
select
  l.id,
  coalesce(lp.owners_documents, '[]'::jsonb),
  coalesce((
    select jsonb_agg(
      (
        select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
        from jsonb_each(case when jsonb_typeof(x.o) = 'object' then x.o else '{}'::jsonb end) e
        where e.key = any(public.owner_sensitive_keys())
      )
      || case
           when coalesce(lp.owners_documents ->> (x.ord::int - 1), '') <> ''
             and not (case when jsonb_typeof(x.o) = 'object' then x.o else '{}'::jsonb end ? 'document_id')
           then jsonb_build_object('document_id', lp.owners_documents ->> (x.ord::int - 1))
           else '{}'::jsonb
         end
      order by x.ord
    )
    from jsonb_array_elements(l.owners_data) with ordinality as x(o, ord)
  ), '[]'::jsonb),
  now()
from public.lands l
left join public.land_private lp on lp.land_id = l.id
where jsonb_typeof(l.owners_data) = 'array'
on conflict (land_id) do update
  set owners_private = excluded.owners_private, updated = now()
  -- Só na primeira vez: rodar de novo não pode sobrescrever o que já foi guardado
  where public.land_private.owners_private = '[]'::jsonb;

update public.lands l
set owners_data = (
  select coalesce(jsonb_agg(
           case when jsonb_typeof(x.o) = 'object' then x.o - public.owner_sensitive_keys() else x.o end
           order by x.ord), '[]'::jsonb)
  from jsonb_array_elements(l.owners_data) with ordinality as x(o, ord)
)
where jsonb_typeof(l.owners_data) = 'array';

alter table public.lands enable trigger split_owner_documents;
