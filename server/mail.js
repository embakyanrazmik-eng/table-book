// Emails to guests, written in the language they used on the site.
// Sent over SMTP (any provider: Resend, Gmail, Mailgun...). Without SMTP_HOST the
// emails are printed to the server console instead, which is handy for trying things out.
const { config, availability } = require("./shared");

const SITE_URL = (process.env.SITE_URL || "http://localhost:" + (process.env.PORT || 3000)).replace(/\/+$/, "");
const FROM = process.env.MAIL_FROM || config.restaurantName + " <no-reply@localhost>";

let transport = null;
if (process.env.SMTP_HOST) {
  const nodemailer = require("nodemailer");
  const port = Number(process.env.SMTP_PORT || 587);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

const TEXTS = {
  hy: {
    subject_confirmation: "Ամրագրումը հաստատված է",
    subject_reminder: "Հիշեցում. վաղը սպասում ենք ձեզ",
    hello: "Բարև, {name}։",
    intro_confirmation: "Ձեր սեղանն ամրագրված է։ Սպասում ենք ձեզ։",
    intro_reminder: "Հիշեցնում ենք, որ վաղը սպասում ենք ձեզ։ Եթե չեք կարող գալ, խնդրում ենք չեղարկել ամրագրումը։",
    restaurant: "Ռեստորան՝",
    address: "Հասցե՝",
    date: "Ամսաթիվ՝",
    time: "Ժամ՝",
    guests: "Հյուրեր՝",
    code: "Ամրագրման կոդ՝",
    link: "Ամրագրումը դիտելու կամ չեղարկելու համար այցելեք {url} և օգտագործեք ամրագրման կոդը։",
    subject_signin: "Ձեր մուտքի հղումը",
    intro_signin: "Սեղմեք հղման վրա՝ մուտք գործելու համար։ Հղումը գործում է 1 ժամ։",
    button_signin: "Մուտք գործել",
    subject_signup: "Հաստատեք գրանցումը",
    intro_signup: "Սեղմեք հղման վրա՝ գրանցումը հաստատելու համար։ Հղումը գործում է 1 ժամ։",
    button_signup: "Հաստատել գրանցումը",
    ignore: "Եթե դուք չեք խնդրել այս նամակը, պարզապես անտեսեք այն։",
  },
  ru: {
    subject_confirmation: "Бронь подтверждена",
    subject_reminder: "Напоминание: ждём вас завтра",
    hello: "Здравствуйте, {name}!",
    intro_confirmation: "Ваш столик забронирован. Ждём вас!",
    intro_reminder: "Напоминаем, что ждём вас завтра. Если не сможете прийти, пожалуйста, отмените бронь.",
    restaurant: "Ресторан:",
    address: "Адрес:",
    date: "Дата:",
    time: "Время:",
    guests: "Гости:",
    code: "Код брони:",
    link: "Чтобы посмотреть или отменить бронь, откройте {url} и введите код брони.",
    subject_signin: "Ваша ссылка для входа",
    intro_signin: "Нажмите на ссылку, чтобы войти. Ссылка действует 1 час.",
    button_signin: "Войти",
    subject_signup: "Подтвердите регистрацию",
    intro_signup: "Нажмите на ссылку, чтобы подтвердить регистрацию. Ссылка действует 1 час.",
    button_signup: "Подтвердить регистрацию",
    ignore: "Если вы не запрашивали это письмо, просто проигнорируйте его.",
  },
  en: {
    subject_confirmation: "Your booking is confirmed",
    subject_reminder: "Reminder: see you tomorrow",
    hello: "Hello {name},",
    intro_confirmation: "Your table is booked. We look forward to seeing you!",
    intro_reminder: "Just a reminder that we're expecting you tomorrow. If you can't make it, please cancel your booking.",
    restaurant: "Restaurant:",
    address: "Address:",
    date: "Date:",
    time: "Time:",
    guests: "Guests:",
    code: "Booking code:",
    link: "To view or cancel your booking, visit {url} and use your booking code.",
    subject_signin: "Your sign-in link",
    intro_signin: "Click the link to sign in. It works for 1 hour.",
    button_signin: "Sign in",
    subject_signup: "Confirm your sign-up",
    intro_signup: "Click the link to confirm your sign-up. It works for 1 hour.",
    button_signup: "Confirm sign-up",
    ignore: "If you didn't ask for this email, just ignore it.",
  },
};

// Occasion names for the booking emails; the signs come from js/config.js.
const OCCASIONS = {
  hy: { label: "Առիթ՝", birthday: "Ծննդյան օր", anniversary: "Տարեդարձ", date: "Ռոմանտիկ ընթրիք", business: "Գործնական հանդիպում", celebration: "Տոնակատարություն" },
  ru: { label: "Повод:", birthday: "День рождения", anniversary: "Годовщина", date: "Романтический ужин", business: "Деловая встреча", celebration: "Праздник" },
  en: { label: "Occasion:", birthday: "Birthday", anniversary: "Anniversary", date: "Romantic dinner", business: "Business meeting", celebration: "Celebration" },
};

const DATES = {
  hy: {
    days: ["կիրակի", "երկուշաբթի", "երեքշաբթի", "չորեքշաբթի", "հինգշաբթի", "ուրբաթ", "շաբաթ"],
    months: ["հունվարի", "փետրվարի", "մարտի", "ապրիլի", "մայիսի", "հունիսի", "հուլիսի", "օգոստոսի", "սեպտեմբերի", "հոկտեմբերի", "նոյեմբերի", "դեկտեմբերի"],
    suffix: " թ.",
  },
  ru: {
    days: ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"],
    months: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
    suffix: " г.",
  },
  en: {
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    suffix: "",
  },
};

function langOf(lang) {
  return TEXTS[lang] ? lang : "hy";
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Same formats as the website, e.g. "ուրբաթ, 30 հոկտեմբերի 2026 թ.".
function formatDate(day, lang) {
  const [y, m, d] = day.split("-").map(Number);
  const f = DATES[langOf(lang)];
  return f.days[new Date(y, m - 1, d).getDay()] + ", " + d + " " + f.months[m - 1] + " " + y + f.suffix;
}

function layout(paragraphs) {
  return '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#2b2420">' +
    paragraphs.map((p) => "<p>" + p + "</p>").join("") +
    "<p>" + esc(config.restaurantName) + "</p></div>";
}

// Plain-text version, also used for the console when SMTP isn't set up.
function toText(html) {
  return html
    .replace(/<a href="([^"]*)"[^>]*>(.*?)<\/a>/g, (m, href, text) => (text === href ? href : text + ": " + href))
    .replace(/<br>|<\/p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .trim();
}

async function send(to, subject, html) {
  if (!transport) {
    console.log("\n[email to " + to + "] " + subject + "\n" + toText(html) + "\n");
    return;
  }
  await transport.sendMail({ from: FROM, to, subject, html, text: toText(html) });
}

// kind is "confirmation" or "reminder". b is a booking as the API returns it.
function bookingEmail(b, kind) {
  const l = langOf(b.lang);
  const tx = TEXTS[l];
  const findUrl = SITE_URL + "/find.html";
  const r = availability.restaurant(b.restaurantId);
  const rName = r ? r.name[l] || r.name.en : config.restaurantName;
  return send(b.email, tx["subject_" + kind] + " · " + rName, layout([
    esc(tx.hello.replace("{name}", b.name)),
    esc(tx["intro_" + kind]),
    "<b>" + esc(tx.restaurant) + "</b> " + esc(rName) + "<br>" +
      (r ? "<b>" + esc(tx.address) + "</b> " + esc(r.address[l] || r.address.en) + "<br>" : "") +
      "<b>" + esc(tx.date) + "</b> " + esc(formatDate(b.date, b.lang)) + "<br>" +
      "<b>" + esc(tx.time) + "</b> " + esc(b.time) + "<br>" +
      (b.occasion && OCCASIONS[l][b.occasion]
        ? "<b>" + esc(OCCASIONS[l].label) + "</b> " + esc((config.occasions[b.occasion] || "") + " " + OCCASIONS[l][b.occasion]) + "<br>"
        : "") +
      "<b>" + esc(tx.guests) + "</b> " + b.partySize + "<br>" +
      "<b>" + esc(tx.code) + '</b> <span style="font-size:20px;letter-spacing:2px;color:#9c3d24">' + esc(b.ref) + "</span>",
    esc(tx.link).replace("{url}", '<a href="' + esc(findUrl) + '">' + esc(findUrl) + "</a>"),
  ]));
}

// purpose is "signin" or "signup"; token comes from auth.createEmailToken.
function linkEmail(email, purpose, token, lang) {
  const tx = TEXTS[langOf(lang)];
  const url = SITE_URL + "/login.html?token=" + encodeURIComponent(token);
  return send(email, tx["subject_" + purpose] + " · " + config.restaurantName, layout([
    esc(tx["intro_" + purpose]),
    '<a href="' + esc(url) + '" style="display:inline-block;padding:10px 18px;background:#9c3d24;color:#fff;border-radius:8px;text-decoration:none">' +
      esc(tx["button_" + purpose]) + "</a>",
    '<a href="' + esc(url) + '">' + esc(url) + "</a>",
    esc(tx.ignore),
  ]));
}

module.exports = { enabled: !!transport, SITE_URL, bookingEmail, linkEmail };
