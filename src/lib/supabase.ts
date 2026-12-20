import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL ?? 'https://tjbulururoloumqogonp.supabase.co',
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRqYnVsdXJ1cm9sb3VtcW9nb25wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MDcwODAsImV4cCI6MjEwNjA4MzA4MH0.njiH0WtnAlsO07zYDVu11x3GQXLfm5y9UWHve1nc4Wc'
);

export type AttendanceStatus = 'present' | 'absent' | 'undecided';

export type Profile = {
  id: string;
  name: string;
  role: string | null;
  email: string | null;
  is_admin: boolean;
  created_at: string;
};

export type TeamEvent = {
  id: string;
  title: string;
  type: string;
  event_date: string;
  end_time: string | null;
  meet_time: string | null;
  location: string | null;
  note: string | null;
};

export type AttendanceWithProfile = {
  id: string;
  event_id: string;
  user_id: string;
  status: AttendanceStatus;
  comment: string | null;
  updated_at: string;
  profiles: { id: string; name: string } | null;
};

export type EventCategory = {
  id: string;
  name: string;
  color: string;
  sort_order: number;
};

export type Location = {
  id: string;
  name: string;
};
