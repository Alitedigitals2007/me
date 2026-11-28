-- COMPLETE FIX for events table
-- Run this directly in your database console (Neon, pgAdmin, psql, DBeaver, etc.)
-- This handles all edge cases: missing columns, stray columns, NOT NULL issues

-- 1. First, drop any stray "name" column if it exists (from old partial migrations)
ALTER TABLE events DROP COLUMN IF EXISTS name;

-- 2. Add all required columns as nullable first (never fails)
ALTER TABLE events ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS cover_image TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS start_time TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS end_date DATE;
ALTER TABLE events ADD COLUMN IF NOT EXISTS end_time TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS is_featured BOOLEAN;
ALTER TABLE events ADD COLUMN IF NOT EXISTS status TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

-- 3. Backfill defaults for any NULL values in existing rows
UPDATE events SET title = '' WHERE title IS NULL;
UPDATE events SET description = '' WHERE description IS NULL;
UPDATE events SET cover_image = '' WHERE cover_image IS NULL;
UPDATE events SET start_date = CURRENT_DATE WHERE start_date IS NULL;
UPDATE events SET start_time = '' WHERE start_time IS NULL;
UPDATE events SET end_date = CURRENT_DATE WHERE end_date IS NULL;
UPDATE events SET end_time = '' WHERE end_time IS NULL;
UPDATE events SET location = '' WHERE location IS NULL;
UPDATE events SET is_featured = false WHERE is_featured IS NULL;
UPDATE events SET status = 'published' WHERE status IS NULL;
UPDATE events SET created_at = now() WHERE created_at IS NULL;
UPDATE events SET updated_at = now() WHERE updated_at IS NULL;

-- 4. Now add NOT NULL constraints (safe because no NULLs remain)
ALTER TABLE events ALTER COLUMN title SET NOT NULL;
ALTER TABLE events ALTER COLUMN description SET NOT NULL;
ALTER TABLE events ALTER COLUMN cover_image SET NOT NULL;
ALTER TABLE events ALTER COLUMN start_date SET NOT NULL;
ALTER TABLE events ALTER COLUMN start_time SET NOT NULL;
ALTER TABLE events ALTER COLUMN end_date SET NOT NULL;
ALTER TABLE events ALTER COLUMN end_time SET NOT NULL;
ALTER TABLE events ALTER COLUMN location SET NOT NULL;
ALTER TABLE events ALTER COLUMN is_featured SET NOT NULL;
ALTER TABLE events ALTER COLUMN status SET NOT NULL;
ALTER TABLE events ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE events ALTER COLUMN updated_at SET NOT NULL;

-- 5. Add defaults for future inserts
ALTER TABLE events ALTER COLUMN title SET DEFAULT '';
ALTER TABLE events ALTER COLUMN description SET DEFAULT '';
ALTER TABLE events ALTER COLUMN cover_image SET DEFAULT '';
ALTER TABLE events ALTER COLUMN start_date SET DEFAULT CURRENT_DATE;
ALTER TABLE events ALTER COLUMN start_time SET DEFAULT '';
ALTER TABLE events ALTER COLUMN end_date SET DEFAULT CURRENT_DATE;
ALTER TABLE events ALTER COLUMN end_time SET DEFAULT '';
ALTER TABLE events ALTER COLUMN location SET DEFAULT '';
ALTER TABLE events ALTER COLUMN is_featured SET DEFAULT false;
ALTER TABLE events ALTER COLUMN status SET DEFAULT 'published';
ALTER TABLE events ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE events ALTER COLUMN updated_at SET DEFAULT now();

-- 6. Unique index on slug (allows NULLs, enforces uniqueness for non-null)
CREATE UNIQUE INDEX IF NOT EXISTS events_slug_key ON events (slug) WHERE slug IS NOT NULL;

-- 7. Helpful indexes for queries
CREATE INDEX IF NOT EXISTS events_start_date_idx ON events (start_date);
CREATE INDEX IF NOT EXISTS events_status_idx ON events (status);

-- 8. Ensure event_registrations table exists with all columns
CREATE TABLE IF NOT EXISTS event_registrations (
  id SERIAL PRIMARY KEY,
  event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  whatsapp TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'registered',
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  attended_at TIMESTAMPTZ,
  reminder_sent BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (event_id, email)
);

CREATE INDEX IF NOT EXISTS event_registrations_event_idx ON event_registrations (event_id);
CREATE INDEX IF NOT EXISTS event_registrations_email_idx ON event_registrations (LOWER(email));