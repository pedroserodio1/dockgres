-- =============================================================================
-- Dockgres — script de demonstração / regressão manual no Postgres
-- Executa por blocos ou na íntegra (transação opcional no final).
-- Compatível com o seed em infra/postgres/init/001_seed.sql (customers, orders).
-- =============================================================================

-- Extensões úteis (ignora se já existirem)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1) Schema e tipos
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS dockgres_demo;

DO $$
BEGIN
  CREATE TYPE dockgres_demo.order_line_status AS ENUM ('pending', 'packed', 'shipped');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- -----------------------------------------------------------------------------
-- 2) Tabelas com tipos variados (JSONB, arrays, boolean, interval, UUID)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dockgres_demo.categories (
  id          SMALLSERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  label       TEXT NOT NULL,
  meta        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dockgres_demo.products (
  id           BIGSERIAL PRIMARY KEY,
  sku          TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  description  TEXT,
  price        NUMERIC(12, 4) NOT NULL CHECK (price >= 0),
  stock        INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  tags         TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  specs        JSONB NOT NULL DEFAULT '{}'::jsonb,
  warranty     INTERVAL,
  is_bundle    BOOLEAN NOT NULL DEFAULT FALSE,
  external_id  UUID DEFAULT uuid_generate_v4(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dockgres_demo.product_categories (
  product_id   BIGINT NOT NULL REFERENCES dockgres_demo.products (id) ON DELETE CASCADE,
  category_id  SMALLINT NOT NULL REFERENCES dockgres_demo.categories (id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);

-- Liga pedidos do seed público a linhas de produto
CREATE TABLE IF NOT EXISTS dockgres_demo.order_items (
  id           BIGSERIAL PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES public.orders (id) ON DELETE CASCADE,
  product_id   BIGINT NOT NULL REFERENCES dockgres_demo.products (id),
  qty          INTEGER NOT NULL CHECK (qty > 0),
  unit_price   NUMERIC(12, 4) NOT NULL,
  discount     NUMERIC(5, 4) NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= 1),
  status       dockgres_demo.order_line_status NOT NULL DEFAULT 'pending',
  note         TEXT,
  inserted_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dockgres_demo.audit_log (
  id           BIGSERIAL PRIMARY KEY,
  entity       TEXT NOT NULL,
  entity_id    TEXT NOT NULL,
  payload      JSONB NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3) Vista e função (para testar metadados + SELECT sobre objetos derivados)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW dockgres_demo.v_order_totals AS
SELECT
  o.id AS order_id,
  o.status AS order_status,
  c.name AS customer_name,
  c.email,
  o.total::NUMERIC(14, 4) AS order_total_reported,
  COALESCE(SUM(oi.qty * oi.unit_price * (1 - oi.discount)), 0)::NUMERIC(14, 4) AS sum_items,
  COUNT(oi.id) FILTER (WHERE oi.id IS NOT NULL) AS line_count
FROM public.orders o
JOIN public.customers c ON c.id = o.customer_id
LEFT JOIN dockgres_demo.order_items oi ON oi.order_id = o.id
GROUP BY o.id, o.status, c.name, c.email, o.total;

CREATE OR REPLACE FUNCTION dockgres_demo.fn_product_margin(p_product_id BIGINT)
RETURNS NUMERIC(14, 4)
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE(price * (1 - COALESCE((specs->>'cost_ratio')::NUMERIC, 0)), price)
  FROM dockgres_demo.products
  WHERE id = p_product_id;
$$;

-- -----------------------------------------------------------------------------
-- 4) Dados idempotentes (podem re-correr com segurança razoável)
-- -----------------------------------------------------------------------------
INSERT INTO dockgres_demo.categories (slug, label, meta)
VALUES
  ('sql', 'SQL & dados', '{"level": "core"}'::jsonb),
  ('ops', 'Operações', '{"level": "extra"}'::jsonb)
ON CONFLICT (slug) DO UPDATE SET
  label = EXCLUDED.label,
  meta = dockgres_demo.categories.meta || EXCLUDED.meta;

INSERT INTO dockgres_demo.products (sku, name, description, price, stock, tags, specs, warranty, is_bundle)
VALUES
  (
    'DG-SQL-001',
    'Manual Dockgres',
    'Referência rápida para queries de teste.',
    49.9000,
    120,
    ARRAY['book', 'reference'],
    '{"cost_ratio": 0.25, "edition": 2026}'::jsonb,
    INTERVAL '2 years',
    FALSE
  ),
  (
    'DG-KIT-PRO',
    'Kit Profissional',
    'Bundle com extras JSON.',
    199.9900,
    40,
    ARRAY['bundle', 'pro'],
    '{"cost_ratio": 0.18, "components": ["adapter", "case"]}'::jsonb,
    NULL,
    TRUE
  ),
  (
    'DG-USB-C',
    'Cabo USB-C',
    NULL,
    12.5000,
    500,
    ARRAY['cable', 'hardware'],
    '{"length_m": 1.5}'::jsonb,
    INTERVAL '6 months',
    FALSE
  )
ON CONFLICT (sku) DO UPDATE SET
  name = EXCLUDED.name,
  price = EXCLUDED.price,
  stock = EXCLUDED.stock,
  tags = EXCLUDED.tags,
  specs = dockgres_demo.products.specs || EXCLUDED.specs,
  updated_at = NOW();

-- Associações produto ↔ categoria
INSERT INTO dockgres_demo.product_categories (product_id, category_id)
SELECT p.id, c.id
FROM dockgres_demo.products p
CROSS JOIN dockgres_demo.categories c
WHERE p.sku = 'DG-SQL-001' AND c.slug = 'sql'
ON CONFLICT DO NOTHING;

INSERT INTO dockgres_demo.product_categories (product_id, category_id)
SELECT p.id, c.id
FROM dockgres_demo.products p
CROSS JOIN dockgres_demo.categories c
WHERE p.sku IN ('DG-KIT-PRO', 'DG-USB-C') AND c.slug IN ('sql', 'ops')
ON CONFLICT DO NOTHING;

-- Linhas de pedido ligadas ao primeiro pedido do seed (se existir)
INSERT INTO dockgres_demo.order_items (order_id, product_id, qty, unit_price, discount, status, note)
SELECT o.id, p.id, 2, p.price, 0.05, 'packed', 'demo line'
FROM public.orders o
JOIN dockgres_demo.products p ON p.sku = 'DG-SQL-001'
WHERE o.id = (SELECT MIN(id) FROM public.orders)
  AND NOT EXISTS (
    SELECT 1 FROM dockgres_demo.order_items oi
    WHERE oi.order_id = o.id AND oi.product_id = p.id
  );

INSERT INTO dockgres_demo.audit_log (entity, entity_id, payload)
VALUES (
  'script',
  'teste.sql',
  jsonb_build_object('run', 'dockgres_demo', 'at', NOW())
);

-- -----------------------------------------------------------------------------
-- 5) Consultas de verificação — cobertura: JOIN, agregações, CTE, janelas, JSON
-- -----------------------------------------------------------------------------

-- 5.1 Base pública (seed) + demo
SELECT
  c.id,
  c.name,
  c.email,
  o.id AS order_id,
  o.total,
  o.status
FROM public.customers c
LEFT JOIN public.orders o ON o.customer_id = c.id
ORDER BY c.id, o.id;

-- 5.2 Produtos com categorias (ARRAY + JSONB)
SELECT
  p.sku,
  p.name,
  p.price,
  p.tags,
  p.specs->>'edition' AS edition,
  ARRAY_AGG(c.label ORDER BY c.slug) AS category_labels
FROM dockgres_demo.products p
LEFT JOIN dockgres_demo.product_categories pc ON pc.product_id = p.id
LEFT JOIN dockgres_demo.categories c ON c.id = pc.category_id
GROUP BY p.id
ORDER BY p.sku;

-- 5.3 Itens de pedido com total por linha
SELECT
  oi.id,
  oi.order_id,
  p.sku,
  oi.qty,
  oi.unit_price,
  oi.discount,
  (oi.qty * oi.unit_price * (1 - oi.discount))::NUMERIC(14, 4) AS line_total,
  oi.status
FROM dockgres_demo.order_items oi
JOIN dockgres_demo.products p ON p.id = oi.product_id
ORDER BY oi.order_id, oi.id;

-- 5.4 Vista: totais vs soma de linhas
SELECT *
FROM dockgres_demo.v_order_totals
ORDER BY order_id;

-- 5.5 CTE + ranking (funções de janela)
WITH ranked AS (
  SELECT
    p.sku,
    p.price,
    p.stock,
    ROW_NUMBER() OVER (ORDER BY p.price DESC) AS price_rank,
    SUM(p.stock) OVER () AS total_stock_all
  FROM dockgres_demo.products p
)
SELECT * FROM ranked ORDER BY price_rank;

-- 5.6 JSONB e texto
SELECT
  sku,
  specs,
  specs @> '{"edition": 2026}' AS has_edition_2026,
  jsonb_path_exists(specs, '$.components[*] ? (@ == "adapter")') AS jsonpath_adapter
FROM dockgres_demo.products;

-- 5.7 Função SQL
SELECT
  sku,
  price AS list_price,
  dockgres_demo.fn_product_margin(id) AS computed_margin_proxy
FROM dockgres_demo.products
ORDER BY sku;

-- 5.8 Subquery correlacionada vs EXISTS
SELECT c.name
FROM public.customers c
WHERE EXISTS (
  SELECT 1
  FROM public.orders o
  WHERE o.customer_id = c.id
    AND o.total > (SELECT AVG(total) FROM public.orders)
);

-- 5.9 Audit mais recente
SELECT *
FROM dockgres_demo.audit_log
ORDER BY created_at DESC
LIMIT 5;

-- =============================================================================
-- Fim — ajusta filtros ou adiciona mais blocos UPDATE/DELETE em ambiente de teste.
-- =============================================================================
