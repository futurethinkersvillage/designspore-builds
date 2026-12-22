-- Staff console: sign-in by emailed link (no passwords), refunds, review notes.
BEGIN;

-- Only hashes are stored, so a copy of the database signs nobody in.
CREATE TABLE staff_links (
  token_hash TEXT PRIMARY KEY,
  staff_id   UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE staff_sessions (
  token_hash TEXT PRIMARY KEY,
  staff_id   UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A refund is a negative payment that points at the one it gives back.
ALTER TABLE payments
  ADD COLUMN refund_of   UUID REFERENCES payments(id),
  ADD COLUMN attempts    INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN recorded_by UUID REFERENCES staff(id),
  ADD CONSTRAINT payments_refund_sign CHECK (refund_of IS NULL OR amount_cents < 0);

ALTER TABLE reservations ADD COLUMN staff_notes TEXT;

COMMIT;
