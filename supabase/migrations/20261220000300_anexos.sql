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
