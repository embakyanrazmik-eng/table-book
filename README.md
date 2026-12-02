# Table & Book

A restaurant table booking web app: a React front end built with Vite, plus a small Node.js server that keeps everything in a SQLite file. The server has one dependency (`nodemailer`, for email). The interface is in Armenian and Russian, with a switcher in the header (translations in [`src/lib/i18n.js`](src/lib/i18n.js)). A moon / sun button in the header switches between light and dark colours; it follows the device setting until the visitor picks one, and remembers the choice. Step-by-step setup and hosting, in Russian: **[SETUP.md](SETUP.md)**.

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
- General phone and email (`contact` in `src/shared/config.mjs`), and finding a booking by its code and email to view or cancel it
- A message form (name, email, optional phone and restaurant); messages are saved in the `messages` table and emailed to `CONTACT_EMAIL`, with Reply-To set to the guest

**Find by code** (`find.html`, no sign-in)
- Look up a booking by reference + email and cancel it; linked from the header ("Find booking") and the booking confirmation

**Clients** (`account.html`, signed-in guests)
- See and cancel all bookings made with their email; set or change a password

**Staff** (`admin.html`, signed-in staff only; staff sign in on `login.html`, which opens the panel)
- Menu on the left listing every restaurant and city, grouped by restaurant or by city, with the day's bookings, guests and waitlist for each. Clicking one opens it on the right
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
npm run build
npm run staff -- add you@example.com yourpassword
npm start
```

Then open http://localhost:3000. Without SMTP settings, emails (including sign-in links) are printed in the server console.

`npm run build` turns the React pages in `src/` into `dist/`, which the server serves; run it again after changing anything in `src/`. While working on the pages, keep `npm start` running and also run `npm run dev`: it opens the pages at http://localhost:5173 with live reload and passes `/api` calls on to the server on port 3000 (another port: `API_PORT=3001 npm run dev`).

## Configure

- [`src/shared/config.mjs`](src/shared/config.mjs): site name, the restaurant list (name, cuisine, address, phone, city, branches in other cities, and optionally their own hours and tables), default opening hours and tables, booking length, how far ahead guests can book, the largest party size. The pages and the server both read this file; after changing it, run `npm run build` and restart the server.
- [`src/shared/menus.mjs`](src/shared/menus.mjs): each restaurant's menu (sections, dishes in Armenian and Russian, price in AMD, portion), shown from the "Menu" button once a restaurant is chosen for booking. Branches share their restaurant's menu. Run `npm run build` after changing it.
- `.env` (copy [`.env.example`](.env.example)): port, public site address, time zone, database file, SMTP for email, reminder hour.

Staff accounts: `npm run staff -- add <email> <password>`, `npm run staff -- remove <email>`, `npm run staff -- list`.

## How data is kept

- One SQLite file, `data/tablebook.db` by default (`DB_FILE` in `.env`), created on first start. Tables: `bookings`, `waitlist`, `users`, `sessions`, `email_tokens`.
- Passwords are stored as scrypt hashes; sign-in sessions and emailed links as SHA-256 hashes of random tokens. After sign-in the server returns a JWT (HS256, holding the session id) and the user; the browser keeps both in localStorage and sends the token as `Authorization: Bearer <token>`. Signing out deletes the session, so the token stops working. The JWT secret is `JWT_SECRET` in `.env`, or `data/jwt-secret`, made on first start.
- Guests who aren't signed in only get busy tables (without names) or a booking whose code and email they already know. Staff routes need a staff account.
- Sign-in, sign-up, emailed links and find-by-code are rate-limited per IP.
- `npm run backup` copies the database to `backups/` while the server is running.

The pages reach the server only through [`src/lib/store.js`](src/lib/store.js).

## Deploy

The server must run all the time and the database file must sit on a disk that survives restarts, so static hosts (Netlify, GitHub Pages) won't do. A small VPS works well; [SETUP.md](SETUP.md) walks through one with Caddy for HTTPS. Set `SITE_URL` to the public `https://` address and `TRUST_PROXY=1` behind a proxy.

## Known limitations

- Anyone can create bookings without signing in, as with any public booking form.
- Rate limits are kept in memory, so they reset when the server restarts.
- One server process: run a single instance against a given database file.

## Project layout

```
index.html, login.html, find.html, contact.html, account.html, admin.html
                    One HTML shell per page; each loads its React component from src/pages/
src/pages/          Booking (guest page), Login, Find, Contact, Account (client page), Admin
src/components/     Layout (header, nav, theme and language switches), form messages
src/lib/store.js    Calls to the server API
src/lib/i18n.js     Translations (hy, ru) and the useLang() hook
src/lib/auth.js     Who is signed in (useRole() for the header)
src/lib/theme.js    Light / dark colours (useTheme())
src/lib/ui.js       Shared text helpers (dates, guests, names)
src/shared/config.mjs        Restaurant settings (shared with the server)
src/shared/availability.mjs  Slot and table allocation logic (shared with the server)
src/shared/menus.mjs         Restaurant menus with prices
src/styles.css      Styles (light and dark)
public/             Copied into dist/ as is: restaurant photos (img/)
vite.config.mjs     Build settings: the page list, and the /api proxy for npm run dev
dist/               Built pages (npm run build), served by the server; not committed
server/server.js    HTTP server: built pages from dist/, JSON API, daily reminders
server/db.js        SQLite database and tables
server/auth.js      Passwords, sessions, emailed links
server/mail.js      Emails in three languages (SMTP, or console without it)
server/shared.js    Loads src/shared/config.mjs and availability.mjs for the server
server/staff.js     Command to add, remove and list staff accounts
server/backup.js    Database backup command
.env.example        Server settings template
SETUP.md            Setup and hosting guide (Russian)
```
