# Passo a passo · Soma Imóveis em GitHub + Supabase + Netlify

## O que vai ser montado

O sistema roda em três serviços que conversam entre si:

| Serviço | Para quê |
|---|---|
| **GitHub** | Guarda o código |
| **Supabase** | Banco de dados, login dos usuários e anexos (pasta `anexos`) |
| **Netlify** | Publica o site e roda as funções do servidor (`/backend/v1/*`) |

O site da Netlify lê e grava no Supabase. Cada envio de código ao GitHub vira uma nova publicação, sem passo manual.

Nenhuma chave ou senha vai neste documento nem no código: elas ficam só nos painéis do Supabase e da Netlify.

## Antes de começar

Contas gratuitas, de preferência com o e-mail da empresa: **GitHub**, **Supabase** (supabase.com) e **Netlify** (netlify.com).

Tenha em mãos:

- uma senha forte para o banco do Supabase, guardada num gerenciador de senhas;
- o e-mail de quem será o primeiro administrador ("acesso mãe");
- o e-mail que vai enviar as mensagens do sistema e uma **senha de app** dele (Conta Google → Segurança → Senhas de app);
- uma chave da API do Claude (console.anthropic.com), para o "Cadastrar com IA".

## Passo 1 · Supabase: criar o banco

1. Clique em **New project**, escolha a região **South America (São Paulo)** e defina a senha do banco.
2. Abra **SQL Editor**, cole todo o conteúdo de `supabase/instalar_tudo.sql` e clique em **Run**. Deve aparecer "Success".
   - Alternativa: rodar, em ordem, os 5 arquivos de `supabase/migrations` (nunca os dois jeitos).

   | Ordem | Arquivo | O que faz |
   |---|---|---|
   | 1 | `20261220000100_esquema_inicial.sql` | Tabelas e perfil automático dos usuários |
   | 2 | `20261220000200_seguranca.sql` | Regras de acesso por perfil e proteção do CPF/CNPJ |
   | 3 | `20261220000300_anexos.sql` | Pasta privada de anexos |
   | 4 | `20261220000400_tempo_real.sql` | Atualização automática do mapa |
   | 5 | `20261220000500_dados_iniciais.sql` | Etapas do funil e opções de produto |

3. Em **Authentication → Sign In / Providers**, desligue **Allow new users to sign up**. Só o acesso mãe cria usuários, pela tela Usuários.
4. Em **Authentication → URL Configuration**, coloque em **Site URL** o endereço do site da Netlify (passo 3). Volte aqui depois de criar o site.
5. E-mail de recuperação de senha:
   - Em **Authentication → Emails → SMTP Settings**, ligue o SMTP próprio com os dados do Gmail: host `smtp.gmail.com`, porta `587`, usuário = o e-mail, senha = a senha de app.
   - Em **Authentication → Emails → Templates → Reset Password**, troque o corpo por um texto com o código, por exemplo: `Seu código para redefinir a senha é {{ .Token }}. Ele expira em 1 hora.`
6. Em **Project Settings → API**, anote o **Project URL**, a chave **anon** (ou publishable) e a chave **service_role** (ou secret). A service_role é secreta: não mande por e-mail nem cole em chat.

## Passo 2 · Primeiro administrador (acesso mãe)

Todo usuário novo nasce com o perfil "consulta". O primeiro administrador é promovido uma vez, direto no banco; depois disso ele cria e administra os outros pela tela Usuários.

1. Em **Authentication → Users → Add user → Create new user**, informe o e-mail e uma senha e marque **Auto Confirm User**.
2. No **SQL Editor**, rode o comando abaixo, trocando o e-mail:

   ```sql
   update public.users
   set role = 'admin', is_master = true, is_active = true, name = 'Seu Nome'
   where email = 'seu.email@empresa.com.br';
   ```

3. Confira se apareceu "1 row". Se aparecer "0 rows", o e-mail está diferente do cadastrado no item 1.

## Passo 3 · Netlify: colocar o site no ar

O `netlify.toml` do repositório já diz à Netlify como montar o site (Node 22, `pnpm run build`, pasta `dist`) e onde está a função do servidor.

1. Clique em **Add new site → Import an existing project → GitHub** e escolha este repositório e a branch que vai para o ar.
2. Não mude nada nas opções de build e confirme.
3. Em **Site configuration → Environment variables**, cadastre:

   | Variável | Valor | Sigilo |
   |---|---|---|
   | `VITE_SUPABASE_URL` | Project URL | Pública |
   | `VITE_SUPABASE_ANON_KEY` | Chave anon / publishable | Pública |
   | `SUPABASE_URL` | Project URL | Pública |
   | `SUPABASE_SERVICE_ROLE_KEY` | Chave service_role / secret | **Secreta** |
   | `SMTP_HOST` | `smtp.gmail.com` | Pública |
   | `SMTP_PORT` | `587` | Pública |
   | `SMTP_USER` | E-mail que envia | Pública |
   | `SMTP_PASSWORD` | Senha de app desse e-mail | **Secreta** |
   | `SMTP_SENDER_NAME` | `Terreno Conectado` | Pública |
   | `ANTHROPIC_API_KEY` | Chave da API do Claude | **Secreta** |

4. Em **Deploys**, clique em **Trigger deploy → Deploy site**: o primeiro deploy rodou sem as variáveis.
5. Copie o endereço do site para o **Site URL** do Supabase (passo 1, item 4).
6. Abra o site e entre com o administrador do passo 2.

A partir daí, cada envio de código ao GitHub publica o site sozinho em alguns minutos.

## Passo 4 · Dados

O sistema começa vazio, só com as etapas do funil. Cadastre pelo próprio sistema ou use as importações de planilha (parceiros, municípios, tabelas de vendas).

## Como funciona o acesso

| Perfil | O que pode |
|---|---|
| Acesso mãe | Tudo, e administra usuários (tela Usuários) |
| admin, gestor, colaborador | Lê e altera o CRM; admin e gestor enviam apresentações |
| consulta | Só lê |
| parceiro | Só os terrenos liberados no cadastro do parceiro; nunca vê CPF/CNPJ de proprietários |

As regras ficam no banco (Row Level Security): valem mesmo que alguém tente acessar o Supabase por fora do site.

## O que mudou em relação ao sistema anterior (Skip/PocketBase)

| Recurso | Antes | Agora |
|---|---|---|
| Banco, login e anexos | PocketBase do Skip | Supabase |
| Rotas do servidor | Hooks do PocketBase | Função `backend` da Netlify |
| Recuperação de senha | Rota própria + Gmail do Skip | Supabase Auth (código por e-mail) |
| Apresentações por e-mail | Conector Gmail do Skip | SMTP (Gmail com senha de app) |
| Cadastrar com IA | IA do Skip | API do Claude. Lê PDF e imagens; Word/Excel/PowerPoint são guardados, mas não lidos (envie em PDF) |
| Google Agenda | Conector do Skip | Desativado. Para reativar é preciso um login Google (OAuth) próprio |
| Autenticação em 2 etapas | Tabelas próprias (não usadas pelas telas) | Removida |

## Atualizações

1. Você descreve a mudança, de preferência com um print da tela.
2. O Claude altera numa cópia de trabalho e testa (tipos, build e testes).
3. Você autoriza o commit.
4. Se a mudança cria campo novo no banco, o arquivo de migração é aplicado no Supabase primeiro (SQL Editor).
5. O código vai para o GitHub e a Netlify publica sozinha.

Para rodar localmente: `cp .env.example .env`, preencha, `pnpm install` e `npx netlify dev` (site e funções juntos).
