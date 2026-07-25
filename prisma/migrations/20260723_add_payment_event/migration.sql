-- Create PaymentEvent table for payment webhook idempotency.
-- Already created in initial apply; this is a no-op idempotent replay.
CREATE TABLE IF NOT EXISTS "PaymentEvent" (
  id         TEXT    NOT NULL DEFAULT gen_random_uuid()::text,
  order_id   TEXT    NOT NULL,
  payment_id TEXT    NOT NULL UNIQUE,
  event      TEXT    NOT NULL,
  amount     INTEGER NOT NULL DEFAULT 0,
  notes      JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

