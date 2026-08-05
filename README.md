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
├── Dockerfile          # Imagem de produção (Node 22 alpine)
├── docker-compose.yml  # Stack Swarm da VPS (Traefik + rolling update)
├── .github/workflows/
│   └── deploy.yml      # CI/CD: build -> GHCR -> deploy na VPS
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

## Deploy (produção)

Roda em container na VPS da Doutor Digital, em **Docker Swarm atrás do Traefik**.
O deploy é contínuo: **todo push na `main`** que toque no app dispara o pipeline.

- **URL:** <https://premiacao-vps.doutordigitalconsultoria.com>
- **Banco:** database `premiacao` no Postgres 18 da VPS (serviço `kommodb_db`,
  alcançado pelo DNS interno da overlay `portainer-next` — não sai da máquina).

### Como o deploy acontece sem sair do ar

`.github/workflows/deploy.yml` tem dois jobs:

1. **build** (runner do GitHub) — builda a imagem e publica no GHCR com duas
   tags: o SHA do commit (imutável, é a que vai pro Swarm) e `latest`.
2. **deploy** (self-hosted runner na própria VPS) — roda `docker stack deploy`
   local, sem expor SSH no CI, e espera a convergência do rolling update.

O que garante o "sem derrubar o antigo" é o `update_config` do
`docker-compose.yml`:

```yaml
order: start-first        # sobe o container novo em paralelo ao antigo
failure_action: rollback  # se o novo não ficar healthy, volta pro antigo
```

O Swarm só tira o container antigo de rotação depois que o novo passa no
healthcheck (`GET /api/health`, que dá um `SELECT 1` no banco). Se o novo nunca
ficar saudável, o antigo continua servindo e o job do CI falha — nunca fica no ar
uma versão quebrada.

### Rollback manual

```bash
ssh root@<vps>
docker service rollback premiacao_web          # volta pra versão anterior
# ou fixar um commit específico:
docker service update --image ghcr.io/doutor-digital/premiacao-doutor-digital:<sha> premiacao_web
```

### Configuração na VPS

Os segredos ficam só em `/opt/doutordigital/premiacao/.env` (modo 600, fora do
Git). O `docker-compose.yml` versionado é a fonte da verdade da stack — o
workflow copia o do repo por cima do que está na VPS a cada deploy.

### Diagnóstico

```bash
docker service ps premiacao_web --no-trunc    # histórico de tasks e falhas
docker service logs -f premiacao_web          # logs da aplicação
```

## Segurança

- O `.env` está no `.gitignore` — **nunca commite credenciais**.
- O `.env.example` deve ter apenas placeholders.
- Se uma senha vazar (chat, log, screenshot), rotacione no painel do provedor
  e atualize o `.env` local.
- A API hoje é pública (sem autenticação). Se for exposta na internet, coloque
  atrás de um proxy com basic-auth ou implemente login.

## Licença

Uso interno Doutor Hérnia.
