-- Online checkout: holds, payment links, and one row per bookable spot.
--
-- 1. Pooled units (a field with capacity 79) could hold only ONE booking,
--    because the no-overlap constraint ignores capacity. Every spot is now its
--    own capacity-1 unit, so one constraint protects all of them.
-- 2. A cancelled stay kept blocking its site. The constraint now covers only
--    rows that are `active`, and a trigger keeps `active` in step with status.

BEGIN;

ALTER TABLE inventory_units ADD COLUMN product_item INTEGER;  -- Checkfront parent product
CREATE INDEX inventory_units_product_idx ON inventory_units(product_item) WHERE active;

ALTER TABLE reservations
  ADD COLUMN held_until         TIMESTAMPTZ,
  ADD COLUMN access_token       TEXT UNIQUE,
  ADD COLUMN contact            JSONB NOT NULL DEFAULT '{}',   -- as typed for this stay
  ADD COLUMN stripe_session_id  TEXT,
  ADD COLUMN balance_session_id TEXT,
  ADD COLUMN confirmation_sent_at TIMESTAMPTZ,
  ADD COLUMN needs_review       TEXT;                          -- staff must look at this one
ALTER TABLE reservations DROP CONSTRAINT reservations_status_check;
ALTER TABLE reservations ADD CONSTRAINT reservations_status_check CHECK
  (status IN ('held','expired','pending','confirmed','checked_in','checked_out','cancelled','no_show'));
CREATE INDEX reservations_held_idx ON reservations(held_until) WHERE status = 'held';

ALTER TABLE reservation_units ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE reservation_units DROP CONSTRAINT reservation_units_no_overlap;
-- The August import is history: live Checkfront data covers those stays until
-- cutover, when a fresh import runs. Until then it must not block anything.
UPDATE reservation_units ru SET active = FALSE
  FROM reservations r
 WHERE r.id = ru.reservation_id
   AND (r.status IN ('cancelled','no_show') OR r.channel = 'checkfront_migration');
ALTER TABLE reservation_units ADD CONSTRAINT reservation_units_no_overlap
  EXCLUDE USING gist (unit_id WITH =, stay WITH &&) WHERE (active);

CREATE FUNCTION sync_reservation_units_active() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IN ('cancelled','no_show','expired') THEN
    UPDATE reservation_units SET active = FALSE WHERE reservation_id = NEW.id AND active;
  ELSIF OLD.status IN ('cancelled','no_show','expired') THEN
    -- Fails with an exclusion error if somebody else has the spot now. Intended.
    UPDATE reservation_units SET active = TRUE WHERE reservation_id = NEW.id AND NOT active;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER reservations_status_units AFTER UPDATE OF status ON reservations
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION sync_reservation_units_active();

-- ------------------------------------------------------------ inventory ---

INSERT INTO unit_categories (slug, name, kind, picks_specific_unit, sort_order) VALUES
  ('creekside-rv','Creekside RV Sites','rv',TRUE,1), ('full-service-rv','Full Service RV Sites','rv',TRUE,2),
  ('small-rv','Small RV Sites','rv',TRUE,3), ('rv-camping','Field RV Sites','rv',FALSE,4),
  ('tenting','Tent Sites','tent',FALSE,5), ('glamping-dome','Glamping Dome','lodging',FALSE,6),
  ('sleeping-cabins','Sleeping Cabins','lodging',FALSE,7), ('trailer','Fifth Wheel Camper','lodging',FALSE,8),
  ('horse-corrals','Horse Corral + RV Site','rv',FALSE,9)
ON CONFLICT (slug) DO NOTHING;

UPDATE inventory_units SET category_id = (SELECT id FROM unit_categories WHERE slug = 'small-rv')
 WHERE label IN ('1','2','121','128')
   AND category_id IN (SELECT id FROM unit_categories WHERE slug IN ('creekside-rv','full-service-rv'));

-- The old pooled rows stay for the record, out of use.
UPDATE inventory_units SET active = FALSE
 WHERE category_id IN (SELECT id FROM unit_categories WHERE NOT picks_specific_unit);

INSERT INTO inventory_units (category_id, label, product_item)
SELECT c.id, v.label, v.item
  FROM (
    SELECT 'creekside-rv' slug, 1 item, n::text label FROM unnest(ARRAY[3,4,5,6,7,8,9,10]) n
    UNION ALL SELECT 'creekside-rv', 1, n::text FROM generate_series(101,120) n
    UNION ALL SELECT 'full-service-rv', 2, n::text FROM unnest(ARRAY[122,123,124,125,127]) n
    UNION ALL SELECT 'small-rv', 140, n::text FROM unnest(ARRAY[1,2,121,128]) n
    UNION ALL SELECT 'rv-camping', 13, 'Field ' || n FROM generate_series(1,30) n
    -- Checkfront does not limit regular tents. 60 is a ceiling, not a count.
    UNION ALL SELECT 'tenting', 60, 'Tent ' || n FROM generate_series(1,60) n
    UNION ALL SELECT 'tenting', 3, 'Covered tent ' || n FROM generate_series(1,3) n
    UNION ALL SELECT 'tenting', 131, 'Powered tent ' || n FROM generate_series(1,2) n
    UNION ALL SELECT 'glamping-dome', 132, 'Dome'
    UNION ALL SELECT 'sleeping-cabins', 12, 'Cabin ' || n FROM generate_series(1,3) n
    UNION ALL SELECT 'trailer', 127, 'Fifth wheel'
    UNION ALL SELECT 'horse-corrals', 54, 'Corral ' || n FROM generate_series(1,20) n
  ) v JOIN unit_categories c ON c.slug = v.slug
ON CONFLICT (category_id, label) DO UPDATE SET product_item = EXCLUDED.product_item, active = TRUE;

COMMIT;
