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
