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
