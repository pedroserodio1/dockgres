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
