-- Table & Book database. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to run again after changes.
--
-- Guests who are not signed in never read the bookings table directly. They go
-- through the functions below, which only reveal busy tables, or a booking whose
-- code AND email they already know. Guests who signed in with an email link see
-- the bookings made with that email. Staff can read and update every booking.

create table if not exists public.bookings (
  ref        text primary key,
  day        date not null,
  start_time time not null,
  party_size int  not null check (party_size between 1 and 50),
  table_id   text not null,
  name       text not null check (char_length(name) between 1 and 80),
  phone      text not null check (char_length(phone) between 3 and 30),
  email      text not null check (char_length(email) between 3 and 200),
  notes      text not null default '' check (char_length(notes) <= 300),
  status     text not null default 'confirmed' check (status in ('confirmed', 'seated', 'cancelled')),
  created_at timestamptz not null default now()
);
-- Site language the guest booked in, so their emails use it. Added separately so
-- re-running this file upgrades a database created before the column existed.
alter table public.bookings add column if not exists
  lang text not null default 'hy' check (lang in ('hy', 'ru', 'en'));
create index if not exists bookings_day_idx on public.bookings (day);

-- Emails of people allowed into the staff page.
create table if not exists public.staff (
  email text primary key
);

alter table public.bookings enable row level security;
alter table public.staff enable row level security;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff s where lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

drop policy if exists "staff read bookings" on public.bookings;
create policy "staff read bookings" on public.bookings
  for select to authenticated using (public.is_staff());

drop policy if exists "staff update bookings" on public.bookings;
create policy "staff update bookings" on public.bookings
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- The email is verified by the sign-in link, so it is safe to match on.
drop policy if exists "guest read own bookings" on public.bookings;
create policy "guest read own bookings" on public.bookings
  for select to authenticated using (email = lower(coalesce(auth.jwt() ->> 'email', '')));

-- Tables already held on a day, without any guest details.
create or replace function public.taken_slots(p_day date)
returns table (start_time time, table_id text)
language sql stable security definer set search_path = public as $$
  select b.start_time, b.table_id from bookings b
  where b.day = p_day and b.status <> 'cancelled';
$$;

-- Creates a booking and returns its code. Fails with 'slot_taken' if the table
-- was booked by someone else in the meantime.
-- 120 must match slotDurationMin in js/config.js.
-- The older version without p_lang must go, or calls would match two functions.
drop function if exists public.create_booking(date, time, int, text, text, text, text, text);
create or replace function public.create_booking(
  p_day date, p_start time, p_party int, p_table text,
  p_name text, p_phone text, p_email text, p_notes text, p_lang text default 'hy'
) returns text
language plpgsql security definer set search_path = public as $$
declare
  slot_minutes constant int := 120;
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_ref text;
begin
  if p_day < current_date then
    raise exception 'past_date';
  end if;

  -- Serialise bookings for the same day so two guests can't take one table at once.
  perform pg_advisory_xact_lock(hashtext('tablebook:' || p_day::text));

  if exists (
    select 1 from bookings b
    where b.day = p_day and b.table_id = p_table and b.status <> 'cancelled'
      and abs(extract(epoch from (b.start_time - p_start))) < slot_minutes * 60
  ) then
    raise exception 'slot_taken';
  end if;

  loop
    v_ref := '';
    for i in 1..6 loop
      v_ref := v_ref || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from bookings where ref = v_ref);
  end loop;

  insert into bookings (ref, day, start_time, party_size, table_id, name, phone, email, notes, lang)
  values (v_ref, p_day, p_start, p_party, p_table, trim(p_name), trim(p_phone),
          lower(trim(p_email)), coalesce(trim(p_notes), ''),
          case when p_lang in ('hy', 'ru', 'en') then p_lang else 'hy' end);
  return v_ref;
end;
$$;

-- A guest's own booking, found by code + email.
create or replace function public.find_booking(p_ref text, p_email text)
returns setof public.bookings
language sql stable security definer set search_path = public as $$
  select * from bookings
  where ref = upper(trim(p_ref)) and email = lower(trim(p_email));
$$;

-- Lets a guest cancel their own booking. Returns false if nothing matched.
create or replace function public.cancel_booking(p_ref text, p_email text)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'cancelled'
  where ref = upper(trim(p_ref)) and email = lower(trim(p_email)) and status = 'confirmed';
  return found;
end;
$$;

-- Waitlist: guests leave their contacts when no table suits them, and staff
-- call them when one frees up. Guests can only add entries, never read them.
create table if not exists public.waitlist (
  id         bigint generated always as identity primary key,
  day        date not null,
  start_time time,  -- null means any time that day
  party_size int  not null check (party_size between 1 and 50),
  name       text not null check (char_length(name) between 1 and 80),
  phone      text not null check (char_length(phone) between 3 and 30),
  email      text not null default '' check (char_length(email) <= 200),
  notes      text not null default '' check (char_length(notes) <= 300),
  status     text not null default 'waiting' check (status in ('waiting', 'contacted', 'booked', 'removed')),
  created_at timestamptz not null default now()
);
create index if not exists waitlist_day_idx on public.waitlist (day);

alter table public.waitlist enable row level security;

drop policy if exists "staff read waitlist" on public.waitlist;
create policy "staff read waitlist" on public.waitlist
  for select to authenticated using (public.is_staff());

drop policy if exists "staff update waitlist" on public.waitlist;
create policy "staff update waitlist" on public.waitlist
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create or replace function public.join_waitlist(
  p_day date, p_start time, p_party int,
  p_name text, p_phone text, p_email text, p_notes text
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_id bigint;
begin
  if p_day < current_date then
    raise exception 'past_date';
  end if;
  insert into waitlist (day, start_time, party_size, name, phone, email, notes)
  values (p_day, p_start, p_party, trim(p_name), trim(p_phone),
          lower(trim(coalesce(p_email, ''))), coalesce(trim(p_notes), ''))
  returning id into v_id;
  return v_id;
end;
$$;
