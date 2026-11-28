# Table & Book

A restaurant table booking web app: plain HTML, CSS and JavaScript pages plus a small Node.js server that keeps everything in a SQLite file. No build step and one dependency (`nodemailer`, for email). The interface is in Armenian and Russian, with a switcher in the header (translations in [`js/i18n.js`](js/i18n.js)). A moon / sun button in the header switches between light and dark colours; it follows the device setting until the visitor picks one, and remembers the choice. Step-by-step setup and hosting, in Russian: **[SETUP.md](SETUP.md)**.

## Features

**Guests** (`index.html`)
- Choose a restaurant from the list (name, cuisine, address, phone, today's hours), filter it by city, and pick the branch in the city you want; `index.html?r=<id>` opens a restaurant or branch directly
- Pick a date and party size and see which start times are free at that restaurant
- Book with name, phone, email and special requests; get a 6-character reference
- Link to the client page and to find-by-code from the confirmation
- Receive a confirmation email with the booking code, and a reminder the day before, in the language they booked in
- Join a waitlist (preferred time or any time) when no table suits them

**Sign-in** (`login.html`, one page for everyone)
- One form with email + password for staff and guests; after sign-in staff go to `admin.html`, guests to `account.html`
- Guests without a password get an emailed sign-in link instead, or sign up with email + password (confirmed by an emailed link)
- The header shows a single Sign in / Sign out link

**Contact** (`contact.html`)
- General phone and email (`contact` in `js/config.js`), and every restaurant and branch with address, phone and a Book button
- A message form (name, email, optional phone and restaurant); messages are saved in the `messages` table and emailed to `CONTACT_EMAIL`, with Reply-To set to the guest

**Find by code** (`find.html`, no sign-in)
- Look up a booking by reference + email and cancel it; linked from the header ("Find booking") and the booking confirmation

**Clients** (`account.html`, signed-in guests)
- See and cancel all bookings made with their email; set or change a password

**Staff** (`admin.html`, signed-in staff only)
- Menu on the left listing every restaurant and city, grouped by restaurant or by city, with the day's bookings, guests and waitlist for each. It shows without signing in (counts only, no guest details); once signed in, clicking one opens it on the right
- Restaurant and branch picker (remembered on the device), then a day view with booking count and covers
- Floor timeline showing which table is held when
- Mark guests as seated, or cancel bookings
- Waitlist for the day, flagged when a suitable table is free; mark entries contacted, booked or removed

**Availability rules**
- Each booking holds a table for `slotDurationMin` (default 2 hours)
- The smallest free table that fits the party is assigned automatically, by the server
- Start times come from per-weekday opening hours; past times today can't be booked

## Run it locally

Needs Node.js 24 or newer (it uses the built-in `node:sqlite`).

```bash
npm install
npm run staff -- add you@example.com yourpassword
npm start
```

Then open http://localhost:3000. Without SMTP settings, emails (including sign-in links) are printed in the server console.

## Configure

- [`js/config.js`](js/config.js): site name, the restaurant list (name, cuisine, address, phone, city, branches in other cities, and optionally their own hours and tables), default opening hours and tables, booking length, how far ahead guests can book, the largest party size. The pages and the server both read this file; restart the server after changing it.
- `.env` (copy [`.env.example`](.env.example)): port, public site address, time zone, database file, SMTP for email, reminder hour.

Staff accounts: `npm run staff -- add <email> <password>`, `npm run staff -- remove <email>`, `npm run staff -- list`.

## How data is kept

- One SQLite file, `data/tablebook.db` by default (`DB_FILE` in `.env`), created on first start. Tables: `bookings`, `waitlist`, `users`, `sessions`, `email_tokens`.
- Passwords are stored as scrypt hashes; sign-in sessions and emailed links as SHA-256 hashes of random tokens. After sign-in the server returns a JWT (HS256, holding the session id) and the user; the browser keeps both in localStorage and sends the token as `Authorization: Bearer <token>`. Signing out deletes the session, so the token stops working. The JWT secret is `JWT_SECRET` in `.env`, or `data/jwt-secret`, made on first start.
- Guests who aren't signed in only get busy tables (without names) or a booking whose code and email they already know. Staff routes need a staff account.
- Sign-in, sign-up, emailed links and find-by-code are rate-limited per IP.
- `npm run backup` copies the database to `backups/` while the server is running.

The pages reach the server only through [`js/store.js`](js/store.js).

## Deploy

The server must run all the time and the database file must sit on a disk that survives restarts, so static hosts (Netlify, GitHub Pages) won't do. A small VPS works well; [SETUP.md](SETUP.md) walks through one with Caddy for HTTPS. Set `SITE_URL` to the public `https://` address and `TRUST_PROXY=1` behind a proxy.

## Known limitations

- Anyone can create bookings without signing in, as with any public booking form.
- Rate limits are kept in memory, so they reset when the server restarts.
- One server process: run a single instance against a given database file.

## Project layout

```
index.html          Guest booking page
login.html          Shared sign-in page (guests and staff)
find.html           Find a booking by code without signing in
contact.html        Contact page: message form and every venue
account.html        Client page: own bookings
admin.html          Staff page
css/styles.css      Styles (light and dark)
js/config.js        Restaurant settings (shared with the server)
js/availability.js  Slot and table allocation logic (shared with the server)
js/store.js         Calls to the server API
js/i18n.js          Translations (hy, ru) and the language switcher
js/theme.js         Light / dark button; loaded in <head> to avoid a flash of the wrong colours
js/ui.js            Shared helpers
js/auth.js          Who is signed in; header Sign in / Sign out link
js/app.js           Guest page logic
js/login.js         Sign-in page logic
js/find.js          Find-by-code page logic
js/contact.js       Contact page logic
js/account.js       Client page logic
js/admin.js         Staff page logic
server/server.js    HTTP server: pages, JSON API, daily reminders
server/db.js        SQLite database and tables
server/auth.js      Passwords, sessions, emailed links
server/mail.js      Emails in three languages (SMTP, or console without it)
server/shared.js    Loads js/config.js and js/availability.js for the server
server/staff.js     Command to add, remove and list staff accounts
server/backup.js    Database backup command
.env.example        Server settings template
SETUP.md            Setup and hosting guide (Russian)
```
