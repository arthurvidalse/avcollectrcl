# AV Collectr

Loja de cartas avulsas de Pokémon TCG: catálogo público (vendas pelo WhatsApp) + painel administrativo com estoque, compras, vendas e financeiro.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind 4) · Supabase (Postgres, Auth, Storage) · Vercel.

## Estrutura

```
supabase/migrations/   SQL do banco (rodar em ordem)
supabase/tests/        testes das regras de negócio (Postgres local)
src/app/(loja)/        loja pública: /, /catalogo, /carta/[slug], /sobre, /como-comprar, /venda-sua-colecao
src/app/admin/         painel: /admin/login e /admin/* (protegido)
src/lib/               acesso a dados, formatação (R$, datas), tipos
```

## Regras do banco (resumo)

- `cards` = **anúncio** (carta + variante + idioma + condição, com preço). `inventory_units` = **cópia física**, com custo próprio e imutável.
- Compras e vendas nascem como **rascunho** e só mudam de estado pelas funções `confirm_purchase`, `cancel_purchase`, `confirm_sale`, `cancel_sale`. Confirmadas não são editadas nem apagadas: correção = cancelamento com estorno.
- Rateio de lote em centavos; a diferença de arredondamento vai para a unidade de maior valor (soma sempre exata). Ex.: R$ 300 + R$ 20 de frete, referências 200/50/50 → R$ 213,34 + 53,33 + 53,33.
- O público (chave anônima) só lê as views `public_catalog`, `public_sets` e `public_store_settings`. Custo, preço mínimo, fornecedor e lucro nunca saem do painel.
- Livro caixa (`financial_transactions`) nunca apaga; `audit_log` registra toda alteração.

Para apagar dados de teste antes de começar a operar: `supabase/scripts/limpar_dados_de_teste.sql` (definitivo, rodar uma vez só).

Rodar os testes do banco (precisa de Postgres 15+ local): `npm run test:db`.

## Como colocar no ar (passo a passo)

### 1. Supabase (banco de dados)
1. Crie uma conta em supabase.com e clique em **New project**. Região: **South America (São Paulo)**. Guarde a senha do banco num lugar seguro.
2. No menu lateral, abra **SQL Editor** → **New query**. Abra cada arquivo de `supabase/migrations/` **em ordem** (pelo nome), cole o conteúdo e clique em **Run**. Cada um deve terminar com "Success". Quando um arquivo novo aparecer nessa pasta, rode só o novo.
3. Crie seu usuário admin: **Authentication** → **Users** → **Add user** → **Create new user**, com seu e-mail e uma senha forte (marque "Auto Confirm User").
4. Volte ao **SQL Editor** e rode (trocando o e-mail):
   ```sql
   insert into public.user_roles (user_id)
   select id from auth.users where email = 'seu-email@exemplo.com';
   ```
5. Em **Authentication** → **Sign In / Providers**, desative **Allow new users to sign up** (não existe cadastro público).
6. Em **Project Settings** → **API**, copie a **Project URL** e a chave **anon public**. Elas vão na Vercel (passo 2). A chave anon é pública por natureza; a `service_role` **nunca** deve ser usada nem colada em lugar nenhum.

### 2. Vercel (hospedagem)
1. Crie uma conta em vercel.com entrando com o GitHub.
2. **Add New → Project**, escolha o repositório `avcollectrcl` e, antes de clicar em Deploy, abra **Environment Variables** e cadastre:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = chave anon public
   - `NEXT_PUBLIC_SITE_URL` = o endereço do site (ex.: `https://avcollectr.vercel.app`)
3. Clique em **Deploy**. Depois, entre em `/admin/login` com o usuário criado no passo 1.3.

### Desenvolvimento local
```bash
cp .env.example .env.local   # preencha as variáveis
npm install
npm run dev
```

---
Pokémon e seus personagens são marcas de seus respectivos proprietários. AV Collectr é uma loja independente, sem afiliação oficial.
