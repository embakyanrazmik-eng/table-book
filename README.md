# Table & Book

A restaurant table booking web app. Plain HTML, CSS and JavaScript — no build step. The interface is in Armenian, Russian and English, with a switcher in the header (translations in [`js/i18n.js`](js/i18n.js)). Bookings are shared across all devices through a free Supabase database; see **[SETUP.md](SETUP.md)** (in Russian) to connect it.

## Features

**Guests** (`index.html`)
- Pick a date and party size and see which start times are free
- Book with name, phone, email and special requests; get a 6-character reference
- Link to the client page from the confirmation
- Receive a confirmation email with the booking code, and a reminder the day before (Supabase + Resend, see `supabase/emails.sql`)
- Join a waitlist (preferred time or any time) when no table suits them

**Sign-in** (`login.html`, one page for everyone)
- One form with email + password for staff and guests; after sign-in staff go to `admin.html`, guests to `account.html`
- Guests without a password get an emailed sign-in link instead (Supabase mode; instant in local mode), or sign up with email + password
- Guests can set or change their password on `account.html`
- The header shows a single Sign in / Sign out link
- Local mode keeps demo guest accounts in this browser; staff use any email with the PIN from `config.js` as the password
- Link to the find-by-code page for guests who don't want to sign in

**Find by code** (`find.html`, no sign-in)
- Look up a booking by reference + email and cancel it; linked from the sign-in page and the booking confirmation

**Clients** (`account.html`, signed-in guests)
- See and cancel all bookings made with their email; set a password

**Staff** (`admin.html`, signed-in staff only)
- Day view with booking count and covers
- Floor timeline showing which table is held when
- Mark guests as seated, or cancel bookings
- Waitlist for the day, flagged when a suitable table is free; mark entries contacted, booked or removed

**Availability rules**
- Each booking holds a table for `slotDurationMin` (default 2 hours)
- The smallest free table that fits the party is assigned automatically
- Start times come from per-weekday opening hours; past times today are hidden from booking

## Run it locally

Any static file server works. On Windows without Node or Python:

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Then open http://localhost:8080. With Node: `npx serve .`; with Python: `python -m http.server 8080`.

## Configure

Edit [`js/config.js`](js/config.js) for the restaurant name, opening hours, tables, booking length, how far ahead guests can book, the largest party size and the Supabase URL and anon key.

## Storage modes

- **Supabase** (when `supabaseUrl` and `supabaseAnonKey` are set): bookings live in the shared database. Guests only reach it through the functions in [`supabase/schema.sql`](supabase/schema.sql), which reveal busy tables or a booking whose code and email they already know. Staff sign in with Supabase Auth and must be listed in the `staff` table.
- **Local** (keys empty): bookings stay in this browser's `localStorage` and the staff page uses the PIN from `config.js` (default `1234`, not real security).

All storage goes through [`js/store.js`](js/store.js).

## Deploy

The repo is private, so use Netlify (free, works with private repos): import the repo, leave the build command empty and publish directory `.`. Step-by-step instructions are in [SETUP.md](SETUP.md).

## Known limitations

- The server checks for double bookings, but not that the chosen table is big enough for the party; that check runs in the browser.
- Anyone can create bookings without signing in, as with any public booking form.
- Confirmation and reminder emails use the language the guest booked in, but the Supabase sign-in link email has a single template for everyone.

## Project layout

```
index.html          Guest booking page
login.html          Shared sign-in page (guests and staff)
find.html           Find a booking by code without signing in
account.html        Client page: own bookings
admin.html          Staff page
css/styles.css      Styles (light and dark)
js/config.js        Restaurant settings
js/store.js         Booking storage (Supabase or localStorage)
supabase/schema.sql Database tables, security rules and functions
supabase/emails.sql Confirmation and reminder emails (pg_net + pg_cron + Resend)
SETUP.md            Setup guide for Supabase and Netlify (Russian)
js/availability.js  Slot and table allocation logic
js/i18n.js          Translations (hy, ru, en) and the language switcher
js/ui.js            Shared helpers
js/app.js           Guest page logic
js/login.js         Sign-in page logic
js/find.js          Find-by-code page logic
js/account.js       Client page logic
js/auth.js          Who is signed in; header Sign in / Sign out link
js/admin.js         Staff page logic
serve.ps1           Local static server for Windows
```
