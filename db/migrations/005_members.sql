-- Guest accounts, memberships and credits in use, own prices, and settings
-- that staff can change without a programmer.
BEGIN;

CREATE TABLE settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_by UUID REFERENCES staff(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Guests sign in with an emailed link, like staff. Only hashes are stored.
CREATE TABLE guest_links (
  token_hash TEXT PRIMARY KEY,
  email      CITEXT NOT NULL,
  next_path  TEXT,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE guest_sessions (
  token_hash TEXT PRIMARY KEY,
  guest_id   UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE memberships
  ADD COLUMN plan        TEXT,
  ADD COLUMN price_cents BIGINT,
  ADD COLUMN stripe_session_id TEXT,
  ADD COLUMN test        BOOLEAN NOT NULL DEFAULT FALSE,   -- bought with test money: worth nothing when live
  DROP CONSTRAINT memberships_status_check,
  ADD CONSTRAINT memberships_status_check CHECK (status IN ('pending','active','lapsed','cancelled')),
  -- The rule in the database: a founding tier is always equity-linked, so it always needs a staff member.
  ADD CONSTRAINT founding_is_equity CHECK ((tier LIKE 'founding%') = equity_linked);

ALTER TABLE payments
  ADD COLUMN membership_id UUID REFERENCES memberships(id),
  DROP CONSTRAINT payments_method_check,
  ADD CONSTRAINT payments_method_check CHECK (method IN ('card','cash','credits','clover','transfer','refund','checkfront'));

-- What each tier gets is data. 'entitlement' rows say how much of what, each season.
ALTER TABLE perks
  ADD COLUMN account_type TEXT,
  DROP CONSTRAINT perks_kind_check,
  ADD CONSTRAINT perks_kind_check CHECK (kind IN
    ('rate_discount','booking_window','long_weekend_priority','addon_discount','fee_waiver','guest_passes','entitlement'));

-- UNIQUE treats NULLs as different, so wallets and house accounts need their own.
CREATE UNIQUE INDEX ledger_wallet_idx ON ledger_accounts(guest_id, account_type) WHERE membership_year IS NULL AND guest_id IS NOT NULL;
CREATE UNIQUE INDEX ledger_house_idx  ON ledger_accounts(account_type, denomination) WHERE guest_id IS NULL;
INSERT INTO ledger_accounts (account_type, denomination)
  SELECT t, d FROM unnest(ARRAY['house_issuance','house_redemption']) t, unnest(ARRAY['cents','nights','rounds','sessions']) d;

-- Our own price list. Used once the resort stops using Checkfront.
CREATE TABLE products (
  item        INTEGER PRIMARY KEY,         -- the same numbers as before, so nothing else changes
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('stay','extra','office')),
  price_cents BIGINT NOT NULL CHECK (price_cents > 0),
  stock       INTEGER,                     -- extras: how many each day. NULL = no limit. Stays count their spots.
  sort        INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE price_periods (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item        INTEGER NOT NULL REFERENCES products(item),
  starts_on   DATE NOT NULL,
  ends_on     DATE NOT NULL,               -- the last night at this price
  price_cents BIGINT NOT NULL CHECK (price_cents > 0),
  CHECK (ends_on >= starts_on),
  EXCLUDE USING gist (item WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
);
-- Read from Checkfront on 2026-12-26: the same on every date and for every length of stay.
INSERT INTO products (item, name, kind, price_cents, stock, sort) VALUES
  (1,'Creekside RV site','stay',6500,NULL,1), (2,'Full service RV site','stay',6500,NULL,2), (140,'Small RV site','stay',6000,NULL,3),
  (13,'Field RV site','stay',5000,NULL,4), (60,'Regular tent site','stay',4000,NULL,5), (3,'Covered tent site','stay',4500,NULL,6),
  (131,'Creekside tent site with power','stay',6000,NULL,7), (132,'Glamping dome','stay',14900,NULL,8), (12,'Sleeping cabin','stay',7000,NULL,9),
  (127,'Fifth wheel camper','stay',16000,NULL,10), (54,'Horse corral with RV site','stay',5500,NULL,11),
  (139,'Private sauna session','extra',5000,1,20), (18,'9 holes','extra',3000,NULL,21), (19,'18 holes','extra',4500,NULL,22),
  (17,'Golf cart, 9 holes','extra',2500,16,23), (57,'Golf cart, 18 holes','extra',4000,16,24), (126,'Disc golf game','extra',1000,NULL,25),
  (20,'Firewood bundle','office',1500,NULL,30), (66,'Bag of ice','office',500,NULL,31), (130,'Laundry, per load','office',700,NULL,32);

-- Spots that Checkfront knows and this site does not sell. A copied stay needs somewhere to be.
INSERT INTO unit_categories (slug, name, kind, sort_order) VALUES ('other-spots','Other spots','other',99) ON CONFLICT (slug) DO NOTHING;

COMMIT;
