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
  // Occasions a guest can mark a booking with, and the sign staff see next to it.
  // Keys are translated in js/i18n.js (occasion.birthday, ...).
  occasions: { birthday: "🎂", anniversary: "💍", date: "❤️", business: "💼", celebration: "🎉" },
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
  // `city` is the main venue's city and `branches` its venues in other cities. A branch has its own
  // id, city, address and phone, and uses the restaurant's name, cuisine, photo, hours and tables
  // unless it sets its own `hours` or `tables`. City is a key translated in js/i18n.js
  // (yerevan, gyumri, vanadzor, kapan, ejmiatsin, jermuk).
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
      city: "yerevan",
      branches: [
        {
          id: "tsiran-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Ռիժկովի փ. 18", ru: "Гюмри, ул. Рыжкова 18", en: "18 Ryzhkov St, Gyumri" },
          phone: "+374 312 5 01 11",
        },
        {
          id: "tsiran-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Տիգրան Մեծի պող. 42", ru: "Ванадзор, пр. Тиграна Меца 42", en: "42 Tigran Mets Ave, Vanadzor" },
          phone: "+374 322 5 02 12",
        },
        {
          id: "tsiran-kapan",
          city: "kapan",
          address: { hy: "Կապան, Շահումյան փ. 7", ru: "Капан, ул. Шаумяна 7", en: "7 Shahumyan St, Kapan" },
          phone: "+374 285 5 03 13",
        },
      ],
    },
    {
      id: "lusnak",
      name: { hy: "Լուսնակ Գրիլ", ru: "Люснак Гриль", en: "Lusnak Grill" },
      cuisine: "grill",
      address: { hy: "Երևան, Թումանյան փ. 15", ru: "Ереван, ул. Туманяна 15", en: "15 Tumanyan St, Yerevan" },
      phone: "+374 10 55 02 02",
      image: "img/lusnak.jpg",
      city: "yerevan",
      branches: [
        {
          id: "lusnak-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Աբովյան փ. 103", ru: "Гюмри, ул. Абовяна 103", en: "103 Abovyan St, Gyumri" },
          phone: "+374 312 5 04 14",
        },
        {
          id: "lusnak-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Մաշտոցի փ. 21", ru: "Эчмиадзин, ул. Маштоца 21", en: "21 Mashtots St, Etchmiadzin" },
          phone: "+374 231 5 05 15",
        },
      ],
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
      city: "yerevan",
      branches: [
        {
          id: "sevan-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Բաղրամյան փ. 11", ru: "Ванадзор, ул. Баграмяна 11", en: "11 Baghramyan St, Vanadzor" },
          phone: "+374 322 5 06 16",
        },
        {
          id: "sevan-jermuk",
          city: "jermuk",
          address: { hy: "Ջերմուկ, Շահումյան փ. 9", ru: "Джермук, ул. Шаумяна 9", en: "9 Shahumyan St, Jermuk" },
          phone: "+374 287 5 07 17",
        },
      ],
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
      city: "yerevan",
      branches: [
        {
          id: "nrneni-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Վարդանանց հր. 4", ru: "Гюмри, пл. Вардананц 4", en: "4 Vardanants Sq, Gyumri" },
          phone: "+374 312 5 08 18",
        },
        {
          id: "nrneni-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Ատարբեկյան փ. 30", ru: "Эчмиадзин, ул. Атарбекяна 30", en: "30 Atarbekyan St, Etchmiadzin" },
          phone: "+374 231 5 09 19",
        },
        {
          id: "nrneni-jermuk",
          city: "jermuk",
          address: { hy: "Ջերմուկ, Մյասնիկյան փ. 2", ru: "Джермук, ул. Мясникяна 2", en: "2 Myasnikyan St, Jermuk" },
          phone: "+374 287 5 10 20",
        },
      ],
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
      city: "yerevan",
      branches: [
        {
          id: "areni-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Սպանդարյան փ. 14", ru: "Эчмиадзин, ул. Спандаряна 14", en: "14 Spandaryan St, Etchmiadzin" },
          phone: "+374 231 5 11 21",
        },
        {
          id: "areni-kapan",
          city: "kapan",
          address: { hy: "Կապան, Գարեգին Նժդեհի փ. 25", ru: "Капан, ул. Гарегина Нжде 25", en: "25 Garegin Nzhdeh St, Kapan" },
          phone: "+374 285 5 12 22",
        },
      ],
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
      city: "yerevan",
      branches: [
        {
          id: "kovkas-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Բաթումի փ. 6", ru: "Ванадзор, ул. Батуми 6", en: "6 Batumi St, Vanadzor" },
          phone: "+374 322 5 13 23",
        },
        {
          id: "kovkas-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Գորկու փ. 57", ru: "Гюмри, ул. Горького 57", en: "57 Gorky St, Gyumri" },
          phone: "+374 312 5 14 24",
        },
      ],
    },
    {
      id: "manana",
      name: { hy: "Մանանա Պիցցերիա", ru: "Пиццерия Манана", en: "Manana Pizzeria" },
      cuisine: "italian",
      address: { hy: "Երևան, Տերյան փ. 40", ru: "Ереван, ул. Теряна 40", en: "40 Teryan St, Yerevan" },
      phone: "+374 10 55 07 07",
      image: "img/manana.jpg",
      city: "yerevan",
      branches: [
        {
          id: "manana-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Շիրազի փ. 12", ru: "Гюмри, ул. Шираза 12", en: "12 Shiraz St, Gyumri" },
          phone: "+374 312 5 15 25",
        },
        {
          id: "manana-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Մյասնիկյան փ. 19", ru: "Ванадзор, ул. Мясникяна 19", en: "19 Myasnikyan St, Vanadzor" },
          phone: "+374 322 5 16 26",
        },
        {
          id: "manana-kapan",
          city: "kapan",
          address: { hy: "Կապան, Արամ Մանուկյանի փ. 3", ru: "Капан, ул. Арама Манукяна 3", en: "3 Aram Manukyan St, Kapan" },
          phone: "+374 285 5 17 27",
        },
      ],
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
      city: "yerevan",
      branches: [
        {
          id: "kaskad-jermuk",
          city: "jermuk",
          address: { hy: "Ջերմուկ, Նալբանդյան փ. 15", ru: "Джермук, ул. Налбандяна 15", en: "15 Nalbandyan St, Jermuk" },
          phone: "+374 287 5 18 28",
        },
        {
          id: "kaskad-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Վազգեն Ա-ի փ. 8", ru: "Эчмиадзин, ул. Вазгена I 8", en: "8 Vazgen I St, Etchmiadzin" },
          phone: "+374 231 5 19 29",
        },
      ],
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
