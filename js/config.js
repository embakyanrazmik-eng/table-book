// Restaurant settings. Edit these to match your venue.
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
  tables: [
    { id: "T1", seats: 2, area: "Պատուհանի մոտ" },
    { id: "T2", seats: 2, area: "Պատուհանի մոտ" },
    { id: "T3", seats: 2, area: "Բար" },
    { id: "T4", seats: 2, area: "Բար" },
    { id: "T5", seats: 4, area: "Սրահ" },
    { id: "T6", seats: 4, area: "Սրահ" },
    { id: "T7", seats: 4, area: "Սրահ" },
    { id: "T8", seats: 4, area: "Տեռաս" },
    { id: "T9", seats: 6, area: "Սրահ" },
    { id: "T10", seats: 6, area: "Տեռաս" },
    { id: "T11", seats: 10, area: "Առանձին սենյակ" },
  ],
  // PIN for the staff page. This only keeps casual visitors out; it is not real security.
  adminPin: "1234",
};
