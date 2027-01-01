-- Sealed (QR Letter App) — Phase 3 Supabase Schema
-- Run this once in your Supabase project: SQL Editor -> New query -> Run.

create extension if not exists pgcrypto;

create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  edit_token text not null unique,
  title text not null default '',
  date text not null default '',
  to_name text not null,
  from_name text not null,
  cover_message text not null default '',
  seal_initials text not null default '',
  theme text not null default 'cream' check (theme in ('cream', 'rose', 'sage', 'midnight')),
  signature text not null default '',
  blocks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep RLS strict: clients access letters only through the RPC functions below
-- so `edit_token` is never exposed and letters cannot be enumerated.
alter table public.letters enable row level security;

revoke all on public.letters from anon, authenticated;

-- Helper: update `updated_at` automatically
create or replace function public.set_letters_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_letters_updated_at on public.letters;
create trigger trg_letters_updated_at
before update on public.letters
for each row execute function public.set_letters_updated_at();

-- Helper: generate a short URL-safe slug
create or replace function public.generate_letter_slug(p_length int default 7)
returns text
language plpgsql
set search_path = public, extensions
as $$
declare
  alphabet text := 'abcdefghijkmnpqrstuvwxyz23456789';
  result text := '';
  i int;
  idx int;
begin
  for i in 1..p_length loop
    idx := 1 + (get_byte(gen_random_bytes(1), 0) % length(alphabet));
    result := result || substr(alphabet, idx, 1);
  end loop;
  return result;
end;
$$;

-- RPC 1: Publish a new letter and return its unique slug + secret edit_token
create or replace function public.create_letter(
  p_title text,
  p_date text,
  p_to_name text,
  p_from_name text,
  p_cover_message text,
  p_seal_initials text,
  p_theme text,
  p_signature text,
  p_blocks jsonb
)
returns table (slug text, edit_token text)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_slug text;
  v_token text;
  v_attempts int := 0;
begin
  if p_theme not in ('cream', 'rose', 'sage', 'midnight') then
    raise exception 'Invalid theme';
  end if;

  v_token := encode(gen_random_bytes(18), 'hex');

  loop
    v_attempts := v_attempts + 1;
    v_slug := public.generate_letter_slug(7);
    exit when not exists (select 1 from public.letters l where l.slug = v_slug);
    if v_attempts > 10 then
      v_slug := public.generate_letter_slug(10);
      exit;
    end if;
  end loop;

  insert into public.letters (
    slug, edit_token, title, date, to_name, from_name,
    cover_message, seal_initials, theme, signature, blocks
  )
  values (
    v_slug, v_token, coalesce(p_title, ''), coalesce(p_date, ''),
    coalesce(p_to_name, ''), coalesce(p_from_name, ''),
    coalesce(p_cover_message, ''), coalesce(p_seal_initials, ''),
    p_theme, coalesce(p_signature, ''), coalesce(p_blocks, '[]'::jsonb)
  );

  return query select v_slug, v_token;
end;
$$;

-- RPC 2: Fetch a public letter by slug (never returns edit_token)
create or replace function public.get_letter_by_slug(p_slug text)
returns table (
  slug text,
  title text,
  date text,
  to_name text,
  from_name text,
  cover_message text,
  seal_initials text,
  theme text,
  signature text,
  blocks jsonb
)
language sql
security definer
set search_path = public
as $$
  select
    l.slug, l.title, l.date, l.to_name, l.from_name,
    l.cover_message, l.seal_initials, l.theme, l.signature, l.blocks
  from public.letters l
  where l.slug = p_slug
  limit 1;
$$;

-- RPC 3: Fetch a letter for editing using its secret edit_token
create or replace function public.get_letter_by_token(p_token text)
returns table (
  slug text,
  title text,
  date text,
  to_name text,
  from_name text,
  cover_message text,
  seal_initials text,
  theme text,
  signature text,
  blocks jsonb
)
language sql
security definer
set search_path = public
as $$
  select
    l.slug, l.title, l.date, l.to_name, l.from_name,
    l.cover_message, l.seal_initials, l.theme, l.signature, l.blocks
  from public.letters l
  where l.edit_token = p_token
  limit 1;
$$;

-- RPC 4: Update an existing letter using its secret edit_token
create or replace function public.update_letter_by_token(
  p_token text,
  p_title text,
  p_date text,
  p_to_name text,
  p_from_name text,
  p_cover_message text,
  p_seal_initials text,
  p_theme text,
  p_signature text,
  p_blocks jsonb
)
returns table (slug text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text;
begin
  if p_theme not in ('cream', 'rose', 'sage', 'midnight') then
    raise exception 'Invalid theme';
  end if;

  update public.letters l
  set
    title = coalesce(p_title, l.title),
    date = coalesce(p_date, l.date),
    to_name = coalesce(p_to_name, l.to_name),
    from_name = coalesce(p_from_name, l.from_name),
    cover_message = coalesce(p_cover_message, l.cover_message),
    seal_initials = coalesce(p_seal_initials, l.seal_initials),
    theme = p_theme,
    signature = coalesce(p_signature, l.signature),
    blocks = coalesce(p_blocks, l.blocks)
  where l.edit_token = p_token
  returning l.slug into v_slug;

  if v_slug is null then
    raise exception 'Letter not found for this edit token';
  end if;

  return query select v_slug;
end;
$$;

grant execute on function public.create_letter(text, text, text, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.get_letter_by_slug(text) to anon, authenticated;
grant execute on function public.get_letter_by_token(text) to anon, authenticated;
grant execute on function public.update_letter_by_token(text, text, text, text, text, text, text, text, text, jsonb) to anon, authenticated;

-- Storage bucket for compressed letter images (max 5 MB, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'letter-images',
  'letter-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

-- Allow anyone to read published letter images
drop policy if exists "Public read letter images" on storage.objects;
create policy "Public read letter images"
on storage.objects for select
using (bucket_id = 'letter-images');

-- Allow anon uploads into the letter-images bucket
drop policy if exists "Anon upload letter images" on storage.objects;
create policy "Anon upload letter images"
on storage.objects for insert
with check (bucket_id = 'letter-images');
