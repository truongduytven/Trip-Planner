CREATE TABLE guest_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guest_expiry ON guest_sessions(expires_at);
CREATE TABLE trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES guest_sessions(id) ON DELETE CASCADE,
  title text NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  destination text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL CHECK(end_date >= start_date),
  timezone text NOT NULL,
  people integer NOT NULL CHECK(people>0),
  cover text NOT NULL,
  budget bigint NOT NULL CHECK(budget>=0),
  archived boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trip_owner ON trips(owner_id, archived, start_date);
CREATE TABLE trip_days (
  trip_id uuid REFERENCES trips ON DELETE CASCADE,
  day date NOT NULL,
  PRIMARY KEY(trip_id, day)
);
CREATE TABLE activities (
  trip_id uuid NOT NULL, day date NOT NULL,
  id uuid NOT NULL, position integer NOT NULL CHECK(position>=0),
  details jsonb NOT NULL CHECK(jsonb_typeof(details)='object'),
  cost bigint NOT NULL CHECK(cost>=0),
  PRIMARY KEY(trip_id,id), UNIQUE(trip_id,day,position),
  FOREIGN KEY(trip_id,day) REFERENCES trip_days ON DELETE CASCADE
);
CREATE TABLE checklist_groups (
  trip_id uuid REFERENCES trips ON DELETE CASCADE, id uuid NOT NULL,
  title text NOT NULL, position integer NOT NULL,
  PRIMARY KEY(trip_id,id), UNIQUE(trip_id,position)
);
CREATE TABLE checklist_items (
  trip_id uuid, group_id uuid NOT NULL, id uuid NOT NULL,
  title text NOT NULL, done boolean NOT NULL, position integer NOT NULL,
  PRIMARY KEY(trip_id,id), UNIQUE(trip_id,group_id,position),
  FOREIGN KEY(trip_id,group_id) REFERENCES checklist_groups ON DELETE CASCADE
);
CREATE TABLE expenses (
  trip_id uuid REFERENCES trips ON DELETE CASCADE, id uuid NOT NULL,
  activity_id uuid, category text NOT NULL, title text NOT NULL,
  planned bigint NOT NULL CHECK(planned>=0),
  actual bigint NOT NULL CHECK(actual>=0),
  PRIMARY KEY(trip_id,id),
  FOREIGN KEY(trip_id,activity_id) REFERENCES activities ON DELETE CASCADE,
  CHECK(activity_id IS NULL OR planned=0)
);
CREATE INDEX expense_activity ON expenses(trip_id,activity_id);
CREATE TABLE share_links (
  trip_id uuid PRIMARY KEY REFERENCES trips ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sync_operations (
  trip_id uuid REFERENCES trips ON DELETE CASCADE,
  operation_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(trip_id,operation_id)
);
CREATE TABLE seed_claims (
  token_hash text PRIMARY KEY, trip_id uuid NOT NULL UNIQUE REFERENCES trips ON DELETE CASCADE
);
