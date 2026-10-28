// Restaurant settings. Edit these to match your venue.
window.TB = window.TB || {};

TB.config = {
  restaurantName: "Table & Book",
  // How long a table is held for one booking, in minutes.
  // With Supabase, also change slot_minutes in supabase/schema.sql.
  slotDurationMin: 120,
  // Minutes between bookable start times.
  slotIntervalMin: 30,
  // How far ahead guests may book, in days.
  maxDaysAhead: 60,
  maxPartySize: 10,
  // Opening hours per weekday (0 = Sunday). Each entry is [open, lastSeating].
  // An empty list means closed that day.
  hours: {
    0: [["12:00", "15:00"], ["18:00", "21:00"]],
    1: [],
    2: [["18:00", "21:30"]],
    3: [["18:00", "21:30"]],
    4: [["18:00", "21:30"]],
    5: [["12:00", "14:30"], ["18:00", "22:00"]],
    6: [["12:00", "14:30"], ["18:00", "22:00"]],
  },
  // Area is a key translated in js/i18n.js (window, bar, hall, terrace, private).
  // Any other text is shown as written, in every language.
  tables: [
    { id: "T1", seats: 2, area: "window" },
    { id: "T2", seats: 2, area: "window" },
    { id: "T3", seats: 2, area: "bar" },
    { id: "T4", seats: 2, area: "bar" },
    { id: "T5", seats: 4, area: "hall" },
    { id: "T6", seats: 4, area: "hall" },
    { id: "T7", seats: 4, area: "hall" },
    { id: "T8", seats: 4, area: "terrace" },
    { id: "T9", seats: 6, area: "hall" },
    { id: "T10", seats: 6, area: "terrace" },
    { id: "T11", seats: 10, area: "private" },
  ],
  // Language shown on a visitor's first visit: "hy", "ru" or "en".
  // Their own choice from the switcher is remembered after that.
  defaultLanguage: "hy",
  // Shared database (see SETUP.md). Leave both empty to keep bookings in this browser only.
  // The anon key is meant to be public; the database rules in supabase/schema.sql protect the data.
  supabaseUrl: "",
  supabaseAnonKey: "",
  // Set to true once booking emails are set up (supabase/emails.sql, SETUP.md step 7),
  // so the confirmation screen tells guests to check their inbox.
  confirmationEmails: false,
  // Staff page PIN, used only when Supabase is not set up. It is not real security.
  adminPin: "1234",
};
