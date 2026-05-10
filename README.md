# Dockgres

Cliente web para explorar PostgreSQL (via Docker), com editor SQL, árvore de schema e grelha de resultados — em construção.

## Docker / Compose

**Pré-requisitos:** Docker e Docker Compose.

Subir Postgres e a stack de desenvolvimento:

```bash
docker compose up --build
```

- **postgres**: Postgres 17 (porta host `5432`), dados em volume `postgres_data`.
- **dockgres**: imagem definida no `Dockerfile`; expõe API na porta **3001** e o frontend Vite na **5173**. Variáveis em `docker-compose.yml` apontam para o serviço `postgres`.

Ficheiros relevantes: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `docker-compose.example.yml`.

- **Infra e scripts:** SQL de init em `infra/postgres/init/`; arranque local em `scripts/` (usado pelo compose).

## Backend

Código em `apps/backend/` (Fastify, SQLite local para estado da UI, integração Docker/`pg` para Postgres).

```bash
cd apps/backend
cp .env.example .env   # ajustar caminhos/credenciais
npm install
npm run dev
```

Por defeito a API escuta em **http://localhost:3001** (`PORT` no `.env`). Testes: `npm test`; build produção: `npm run build` → `npm start`.

Variáveis principais: ver `apps/backend/.env.example` (timeouts, limites de body, caminho `SQLITE_PATH`, socket Docker em Windows, etc.).

## Frontend

SPA em React + Vite + TypeScript em `apps/frontend/`.

```bash
cd apps/frontend
npm install
npm run dev
```

Por defeito o Vite serve em **http://localhost:5173** e faz proxy para a API em `:3001`. Testes: `npm test`; lint: `npm run lint`; build: `npm run build`.

### Interface (workspace)

- Painéis redimensionáveis (sidebar | editor | resultados) com handles de arrasto (`title` + `aria-label` nos separadores).
- Drawers laterais: histórico de queries, snippets SQL e queries favoritas.
- Barra de separadores de tabs do workspace (ordenar, renomear, fechar).

- **Sidebar:** ligações guardadas, cabeçalho com refresh, árvore de schemas/tabelas (metadados vindos da API).

### Editor SQL

- Painel com **Monaco Editor** e toolbar (executar, formatação básica, atalhos).
- **Completion** para keywords PostgreSQL e rotinas auxiliares de contexto.

### Resultados e edição

- Grelha paginável com tipos de célula (texto, número, boolean, JSON).
- Preparação de `SELECT` para grelha editável quando aplicável.
- Modais CRUD auxiliares (`tableCrud`).

### Estado, API e fluxos auxiliares

- Cliente HTTP em `services/api` com tipos alinhados ao backend.
- Estado do workspace (tabs, limites, tema) em `state/` + hooks dedicados.
- Ligações, importação CSV → Postgres, importação de ficheiros `.sql`, host de modais do workspace.

### Aplicação

- Entrada em `App.tsx`: orquestra **AppShell**, workspace (sidebar + editor + resultados), modais e integração com o backend.
- Páginas auxiliares: **Health** (`/health`) e **Definições** (`/settings`) para diagnóstico e preferências.
- Tema claro/escuro via `theme/themeProvider` e tokens CSS.

### Exemplos

- `teste.sql` na raiz — query simples para validar ligação ao Postgres de exemplo.
