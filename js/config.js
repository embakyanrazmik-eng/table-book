// Site and restaurant settings, shared by the pages and the server. Edit these to match your venues,
// then restart the server (npm start).
window.TB = window.TB || {};

TB.config = {
  restaurantName: "Table & Book",
  // How long a table is held for one booking, in minutes.
  slotDurationMin: 120,
  // Minutes between bookable start times.
  slotIntervalMin: 30,
  // How far ahead guests may book, in days.
  maxDaysAhead: 60,
  maxPartySize: 10,
  // Default opening hours per weekday (0 = Sunday). Each entry is [open, lastSeating].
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
  // Default tables. Area is a key translated in js/i18n.js (window, bar, hall, terrace, private).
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
  // Restaurants guests can choose from. Names, addresses and phones are made up: replace them.
  // Each restaurant may set its own `hours` and `tables`; without them it uses the ones above.
  // `id` is stored with every booking, so don't change it once bookings exist.
  // Cuisine is a key translated in js/i18n.js (armenian, grill, fish, european, wine, georgian, italian).
  // `image` is a photo in img/ (about 900×600); see img/CREDITS.md for where the current ones come from.
  restaurants: [
    {
      id: "tsiran",
      name: { hy: "Ծիրան Տուն", ru: "Циран Тун", en: "Tsiran House" },
      cuisine: "armenian",
      address: { hy: "Երևան, Աբովյան փ. 24", ru: "Ереван, ул. Абовяна 24", en: "24 Abovyan St, Yerevan" },
      phone: "+374 10 55 01 01",
      image: "img/tsiran.jpg",
    },
    {
      id: "lusnak",
      name: { hy: "Լուսնակ Գրիլ", ru: "Люснак Гриль", en: "Lusnak Grill" },
      cuisine: "grill",
      address: { hy: "Երևան, Թումանյան փ. 15", ru: "Ереван, ул. Туманяна 15", en: "15 Tumanyan St, Yerevan" },
      phone: "+374 10 55 02 02",
      image: "img/lusnak.jpg",
      hours: {
        0: [["13:00", "22:00"]],
        1: [["17:00", "22:00"]],
        2: [["17:00", "22:00"]],
        3: [["17:00", "22:00"]],
        4: [["17:00", "22:00"]],
        5: [["13:00", "23:00"]],
        6: [["13:00", "23:00"]],
      },
    },
    {
      id: "sevan",
      name: { hy: "Սևանի Ափ", ru: "Севани Ап", en: "Sevani Ap" },
      cuisine: "fish",
      address: { hy: "Երևան, Սարյան փ. 8", ru: "Ереван, ул. Сарьяна 8", en: "8 Saryan St, Yerevan" },
      phone: "+374 10 55 03 03",
      image: "img/sevan.jpg",
      tables: [
        { id: "S1", seats: 2, area: "window" },
        { id: "S2", seats: 2, area: "window" },
        { id: "S3", seats: 4, area: "hall" },
        { id: "S4", seats: 4, area: "terrace" },
        { id: "S5", seats: 6, area: "terrace" },
        { id: "S6", seats: 10, area: "private" },
      ],
    },
    {
      id: "nrneni",
      name: { hy: "Նռնենի Կաֆե", ru: "Кафе Нрнени", en: "Nrneni Café" },
      cuisine: "european",
      address: { hy: "Երևան, Հյուսիսային պող. 5", ru: "Ереван, Северный пр. 5", en: "5 Northern Ave, Yerevan" },
      phone: "+374 10 55 04 04",
      image: "img/nrneni.jpg",
      hours: {
        0: [["10:00", "20:00"]],
        1: [["10:00", "20:00"]],
        2: [["10:00", "20:00"]],
        3: [["10:00", "20:00"]],
        4: [["10:00", "20:00"]],
        5: [["10:00", "21:00"]],
        6: [["10:00", "21:00"]],
      },
      tables: [
        { id: "N1", seats: 2, area: "window" },
        { id: "N2", seats: 2, area: "window" },
        { id: "N3", seats: 2, area: "bar" },
        { id: "N4", seats: 4, area: "hall" },
        { id: "N5", seats: 4, area: "hall" },
        { id: "N6", seats: 6, area: "terrace" },
      ],
    },
    {
      id: "areni",
      name: { hy: "Արենի Գինետուն", ru: "Винный дом Арени", en: "Areni Wine House" },
      cuisine: "wine",
      address: { hy: "Երևան, Մաշտոցի պող. 31", ru: "Ереван, пр. Маштоца 31", en: "31 Mashtots Ave, Yerevan" },
      phone: "+374 10 55 05 05",
      image: "img/areni.jpg",
      hours: {
        0: [["17:00", "23:00"]],
        1: [],
        2: [["17:00", "23:00"]],
        3: [["17:00", "23:00"]],
        4: [["17:00", "23:00"]],
        5: [["17:00", "23:30"]],
        6: [["17:00", "23:30"]],
      },
      tables: [
        { id: "A1", seats: 2, area: "bar" },
        { id: "A2", seats: 2, area: "bar" },
        { id: "A3", seats: 2, area: "window" },
        { id: "A4", seats: 4, area: "hall" },
        { id: "A5", seats: 4, area: "hall" },
        { id: "A6", seats: 8, area: "private" },
      ],
    },
    {
      id: "kovkas",
      name: { hy: "Կովկաս", ru: "Ковкас", en: "Kovkas" },
      cuisine: "georgian",
      address: { hy: "Երևան, Պուշկինի փ. 12", ru: "Ереван, ул. Пушкина 12", en: "12 Pushkin St, Yerevan" },
      phone: "+374 10 55 06 06",
      image: "img/kovkas.jpg",
    },
    {
      id: "manana",
      name: { hy: "Մանանա Պիցցերիա", ru: "Пиццерия Манана", en: "Manana Pizzeria" },
      cuisine: "italian",
      address: { hy: "Երևան, Տերյան փ. 40", ru: "Ереван, ул. Теряна 40", en: "40 Teryan St, Yerevan" },
      phone: "+374 10 55 07 07",
      image: "img/manana.jpg",
      hours: {
        0: [["11:00", "22:00"]],
        1: [["11:00", "22:00"]],
        2: [["11:00", "22:00"]],
        3: [["11:00", "22:00"]],
        4: [["11:00", "22:00"]],
        5: [["11:00", "23:00"]],
        6: [["11:00", "23:00"]],
      },
      tables: [
        { id: "M1", seats: 2, area: "window" },
        { id: "M2", seats: 2, area: "window" },
        { id: "M3", seats: 4, area: "hall" },
        { id: "M4", seats: 4, area: "hall" },
        { id: "M5", seats: 4, area: "hall" },
        { id: "M6", seats: 6, area: "hall" },
        { id: "M7", seats: 6, area: "terrace" },
      ],
    },
    {
      id: "kaskad",
      name: { hy: "Կասկադ Թերաս", ru: "Каскад Терас", en: "Kaskad Terrace" },
      cuisine: "armenian",
      address: { hy: "Երևան, Թամանյան փ. 3", ru: "Ереван, ул. Таманяна 3", en: "3 Tamanyan St, Yerevan" },
      phone: "+374 10 55 08 08",
      image: "img/kaskad.jpg",
      tables: [
        { id: "K1", seats: 2, area: "terrace" },
        { id: "K2", seats: 2, area: "terrace" },
        { id: "K3", seats: 4, area: "terrace" },
        { id: "K4", seats: 4, area: "terrace" },
        { id: "K5", seats: 4, area: "hall" },
        { id: "K6", seats: 6, area: "hall" },
        { id: "K7", seats: 10, area: "private" },
      ],
    },
  ],
  // Language shown on a visitor's first visit: "hy", "ru" or "en".
  // Their own choice from the switcher is remembered after that.
  defaultLanguage: "hy",
};
