-- ─────────────────────────────────────────────
-- MYLES PORTAL — Supabase Schema
-- Run this entire file in Supabase → SQL Editor
-- ─────────────────────────────────────────────

-- Users table (clients + admin)
create table if not exists users (
  id uuid default gen_random_uuid() primary key,
  email text unique not null,
  name text not null,
  password_hash text not null,
  is_admin boolean default false,
  created_at timestamptz default now()
);

-- Projects table
create table if not exists projects (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  client_name text not null,
  client_email text not null,
  start_date date not null,
  due_date date not null,
  created_at timestamptz default now()
);

-- Update log entries
create table if not exists updates (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references projects(id) on delete cascade,
  text text not null,
  created_at timestamptz default now()
);

-- Files per project
create table if not exists files (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references projects(id) on delete cascade,
  name text not null,
  size bigint,
  url text not null,
  storage_path text not null,
  visible boolean default false,
  created_at timestamptz default now()
);

-- ─────────────────────────────────────────────
-- Insert your admin account
-- Change the email and password hash below
-- Generate a hash at: https://bcrypt-generator.com (rounds: 10)
-- ─────────────────────────────────────────────
insert into users (email, name, password_hash, is_admin)
values (
  'admin@mylesarko.com',
  'MYLES',
  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', -- password: "password" — CHANGE THIS
  true
)
on conflict (email) do nothing;

-- ─────────────────────────────────────────────
-- Storage bucket
-- After running this SQL, go to:
-- Supabase → Storage → Create bucket
-- Name it exactly: project-files
-- Set it to PUBLIC
-- ─────────────────────────────────────────────
