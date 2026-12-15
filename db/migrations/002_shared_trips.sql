-- All trips are now shared. Keep historical identifiers for existing rows.
ALTER TABLE trips
  ALTER COLUMN owner_id DROP NOT NULL,
  DROP CONSTRAINT trips_owner_id_fkey,
  ADD CONSTRAINT trips_owner_id_fkey FOREIGN KEY (owner_id)
    REFERENCES guest_sessions(id) ON DELETE SET NULL;

CREATE INDEX trips_start_updated ON trips(start_date, updated_at DESC);
