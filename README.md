# Soma Imóveis — Gestão de Terrenos

CRM de prospecção e gestão de terrenos (*landbank*): acompanha cada terreno da captação ao fechamento, cruza com dados de mercado e compartilha oportunidades com parceiros.

## Módulos

- **Kanban de terrenos**: etapas do funil, documentos, propostas, tarefas, histórico e e-mails enviados.
- **Mapa (GIS)**: Leaflet + Geoman para desenhar e medir áreas; importação/exportação KML, KMZ e GeoJSON; médias por região.
- **Inteligência de mercado**: empreendimentos, tabelas de vendas, tipologias e KPIs; importação de planilhas.
- **Parceiros**: cadastro, importação em lote e portal com login próprio (o parceiro vê apenas os terrenos liberados para ele).
- **Municípios**: base de municípios com importação e limpeza.
- **Agenda**: tarefas do CRM (integração com Google Agenda desativada nesta versão).
- **E-mail de apresentação**: envio de terrenos com anexos para parceiros (SMTP).
- **IA**: assistente que cadastra terrenos a partir de conversa e documentos (API do Claude) e kit de prompts de visualização.
- **Usuários**: perfis (admin, gestor, colaborador, consulta, parceiro), "acesso mãe", auditoria e recuperação de senha.

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui, React Hook Form, Zod, Recharts |
| Mapa | Leaflet, Geoman, Turf, togeojson |
| Banco, login e anexos | Supabase (PostgreSQL com Row Level Security, Auth, Storage) |
| Servidor | Função da Netlify (`netlify/functions/backend`) |
| IA | API do Claude (Anthropic) |
| Hospedagem | Netlify |

## Estrutura

```
src/
  components/   telas e componentes (kanban, map, market, lands, partners, agenda, views, ui)
  services/     acesso a dados e importadores
  contexts/     autenticação (Supabase Auth)
  lib/          cliente Supabase, camada de dados (db.ts), utilitários
  types/        tipos de domínio
supabase/
  migrations/   esquema, regras de acesso, anexos e dados iniciais
  instalar_tudo.sql  as migrations juntas, para colar de uma vez no SQL Editor
netlify/functions/backend/
  backend.mts   atende /backend/v1/* (usuários, parceiros, e-mail, municípios, KPIs, IA)
```

## Como rodar

Pré-requisitos: Node.js 22+ e pnpm.

```bash
cp .env.example .env   # preencha com os dados do Supabase
pnpm install
npx netlify dev        # site + funções em http://localhost:8888
```

Outros scripts: `pnpm build`, `pnpm lint`, `pnpm format`.

## Implantação

Veja o passo a passo em [DEPLOY.md](DEPLOY.md).

## Segurança

- O arquivo `.env` não é versionado; use `.env.example` como modelo.
- Nenhuma senha ou chave fica no código: tudo fica nos painéis do Supabase e da Netlify.
- As permissões são aplicadas no banco (Row Level Security) e conferidas de novo nas funções do servidor.
- CPF/CNPJ de proprietários ficam numa tabela separada que parceiros não leem.
