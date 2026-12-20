/*
# Full schema creation with event_categories table

## Overview
This migration creates the complete database schema for the JOKERS attendance
management app, including a new event_categories table for dynamic event type
management. Since the database is empty, this single migration replaces all
previous incremental migrations.

## New Tables
1. profiles — user profiles (id, name, is_admin, role, created_at)
2. events — team events (title, type, event_date, end_time, meet_time, location, note)
3. attendance — per-user attendance records (event_id, user_id, status, comment)
4. locations — master list of activity locations
5. activity_contents — master list of activity types
6. event_categories — dynamic event type categories (name, color, sort_order)

## Security
- All tables have RLS enabled
- profiles: all authenticated can read; all authenticated can update
- events: all authenticated can read/write (open admin model)
- attendance: all authenticated can read; users can insert/update own records
- locations, activity_contents: public read, admin write
- event_categories: all authenticated can read, admin write

## Triggers
- on_auth_user_created_before: auto-confirms email on signup
- on_auth_user_created_after: creates profile row, all users admin during dev
- on_attendance_update: auto-updates updated_at column

## Important Notes
1. The events.type column accepts any text value (no CHECK constraint) to support
   dynamic categories from event_categories table.
2. Four default categories seeded: SBL, 練習試合, 練習, その他
3. All new users are auto-admin during development (can be changed later)
*/

-- Enable pgcrypto for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================
-- 1. profiles table
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  role text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_all" ON profiles;
CREATE POLICY "profiles_select_all" ON profiles
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_select_anon" ON profiles;
CREATE POLICY "profiles_select_anon" ON profiles
  FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "profiles_update_all" ON profiles;
CREATE POLICY "profiles_update_all" ON profiles
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- ============================================
-- 2. events table
-- ============================================
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  type text NOT NULL,
  event_date timestamptz NOT NULL,
  end_time timestamptz,
  meet_time timestamptz,
  location text,
  note text,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_event_date ON events (event_date);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "events_select_all" ON events;
CREATE POLICY "events_select_all" ON events
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "events_select_anon" ON events;
CREATE POLICY "events_select_anon" ON events
  FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "events_insert_all" ON events;
CREATE POLICY "events_insert_all" ON events
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "events_update_all" ON events;
CREATE POLICY "events_update_all" ON events
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "events_delete_all" ON events;
CREATE POLICY "events_delete_all" ON events
  FOR DELETE TO authenticated USING (true);

-- ============================================
-- 3. attendance table
-- ============================================
CREATE TABLE IF NOT EXISTS attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'undecided')),
  comment text DEFAULT '',
  updated_at timestamptz DEFAULT now(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_attendance_event_id ON attendance (event_id);
CREATE INDEX IF NOT EXISTS idx_attendance_user_id ON attendance (user_id);

ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_select_all" ON attendance;
CREATE POLICY "attendance_select_all" ON attendance
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "attendance_select_anon" ON attendance;
CREATE POLICY "attendance_select_anon" ON attendance
  FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "attendance_insert_own" ON attendance;
CREATE POLICY "attendance_insert_own" ON attendance
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "attendance_update_own" ON attendance;
CREATE POLICY "attendance_update_own" ON attendance
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "attendance_delete_own" ON attendance;
CREATE POLICY "attendance_delete_own" ON attendance
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- updated_at auto-update trigger
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_attendance_update ON attendance;
CREATE TRIGGER on_attendance_update
  BEFORE UPDATE ON attendance
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================
-- 4. locations table
-- ============================================
CREATE TABLE IF NOT EXISTS locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "locations_select_all" ON locations;
CREATE POLICY "locations_select_all" ON locations
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "admin_insert_locations" ON locations;
CREATE POLICY "admin_insert_locations" ON locations
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "admin_update_locations" ON locations;
CREATE POLICY "admin_update_locations" ON locations
  FOR UPDATE TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "admin_delete_locations" ON locations;
CREATE POLICY "admin_delete_locations" ON locations
  FOR DELETE TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- ============================================
-- 5. activity_contents table
-- ============================================
CREATE TABLE IF NOT EXISTS activity_contents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE activity_contents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "activity_contents_select_all" ON activity_contents;
CREATE POLICY "activity_contents_select_all" ON activity_contents
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "admin_insert_activity_contents" ON activity_contents;
CREATE POLICY "admin_insert_activity_contents" ON activity_contents
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "admin_update_activity_contents" ON activity_contents;
CREATE POLICY "admin_update_activity_contents" ON activity_contents
  FOR UPDATE TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "admin_delete_activity_contents" ON activity_contents;
CREATE POLICY "admin_delete_activity_contents" ON activity_contents
  FOR DELETE TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- ============================================
-- 6. event_categories table (NEW)
-- ============================================
CREATE TABLE IF NOT EXISTS event_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  color text NOT NULL DEFAULT 'slate',
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE event_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "categories_select_all" ON event_categories;
CREATE POLICY "categories_select_all" ON event_categories
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "categories_select_anon" ON event_categories;
CREATE POLICY "categories_select_anon" ON event_categories
  FOR SELECT TO anon USING (true);

DROP POLICY IF EXISTS "categories_insert_admin" ON event_categories;
CREATE POLICY "categories_insert_admin" ON event_categories
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "categories_update_admin" ON event_categories;
CREATE POLICY "categories_update_admin" ON event_categories
  FOR UPDATE TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

DROP POLICY IF EXISTS "categories_delete_admin" ON event_categories;
CREATE POLICY "categories_delete_admin" ON event_categories
  FOR DELETE TO authenticated USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = true)
  );

-- Seed default categories
INSERT INTO event_categories (name, color, sort_order) VALUES
  ('SBL', 'navy', 1),
  ('練習試合', 'blue', 2),
  ('練習', 'slate', 3),
  ('その他', 'purple', 4)
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- 7. Auth triggers (auto-confirm email + auto-create profile)
-- ============================================

-- BEFORE INSERT: auto-confirm email
CREATE OR REPLACE FUNCTION public.handle_new_user_before()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  NEW.email_confirmed_at := now();
  RETURN NEW;
END;
$$;

-- AFTER INSERT: create profile (all users admin during development)
CREATE OR REPLACE FUNCTION public.handle_new_user_after()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, is_admin)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    true
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_before ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_after ON auth.users;

CREATE TRIGGER on_auth_user_created_before
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_before();

CREATE TRIGGER on_auth_user_created_after
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_after();

-- ============================================
-- 8. admin_update_user function (email update only; password via Edge Function)
-- ============================================
CREATE OR REPLACE FUNCTION admin_update_user(
  target_user_id uuid,
  new_email text DEFAULT NULL,
  new_password text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_is_admin boolean;
BEGIN
  SELECT is_admin INTO caller_is_admin FROM profiles WHERE id = auth.uid();
  IF NOT COALESCE(caller_is_admin, false) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authorized: admin only');
  END IF;

  IF new_email IS NOT NULL AND new_email <> '' THEN
    UPDATE auth.users SET email = new_email, email_change = now() WHERE id = target_user_id;
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION admin_update_user(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION admin_update_user(uuid, text, text) TO authenticated;
