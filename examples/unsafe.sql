BEGIN;
CREATE INDEX idx_orders_customer ON orders (customer_id);
ALTER TABLE orders ADD COLUMN priority text NOT NULL;
ALTER TABLE orders ADD COLUMN token text DEFAULT gen_random_uuid() NOT NULL;
ALTER TABLE orders ALTER COLUMN priority SET NOT NULL;
CREATE INDEX CONCURRENTLY idx_orders_created ON orders (created_at);
COMMIT;
DELETE FROM orders;
