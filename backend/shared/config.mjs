// Site and restaurant settings, shared by the React pages and the server. Edit these to match your venues,
// then rebuild the pages (npm run build) and restart the server (npm start).
export const config = {
  restaurantName: "Table & Book",
  // General contact details on the contact page. Made up: replace them.
  contact: { phone: "+374 10 55 00 00", email: "info@tableandbook.am" },
  // How long a table is held for one booking, in minutes.
  slotDurationMin: 120,
  // Minutes between bookable start times.
  slotIntervalMin: 30,
  // How far ahead guests may book, in days.
  maxDaysAhead: 60,
  maxPartySize: 10,
  // Occasions a guest can mark a booking with, and the sign staff see next to it.
  // Keys are translated in src/lib/i18n.js (occasion.birthday, ...).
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
  // Default tables. Area is a key translated in src/lib/i18n.js (window, bar, hall, terrace, private).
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
  // unless it sets its own `hours` or `tables`. City is a key translated in src/lib/i18n.js
  // (yerevan, gyumri, vanadzor, kapan, ejmiatsin, jermuk).
  // Cuisine is a key translated in src/lib/i18n.js (armenian, grill, fish, european, wine, georgian, italian).
  // `coords` is [latitude, longitude] for the map on the booking page. The current ones point at the street
  // (or, where OpenStreetMap had no such street, the city centre), since the addresses are made up: replace them.
  // `image` is a photo in public/img/ (about 900×600); see public/img/CREDITS.md for where the current ones come from.
  restaurants: [
    {
      id: "tsiran",
      name: { hy: "Ծիրան Տուն", ru: "Циран Тун" },
      cuisine: "armenian",
      address: { hy: "Երևան, Աբովյան փ. 24", ru: "Ереван, ул. Абовяна 24" },
      coords: [40.18753, 44.52346],
      phone: "+374 10 55 01 01",
      image: "img/tsiran.jpg",
      city: "yerevan",
      branches: [
        {
          id: "tsiran-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Ռիժկովի փ. 18", ru: "Гюмри, ул. Рыжкова 18" },
          coords: [40.78659, 43.84372],
          phone: "+374 312 5 01 11",
        },
        {
          id: "tsiran-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Տիգրան Մեծի պող. 42", ru: "Ванадзор, пр. Тиграна Меца 42" },
          coords: [40.81387, 44.47663],
          phone: "+374 322 5 02 12",
        },
        {
          id: "tsiran-kapan",
          city: "kapan",
          address: { hy: "Կապան, Շահումյան փ. 7", ru: "Капан, ул. Шаумяна 7" },
          coords: [39.20544, 46.40973],
          phone: "+374 285 5 03 13",
        },
      ],
    },
    {
      id: "lusnak",
      name: { hy: "Լուսնակ Գրիլ", ru: "Люснак Гриль" },
      cuisine: "grill",
      address: { hy: "Երևան, Թումանյան փ. 15", ru: "Ереван, ул. Туманяна 15" },
      coords: [40.18221, 44.51776],
      phone: "+374 10 55 02 02",
      image: "img/lusnak.jpg",
      city: "yerevan",
      branches: [
        {
          id: "lusnak-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Աբովյան փ. 103", ru: "Гюмри, ул. Абовяна 103" },
          coords: [40.78823, 43.84126],
          phone: "+374 312 5 04 14",
        },
        {
          id: "lusnak-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Մաշտոցի փ. 21", ru: "Эчмиадзин, ул. Маштоца 21" },
          coords: [40.16672, 44.30492],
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
      name: { hy: "Սևանի Ափ", ru: "Севани Ап" },
      cuisine: "fish",
      address: { hy: "Երևան, Սարյան փ. 8", ru: "Ереван, ул. Сарьяна 8" },
      coords: [40.18546, 44.50707],
      phone: "+374 10 55 03 03",
      image: "img/sevan.jpg",
      city: "yerevan",
      branches: [
        {
          id: "sevan-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Բաղրամյան փ. 11", ru: "Ванадзор, ул. Баграмяна 11" },
          coords: [40.83094, 44.44148],
          phone: "+374 322 5 06 16",
        },
        {
          id: "sevan-jermuk",
          city: "jermuk",
          address: { hy: "Ջերմուկ, Շահումյան փ. 9", ru: "Джермук, ул. Шаумяна 9" },
          coords: [39.83583, 45.66546],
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
      name: { hy: "Նռնենի Կաֆե", ru: "Кафе Нрнени" },
      cuisine: "european",
      address: { hy: "Երևան, Հյուսիսային պող. 5", ru: "Ереван, Северный пр. 5" },
      coords: [40.18463, 44.51494],
      phone: "+374 10 55 04 04",
      image: "img/nrneni.jpg",
      city: "yerevan",
      branches: [
        {
          id: "nrneni-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Վարդանանց հր. 4", ru: "Гюмри, пл. Вардананц 4" },
          coords: [40.78524, 43.84158],
          phone: "+374 312 5 08 18",
        },
        {
          id: "nrneni-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Ատարբեկյան փ. 30", ru: "Эчмиадзин, ул. Атарбекяна 30" },
          coords: [40.16278, 44.29317],
          phone: "+374 231 5 09 19",
        },
        {
          id: "nrneni-jermuk",
          city: "jermuk",
          address: { hy: "Ջերմուկ, Մյասնիկյան փ. 2", ru: "Джермук, ул. Мясникяна 2" },
          coords: [39.83561, 45.66662],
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
      name: { hy: "Արենի Գինետուն", ru: "Винный дом Арени" },
      cuisine: "wine",
      address: { hy: "Երևան, Մաշտոցի պող. 31", ru: "Ереван, пр. Маштоца 31" },
      coords: [40.18616, 44.51404],
      phone: "+374 10 55 05 05",
      image: "img/areni.jpg",
      city: "yerevan",
      branches: [
        {
          id: "areni-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Սպանդարյան փ. 14", ru: "Эчмиадзин, ул. Спандаряна 14" },
          coords: [40.17184, 44.29439],
          phone: "+374 231 5 11 21",
        },
        {
          id: "areni-kapan",
          city: "kapan",
          address: { hy: "Կապան, Գարեգին Նժդեհի փ. 25", ru: "Капан, ул. Гарегина Нжде 25" },
          coords: [39.19572, 46.3948],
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
      name: { hy: "Կովկաս", ru: "Ковкас" },
      cuisine: "georgian",
      address: { hy: "Երևան, Պուշկինի փ. 12", ru: "Ереван, ул. Пушкина 12" },
      coords: [40.18098, 44.51512],
      phone: "+374 10 55 06 06",
      image: "img/kovkas.jpg",
      city: "yerevan",
      branches: [
        {
          id: "kovkas-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Բաթումի փ. 6", ru: "Ванадзор, ул. Батуми 6" },
          coords: [40.8114, 44.47928],
          phone: "+374 322 5 13 23",
        },
        {
          id: "kovkas-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Գորկու փ. 57", ru: "Гюмри, ул. Горького 57" },
          coords: [40.78521, 43.84161],
          phone: "+374 312 5 14 24",
        },
      ],
    },
    {
      id: "manana",
      name: { hy: "Մանանա Պիցցերիա", ru: "Пиццерия Манана" },
      cuisine: "italian",
      address: { hy: "Երևան, Տերյան փ. 40", ru: "Ереван, ул. Теряна 40" },
      coords: [40.18472, 44.51679],
      phone: "+374 10 55 07 07",
      image: "img/manana.jpg",
      city: "yerevan",
      branches: [
        {
          id: "manana-gyumri",
          city: "gyumri",
          address: { hy: "Գյումրի, Շիրազի փ. 12", ru: "Гюмри, ул. Шираза 12" },
          coords: [40.78767, 43.83845],
          phone: "+374 312 5 15 25",
        },
        {
          id: "manana-vanadzor",
          city: "vanadzor",
          address: { hy: "Վանաձոր, Մյասնիկյան փ. 19", ru: "Ванадзор, ул. Мясникяна 19" },
          coords: [40.80935, 44.49237],
          phone: "+374 322 5 16 26",
        },
        {
          id: "manana-kapan",
          city: "kapan",
          address: { hy: "Կապան, Արամ Մանուկյանի փ. 3", ru: "Капан, ул. Арама Манукяна 3" },
          coords: [39.20697, 46.39012],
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
      name: { hy: "Կասկադ Թերաս", ru: "Каскад Терас" },
      cuisine: "armenian",
      address: { hy: "Երևան, Թամանյան փ. 3", ru: "Ереван, ул. Таманяна 3" },
      coords: [40.18925, 44.51567],
      phone: "+374 10 55 08 08",
      image: "img/kaskad.jpg",
      city: "yerevan",
      branches: [
        {
          id: "kaskad-jermuk",
          city: "jermuk",
          address: { hy: "Ջերմուկ, Նալբանդյան փ. 15", ru: "Джермук, ул. Налбандяна 15" },
          coords: [39.83882, 45.67126],
          phone: "+374 287 5 18 28",
        },
        {
          id: "kaskad-ejmiatsin",
          city: "ejmiatsin",
          address: { hy: "Էջմիածին, Վազգեն Ա-ի փ. 8", ru: "Эчмиадзин, ул. Вазгена I 8" },
          coords: [40.1631, 44.29079],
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
  // Language shown on a visitor's first visit: "hy" or "ru".
  // Their own choice from the switcher is remembered after that.
  defaultLanguage: "hy",
};
