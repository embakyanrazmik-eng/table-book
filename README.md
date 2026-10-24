# Table & Book

A restaurant table booking web app. Plain HTML, CSS and JavaScript — no build step and no dependencies. The interface is in Armenian.

## Features

**Guests** (`index.html`)
- Pick a date and party size and see which start times are free
- Book with name, phone, email and special requests; get a 6-character reference
- Look up a booking by reference + email and cancel it

**Staff** (`admin.html`, PIN-protected)
- Day view with booking count and covers
- Floor timeline showing which table is held when
- Mark guests as seated, or cancel bookings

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

Edit [`js/config.js`](js/config.js) for the restaurant name, opening hours, tables, booking length, how far ahead guests can book, the largest party size and the staff PIN (default `1234`).

## Deploy

Push to GitHub and enable **Settings → Pages → Deploy from branch → `main` / root**. The site is served at `https://<user>.github.io/table-book/`.

## Limitations and next steps

Bookings are saved in the browser's `localStorage`, so each browser only sees its own bookings. That's fine for a demo or single-device use (e.g. a host stand tablet), but a real restaurant needs a shared backend. All storage goes through [`js/store.js`](js/store.js); replacing its methods with `fetch` calls to an API (or a hosted database such as Supabase or Firebase) is the only change needed. The staff PIN is checked in the browser and is not real security; move it behind server-side auth along with the storage.

## Project layout

```
index.html          Guest booking page
admin.html          Staff page
css/styles.css      Styles (light and dark)
js/config.js        Restaurant settings
js/store.js         Booking storage (localStorage)
js/availability.js  Slot and table allocation logic
js/ui.js            Shared helpers
js/app.js           Guest page logic
js/admin.js         Staff page logic
serve.ps1           Local static server for Windows
```
