-- Booking emails: a confirmation with the booking code right after booking,
-- and a reminder the day before the visit. Sent through Resend (resend.com).
-- Run AFTER schema.sql: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- The Resend API key is stored separately in Supabase Vault; see SETUP.md, step 7.
--
-- Everything lives in the "private" schema, which the website's API can't reach,
-- so visitors can't use these functions to send emails.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.bookings add column if not exists reminder_sent_at timestamptz;

-- One row of settings. Change it with an UPDATE (see SETUP.md).
create table if not exists private.email_settings (
  id              int  primary key default 1 check (id = 1),
  from_address    text not null default 'Table & Book <onboarding@resend.dev>',
  restaurant_name text not null default 'Table & Book',
  site_url        text not null default '',
  time_zone       text not null default 'Asia/Yerevan'
);
insert into private.email_settings (id) values (1) on conflict (id) do nothing;

create or replace function private.esc(t text) returns text
language sql immutable as $$
  select replace(replace(replace(replace(coalesce(t, ''),
    '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$;

-- Same format as the website: "ուրբաթ, 30 հոկտեմբերի 2026 թ."
create or replace function private.hy_date(d date) returns text
language sql immutable as $$
  select (array['կիրակի', 'երկուշաբթի', 'երեքշաբթի', 'չորեքշաբթի', 'հինգշաբթի', 'ուրբաթ', 'շաբաթ'])[extract(dow from d)::int + 1]
    || ', ' || extract(day from d)::int || ' '
    || (array['հունվարի', 'փետրվարի', 'մարտի', 'ապրիլի', 'մայիսի', 'հունիսի', 'հուլիսի',
              'օգոստոսի', 'սեպտեմբերի', 'հոկտեմբերի', 'նոյեմբերի', 'դեկտեմբերի'])[extract(month from d)::int]
    || ' ' || extract(year from d)::int || ' թ.';
$$;

-- Queues one email. Does nothing until the Resend key is saved in Vault.
-- pg_net sends it after the transaction commits, so a slow mail service never delays a booking.
create or replace function private.send_email(p_to text, p_subject text, p_html text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_key  text;
  v_from text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  if v_key is null then
    return;
  end if;
  select from_address into v_from from private.email_settings where id = 1;
  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
    body    := jsonb_build_object('from', v_from, 'to', jsonb_build_array(p_to), 'subject', p_subject, 'html', p_html)
  );
end;
$$;

-- p_kind is 'confirmation' or 'reminder'.
create or replace function private.booking_email(b public.bookings, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s         private.email_settings;
  v_subject text;
  v_intro   text;
  v_link    text := '';
begin
  select * into s from private.email_settings where id = 1;

  if p_kind = 'reminder' then
    v_subject := 'Հիշեցում. վաղը սպասում ենք ձեզ · ' || s.restaurant_name;
    v_intro   := 'Հիշեցնում ենք, որ վաղը սպասում ենք ձեզ։ Եթե չեք կարող գալ, խնդրում ենք չեղարկել ամրագրումը։';
  else
    v_subject := 'Ամրագրումը հաստատված է · ' || s.restaurant_name;
    v_intro   := 'Ձեր սեղանն ամրագրված է։ Սպասում ենք ձեզ։';
  end if;

  if s.site_url <> '' then
    v_link := '<p>Ամրագրումը դիտելու կամ չեղարկելու համար այցելեք <a href="' || private.esc(s.site_url) || '">'
      || private.esc(s.site_url) || '</a> և օգտագործեք ամրագրման կոդը։</p>';
  end if;

  perform private.send_email(b.email, v_subject,
    '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#2b2420">'
    || '<p>Բարև, ' || private.esc(b.name) || '։</p>'
    || '<p>' || v_intro || '</p>'
    || '<p><b>Ամսաթիվ՝</b> ' || private.hy_date(b.day) || '<br>'
    || '<b>Ժամ՝</b> ' || left(b.start_time::text, 5) || '<br>'
    || '<b>Հյուրեր՝</b> ' || b.party_size || '<br>'
    || '<b>Ամրագրման կոդ՝</b> <span style="font-size:20px;letter-spacing:2px;color:#9c3d24">' || b.ref || '</span></p>'
    || v_link
    || '<p>' || private.esc(s.restaurant_name) || '</p>'
    || '</div>');
end;
$$;

-- Confirmation email for every new booking.
create or replace function private.on_booking_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- A broken email setup must never stop the booking itself.
  begin
    perform private.booking_email(new, 'confirmation');
  exception when others then
    raise warning 'booking confirmation email failed: %', sqlerrm;
  end;
  return new;
end;
$$;

drop trigger if exists booking_confirmation_email on public.bookings;
create trigger booking_confirmation_email
  after insert on public.bookings
  for each row execute function private.on_booking_created();

-- Reminder for every confirmed booking tomorrow (restaurant time). Returns how many were sent.
create or replace function private.send_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare
  b          public.bookings;
  v_tomorrow date;
  n          int := 0;
begin
  select (now() at time zone time_zone)::date + 1 into v_tomorrow
  from private.email_settings where id = 1;

  for b in
    select * from public.bookings
    where day = v_tomorrow and status = 'confirmed' and reminder_sent_at is null
  loop
    perform private.booking_email(b, 'reminder');
    update public.bookings set reminder_sent_at = now() where ref = b.ref;
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;

-- Every day at 06:00 UTC = 10:00 in Yerevan. Re-running replaces the job.
select cron.schedule('tablebook-reminders', '0 6 * * *', 'select private.send_reminders()');
