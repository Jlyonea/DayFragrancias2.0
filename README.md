# DayFragrancias 2.0

Catálogo de perfumes da DayFragrancias na stack **Vercel + Supabase**:

- `web/` — SPA em Vite + React + TypeScript (loja em `/store`, hub do vendedor em `/admin`, atualização do catálogo em `/admin/catalogo`).
- `supabase/` — banco Postgres (`migrations/`) e Edge Functions em Deno (`functions/`): `catalog` (pública), `seller-auth` (login por PIN) e `catalog-admin` (planilha, prévia, publicar, desfazer, fotos).
- `docs/api.md` — contrato da API entre o front-end e as functions.
- `docs/catalogo/planilha-modelo-catalogo.xlsx` — modelo da planilha do catálogo.

## Supabase

1. Crie o projeto e rode as migrations (`supabase link --project-ref <ref>` e `supabase db push`, ou cole no SQL Editor o SQL de cada arquivo de `supabase/migrations`, em ordem de nome).
2. **Storage**: crie o bucket **público** `catalogo` (ou outro nome em `S3_BUCKET`). Em *Storage → Settings → S3 Connection*, ative o protocolo S3 e gere um par de chaves (Access key / Secret key).
3. **Secrets das functions** (*Edge Functions → Secrets* ou `supabase secrets set`):

   | Nome | Valor |
   |---|---|
   | `SELLER_PIN` | PIN do vendedor |
   | `SELLER_TOKEN_SECRET` | texto aleatório longo (assinatura do token de login) |
   | `S3_ENDPOINT` | `https://<ref>.storage.supabase.co/storage/v1/s3` |
   | `S3_REGION` | região do projeto (ex.: `sa-east-1`) |
   | `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | chaves S3 do passo 2 |
   | `S3_BUCKET` | `catalogo` (opcional) |
   | `ALLOWED_ORIGINS` | domínios do site separados por vírgula (ex.: `https://dayfragrancias.com.br`) |

   `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` já existem nas functions.
4. Publique as functions: `supabase functions deploy catalog seller-auth catalog-admin`.

## Vercel

1. Importe o repositório e defina **Root Directory = `web`** (framework Vite; build `npm run build`, saída `dist`).
2. Variáveis de ambiente (veja `web/.env.example`):

   | Nome | Valor |
   |---|---|
   | `VITE_FUNCTIONS_URL` | `https://<ref>.supabase.co/functions/v1` |
   | `VITE_SUPABASE_ANON_KEY` | chave publishable/anon do projeto (opcional) |
   | `VITE_WHATSAPP_PHONE` | número com DDI, só dígitos (ex.: `5511999999999`) |
   | `VITE_CONTACT_INSTAGRAM` | perfil do Instagram, sem `@` |
   | `VITE_CONTACT_EMAIL` | e-mail de contato |

3. Domínio próprio: *Project → Settings → Domains* e aponte o DNS como a Vercel indicar.

## Desenvolvimento local

```powershell
# Front-end
cd web
npm install
npm run dev      # http://localhost:5173
npm run test     # Vitest
npm run build

# Functions (Deno)
deno test --config supabase/functions/deno.json --allow-read --allow-env supabase/functions
deno check --config supabase/functions/deno.json supabase/functions/catalog/index.ts supabase/functions/seller-auth/index.ts supabase/functions/catalog-admin/index.ts
supabase functions serve --env-file supabase/functions/.env   # requer Supabase CLI + Docker
```
