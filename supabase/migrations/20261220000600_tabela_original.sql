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
