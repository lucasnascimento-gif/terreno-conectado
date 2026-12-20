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
