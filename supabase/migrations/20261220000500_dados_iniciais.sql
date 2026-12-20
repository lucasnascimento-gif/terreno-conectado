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
