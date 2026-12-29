-- Guide and notices, arrival without the office, requests from guests,
-- calendars of other booking sites, and visitor statistics.
BEGIN;

CREATE TABLE notices (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  urgent     BOOLEAN NOT NULL DEFAULT FALSE,
  starts_on  DATE NOT NULL,
  ends_on    DATE,                         -- the last day it shows
  created_by UUID REFERENCES staff(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE guide_sections (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  sort       INTEGER NOT NULL DEFAULT 0,
  updated_by UUID REFERENCES staff(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Only facts that the resort already published. The hospital is from interiorhealth.ca, 2026-12-28.
INSERT INTO guide_sections (title, body, sort) VALUES
  ('When you arrive', E'Come to the office first. It is open until 7 pm every day.\n\nIf you arrive later, find your name and site number on the office door. Go to your site, and check in the next morning.', 1),
  ('Phone and WIFI', E'Phone signal is weak in the valley.\n\nThe serviced RV sites and the fifth wheel camper have WIFI. The field and the tent sites do not.', 2),
  ('Washrooms, showers and laundry', E'All guests can use the hot showers and the washrooms. Laundry costs $7 a load.', 3),
  ('Firewood and ice', E'The office sells firewood for $15 a bundle, and ice for $5 a bag.', 4),
  ('Sani-dump', E'The sani-dump is free for guests with an RV.', 5),
  ('Golf, disc golf and sauna', E'Ask the office for a time. You can also rent golf carts and clubs there.', 6),
  ('In an emergency', E'Call 911. Tell them the address: 6624 Clearwater Valley Road, Clearwater, BC.\n\nThe nearest hospital is Dr. Helmcken Memorial Hospital, 640 Park Drive, Clearwater, (250) 674-2244. Its emergency department closes at times, so call before you drive there.', 7);

-- A guest who proved a stay with its code and last name. Works for stays in Checkfront too.
CREATE TABLE stay_passes (
  token_hash     TEXT PRIMARY KEY,
  code           TEXT NOT NULL,
  name           TEXT NOT NULL,
  spots          JSONB NOT NULL,           -- [{spot, site, from, to}]
  reservation_id UUID REFERENCES reservations(id),
  expires_at     TIMESTAMPTZ NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE arrivals (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code           TEXT NOT NULL,
  name           TEXT NOT NULL,
  spot           TEXT NOT NULL,
  on_day         DATE NOT NULL,
  reservation_id UUID REFERENCES reservations(id),
  seen_by        UUID REFERENCES staff(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (code, on_day)
);

CREATE TABLE requests (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code           TEXT NOT NULL,
  name           TEXT NOT NULL,
  spot           TEXT NOT NULL,
  reservation_id UUID REFERENCES reservations(id),
  item           INTEGER REFERENCES products(item),    -- NULL = a question or a problem
  qty            INTEGER NOT NULL DEFAULT 1 CHECK (qty BETWEEN 1 AND 20),
  price_cents    BIGINT,                   -- for one, without GST, when it was asked
  wanted         TEXT,
  note           TEXT,
  status         TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','done','declined','cancelled')),
  reply          TEXT,
  billed         BOOLEAN NOT NULL DEFAULT FALSE,
  handled_by     UUID REFERENCES staff(id),
  handled_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX requests_new_idx ON requests(created_at) WHERE status = 'new';
CREATE INDEX requests_code_idx ON requests(code);

-- Other booking sites (Airbnb, Booking.com and so on) read our calendar, and we read theirs.
CREATE TABLE calendars (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id    UUID NOT NULL REFERENCES inventory_units(id),
  name       TEXT NOT NULL,
  token      TEXT NOT NULL UNIQUE,         -- the secret part of our address
  url        TEXT,                         -- their address
  last_ok    TIMESTAMPTZ,
  problem    TEXT,
  created_by UUID REFERENCES staff(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE unit_blocks ADD COLUMN calendar_id UUID REFERENCES calendars(id) ON DELETE CASCADE;

ALTER TABLE reservations
  ADD COLUMN arrival_mail_at    TIMESTAMPTZ,
  ADD COLUMN arrival_mail_tries INTEGER NOT NULL DEFAULT 0;

-- Visitor statistics. We never store an IP address.
ALTER TABLE events DROP COLUMN ip, ADD COLUMN source TEXT, ADD COLUMN device TEXT;
CREATE INDEX events_time_idx ON events(occurred_at);
CREATE INDEX events_session_idx ON events(session_id, occurred_at);

COMMIT;
