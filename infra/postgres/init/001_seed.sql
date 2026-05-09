CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  total NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO customers (name, email)
VALUES
  ('Ada Lovelace', 'ada@dockgres.local'),
  ('Grace Hopper', 'grace@dockgres.local')
ON CONFLICT (email) DO NOTHING;

INSERT INTO orders (customer_id, total, status)
SELECT c.id, 120.50, 'paid'
FROM customers c
WHERE c.email = 'ada@dockgres.local'
  AND NOT EXISTS (
    SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.total = 120.50
  );
