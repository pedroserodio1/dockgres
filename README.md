<div align="center">

# Dockgres

**Cliente SQL no navegador para Postgres no Docker** — Monaco, árvore de schema, grade de resultados, histórico e snippets.

[**Início rápido**](#docker-quickstart) · [**Dev local**](#dev-local) · [**Funcionalidades**](#funcionalidades)

<br/>

[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Node.js](https://img.shields.io/badge/Node-LTS-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logo=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Fastify](https://img.shields.io/badge/Fastify-000000?style=flat-square&logo=fastify&logoColor=white)](https://fastify.dev/)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](./LICENSE)

</div>

<br/>

> Menos idas e vindas entre IDE, **DBeaver**/pgAdmin e o Compose — uma ferramenta leve focada em SQL quando o Postgres já está nos containers.

---

## Índice

| Seção | Conteúdo |
|:------|:---------|
| [Motivação](#motivacao) | Por que o projeto existe |
| [Funcionalidades](#funcionalidades) | O que está incluído |
| [Stack](#stack) | Principais tecnologias |
| [Requisitos](#requisitos) | O que você precisa ter instalado |
| [Início rápido (Docker)](#docker-quickstart) | Um comando para subir tudo |
| [Dev local](#dev-local) | Backend / frontend sem Compose |
| [Interface](#workspace-ui) | Workspace, editor, resultados |
| [`teste.sql`](#teste-sql) | Script de demo / regressão |
| [Repositório](#repo-structure) | Pastas importantes |
| [Testes](#testes) | Como rodar |
| [Notas](#notas) | Windows, `.env`, etc. |

<a id="motivacao"></a>

## Motivação

Em projetos com **Docker Compose** (Postgres + API + outros serviços), o fluxo costuma ser sempre o mesmo:

1. Subir os containers  
2. Abrir **DBeaver**, **pgAdmin** ou outro cliente desktop  
3. Configurar conexão (host, porta, usuário, SSL…)  
4. Ficar alternando entre IDE, documentação e o cliente SQL  

Para **tarefas rápidas** — validar o seed, inspecionar uma tabela, testar uma query — isso vira **perda de tempo**. O Dockgres reúne isso **no mesmo contexto em que você já desenvolve**: menos cliques, mais iteração.

Ele não substitui um cliente enterprise para modelagem pesada ou times de dados; **complementa** seu setup quando você quer algo ágil e focado em SQL.

<a id="funcionalidades"></a>

## Funcionalidades

| | |
|:---:|:---|
| **Conexões** | Salvar e reutilizar conexões com o Postgres (localhost, rede Docker, etc.). |
| **Exploração** | Árvore de schemas/tabelas com atualização de metadados. |
| **SQL** | Editor **Monaco**, execução na conexão ativa e completion para PostgreSQL. |
| **Resultados** | Grade paginável; edição quando o fluxo permitir; preparação de `SELECT` para edição onde couber. |
| **Produtividade** | Histórico de queries, snippets, favoritos, importação CSV/SQL, tema claro/escuro. |
| **Operação** | Páginas **Health** / **Settings** para diagnosticar a API e preferências. |

O backend (**Fastify**) usa **`pg`** para falar com o Postgres e **SQLite** só para estado da própria interface (abas, conexões salvas etc.), separado do **banco** que você está desenvolvendo.

<a id="stack"></a>

## Stack

```
Frontend   React 19 · Vite · TypeScript · Monaco Editor · Tailwind
Backend    Fastify · Zod · better-sqlite3 (estado da UI) · pg · Dockerode
Infra      Docker Compose · Postgres 17 · scripts SQL de init
```

<a id="requisitos"></a>

## Requisitos

| Ambiente | Detalhe |
|:---------|:--------|
| **Docker + Compose** | Caminho recomendado: `docker compose up --build` |
| **Node.js (LTS)** | Necessário se você for rodar `apps/backend` ou `apps/frontend` **fora** do Compose |

<a id="docker-quickstart"></a>

## Início rápido com Docker

**Pré-requisitos:** Docker e Docker Compose.

Na raiz do repositório:

```bash
docker compose up --build
```

<details>
<summary><strong>Serviços e portas</strong> (clique para expandir)</summary>

| Serviço | Porta (host) | Observações |
|:--------|:-------------|:------------|
| **postgres** | `5432` | Postgres 17; volume `postgres_data`; scripts em `infra/postgres/init/` |
| **dockgres** (API) | `3001` | Fastify; variáveis apontam para o serviço `postgres` na rede do Compose |
| **dockgres** (Vite) | `5173` | Interface em modo dev dentro do container |

</details>

Arquivos principais: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `docker-compose.example.yml`.  
O script [`scripts/start-dev.sh`](./scripts/start-dev.sh) sobe backend + frontend quando o workspace está montado como volume.

<a id="dev-local"></a>

## Desenvolvimento local (sem Compose)

Útil para iterar só na API ou só no frontend com um Postgres que você já tenha rodando.

### Backend — `apps/backend`

```bash
cd apps/backend
cp .env.example .env   # ajustar socket Docker no Windows, credenciais, etc.
npm install
npm run dev
```

- API padrão: **http://localhost:3001** (`PORT` no `.env`)  
- Testes: `npm test` · Build: `npm run build` · Produção: `npm start`  
- Variáveis: [`apps/backend/.env.example`](./apps/backend/.env.example)

### Frontend — `apps/frontend`

```bash
cd apps/frontend
npm install
npm run dev
```

- UI: **http://localhost:5173** · Proxy `/api` → `:3001`  
- Testes: `npm test` · Lint: `npm run lint` · Build: `npm run build`

<a id="workspace-ui"></a>

## Interface do workspace

| Área | Descrição |
|:-----|:----------|
| **Layout** | Painéis redimensionáveis (sidebar · editor · resultados); separadores com `title` / `aria-label`. |
| **Drawers** | Histórico de queries, snippets SQL e favoritos. |
| **Tabs** | Vários workspaces em abas (criar, renomear, fechar, reordenar). |
| **Sidebar** | Conexões salvas; atualização da árvore; schemas e tabelas. |
| **Editor** | Monaco + barra de ferramentas; completion PostgreSQL. |
| **Resultados** | Grade com vários tipos de dado; modais CRUD (`tableCrud`) onde fizer sentido. |
| **Estado** | Cliente HTTP tipado, store, hooks; import CSV/SQL; modais globais. |
| **Rotas** | `App.tsx`; `/health` · `/settings`; tema via `theme/themeProvider`. |

<a id="teste-sql"></a>

## Script de exemplo (`teste.sql`)

O arquivo [**`teste.sql`**](./teste.sql) na raiz traz schema de demonstração (`dockgres_demo`), tipos, views, função de exemplo, dados **idempotentes** e vários blocos de consulta (JOINs com o seed, agregações, CTEs, funções de janela, JSONB).

Serve para:

- Validar a conexão depois do `docker compose up`  
- Testar manualmente o editor e a grade com tipos variados  
- Fazer regressão rápida sem abrir outro cliente só para colar SQL  

<a id="repo-structure"></a>

## Estrutura do repositório

```
dockgres/
├── apps/
│   ├── backend/       # API Fastify — editor, workspace, docker, settings, monitor
│   └── frontend/      # React + Vite + Monaco
├── infra/
│   └── postgres/init/ # SQL de inicialização do Postgres
├── scripts/           # Start em dev (Compose)
├── docker-compose.yml
├── docker-compose.example.yml
├── Dockerfile
├── LICENSE            # Licença MIT
└── teste.sql          # Demo / regressão manual
```

> Pastas como `docs/`, `prompts/` ou `tasks/` podem existir no seu clone para fluxo com IA; **não são obrigatórias** para rodar o projeto.

<a id="testes"></a>

## Testes

```bash
cd apps/backend  && npm test
cd apps/frontend && npm test
```

<a id="notas"></a>

## Notas

| Tema | Dica |
|:-----|:-----|
| **Windows** | O caminho do socket Docker no `.env` pode ser diferente do Linux — veja `DOCKER_SOCKET_PATH` em [`.env.example`](./apps/backend/.env.example). |
| **Segredos** | Não faça commit de credenciais reais; use `.env` local (ignorado pelo Git) e mantenha o `.env.example` atualizado para onboarding. |

---

## Licença

Este projeto está licenciado sob a **MIT License** — veja o arquivo [`LICENSE`](./LICENSE).

Copyright © 2026 Pedro Henrique Serôdio de Oliveira.

---

<div align="center">

**Dockgres** · Licença MIT · Para quem vive de Docker + Postgres

</div>
