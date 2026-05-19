# Premiação Doutor Hérnia

Sistema de cálculo de premiação mensal para a rede de clínicas Doutor Hérnia.
Frontend mobile-first (HTML/JS puro) + backend Node.js/Express + PostgreSQL.

## Stack

- **Front:** `front.html` — página única, mobile-first, sem build step.
- **Back:** Node.js 20+, Express 4, driver `pg`.
- **Banco:** PostgreSQL 13+ (testado em Railway).
- **Persistência:** uma tabela `unit_months` com JSONB para os colaboradores.
  `localStorage` no navegador como fallback offline.

## Estrutura

```
.
├── front.html          # SPA mobile-first (servida em /)
├── docs.html           # Documentação web da API (servida em /docs.html)
├── server.js           # Express + rotas /api/*
├── db.js               # Pool pg + initSchema()
├── sql/
│   └── schema.sql      # Aplicado automaticamente no startup
├── package.json
├── .env.example
└── .gitignore
```

## Setup local

Pré-requisitos: Node 20+ e um banco PostgreSQL acessível.

```bash
# 1. instalar dependências
npm install

# 2. configurar credenciais
cp .env.example .env
# edite .env e cole sua DATABASE_URL
# se o banco exige SSL (Railway, Neon, Supabase), descomente PGSSL=true

# 3. subir o servidor (aplica o schema automaticamente)
npm start
```

Acesse:

- App: <http://localhost:3000>
- Documentação da API: <http://localhost:3000/docs.html>
- Health check: <http://localhost:3000/api/health>

## Scripts

| Comando            | O que faz                                          |
| ------------------ | -------------------------------------------------- |
| `npm start`        | Sobe o servidor (porta `PORT`, padrão 3000).       |
| `npm run dev`      | Igual ao start, com `--watch` (auto-reload).       |
| `npm run db:init`  | Aplica `sql/schema.sql` sem subir o servidor.      |

## Banco de dados

O schema é aplicado automaticamente toda vez que o servidor sobe — todos os
`CREATE` usam `IF NOT EXISTS`, então é seguro rodar várias vezes.

Tabela única:

```sql
unit_months (
  unit_id    TEXT,
  mes        TEXT,         -- "YYYY-MM", mínimo "2026-04"
  fat        NUMERIC(14,2),
  canc       NUMERIC(14,2),
  cons_uni   INTEGER,
  unit_v4    BOOLEAN,
  dc         JSONB,        -- { [colaboradorId]: { google, apres, ... } }
  updated_at TIMESTAMPTZ,
  PRIMARY KEY (unit_id, mes)
)
```

Os IDs das unidades válidas: `parauapebas`, `balsas`, `acailandia`,
`araguaina`, `maraba`, `imperatriz`, `canaa`, `porto`.

## API

Resumo (detalhe completo em `/docs.html`):

| Método | Rota                              | O que faz                                  |
| ------ | --------------------------------- | ------------------------------------------ |
| GET    | `/api/health`                     | Checa conexão com o banco.                 |
| GET    | `/api/months/:mes`                | Dados de todas as unidades em um mês.      |
| GET    | `/api/units/:uid/months/:mes`     | Dados de uma unidade em um mês.            |
| PUT    | `/api/units/:uid/months/:mes`     | Upsert dos dados da unidade no mês.        |
| DELETE | `/api/units/:uid/months/:mes`     | Apaga o registro do mês para a unidade.    |

## Deploy

### Railway (mais simples)

1. `git init && git add . && git commit -m "init"`
2. Push para um repositório do GitHub.
3. railway.app → **New Project** → **Deploy from GitHub repo**.
4. **Add → Database → PostgreSQL** (a variável `DATABASE_URL` é injetada
   automaticamente no serviço).
5. Em **Variables**, adicione `PGSSL=true`.
6. **Settings → Networking → Generate Domain**.

### VPS com PM2

```bash
git clone <repo> && cd premiacao-doutor-digital
npm install --omit=dev
# criar .env com DATABASE_URL e PGSSL=true
npm install -g pm2
pm2 start server.js --name premiacao
pm2 save && pm2 startup
```

Sirva por trás de nginx + certbot para HTTPS.

## Segurança

- O `.env` está no `.gitignore` — **nunca commite credenciais**.
- O `.env.example` deve ter apenas placeholders.
- Se uma senha vazar (chat, log, screenshot), rotacione no painel do provedor
  e atualize o `.env` local.
- A API hoje é pública (sem autenticação). Se for exposta na internet, coloque
  atrás de um proxy com basic-auth ou implemente login.

## Licença

Uso interno Doutor Hérnia.
