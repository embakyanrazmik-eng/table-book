// Translations and the language switcher.
// Static text: elements with data-i18n (text), data-i18n-placeholder or data-i18n-aria.
// Dynamic text: TB.i18n.t("key", {param: value}). A value can be a function for plurals.
window.TB = window.TB || {};

TB.i18n = (function () {
  const LANGS = { hy: "ՀԱՅ", ru: "РУС", en: "ENG" };
  const KEY = "tablebook.lang";

  // Russian has three plural forms: 1 гость, 2 гостя, 5 гостей (11–14 take the last).
  function ru(n, one, few, many) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }

  const dict = {
    hy: {
      "page.title": "Սեղանի ամրագրում",
      "nav.myBookings": "Իմ ամրագրումները",
      "nav.staff": "Աշխատակազմ",
      "nav.guestPage": "Հյուրերի էջ",
      "nav.home": "Գլխավոր",
      "nav.find": "Գտնել ամրագրումը",
      "nav.signIn": "Մուտք",
      "hero.title": "Ամրագրեք սեղան",
      "hero.text": "Ընտրեք օրը, նշեք հյուրերի քանակը և ընտրեք ժամը։",
      "f.date": "Ամսաթիվ",
      "f.guests": "Հյուրեր",
      "f.name": "Անուն",
      "f.phone": "Հեռախոս",
      "f.email": "Էլ. փոստ",
      "f.optional": "(ըստ ցանկության)",
      "f.notes": "Նշումներ",
      "f.requests": "Հատուկ ցանկություններ",
      "f.requestsPh": "Ալերգիաներ, մանկական աթոռ, առիթ...",
      "f.password": "Գաղտնաբառ",
      "guests": (p) => p.n + " հյուր",
      "slots.title": "Ազատ ժամեր",
      "msg.pickDate": "Խնդրում ենք ընտրել ամսաթիվ առաջիկա {days} օրվա ընթացքում։",
      "msg.closed": "{date}՝ մենք փակ ենք։ Խնդրում ենք ընտրել այլ օր։",
      "msg.loading": "Բեռնվում է...",
      "msg.noneLeftToday": "Այսօր ազատ ժամեր այլևս չկան։ Խնդրում ենք ընտրել այլ օր։",
      "msg.fullyBooked": "Ցավոք, այս օրը {guests}ի համար ազատ սեղան չկա։",
      "msg.network": "Կապի սխալ։ Ստուգեք ինտերնետը և նորից փորձեք։",
      "msg.tooMany": "Չափազանց շատ փորձեր։ Խնդրում ենք փորձել մի քանի րոպե հետո։",
      "msg.slotTaken": "Ցավոք, այդ ժամն արդեն զբաղված է։ Խնդրում ենք ընտրել այլ ժամ։",
      "atTime": "{date}, ժամը {time}",
      "details.title": "Ձեր տվյալները",
      "btn.changeTime": "Փոխել ժամը",
      "btn.confirm": "Հաստատել ամրագրումը",
      "btn.back": "Հետ",
      "btn.ok": "Լավ",
      "btn.find": "Գտնել",
      "btn.signOut": "Ելք",
      "btn.signIn": "Մուտք",
      "btn.today": "Այսօր",
      "btn.cancel": "Չեղարկել",
      "btn.cancelBooking": "Չեղարկել ամրագրումը",
      "btn.newBooking": "Նոր ամրագրում",
      "btn.seat": "Ժամանել է",
      "conf.title": "Ամրագրումը հաստատված է։",
      "conf.text": "Շնորհակալություն, {name}։ Սպասում ենք ձեզ {date}, ժամը {time}-ին ({guests})։",
      "conf.refLabel": "Ձեր ամրագրման կոդը՝",
      "conf.keep": "Պահեք այս կոդը՝ ամրագրումը փոխելու կամ չեղարկելու համար։",
      "conf.emailed": "Կոդը և մանրամասներն ուղարկել ենք {email} հասցեին։ Այցից մեկ օր առաջ կստանաք հիշեցում։",
      "confirmCancel": "Չեղարկե՞լ այս ամրագրումը։",
      "confirmCancelRef": "Չեղարկե՞լ {ref} ամրագրումը։",
      "lbl.name": "Անուն՝",
      "lbl.notes": "Նշումներ՝",
      "lbl.status": "Կարգավիճակ՝",
      "lbl.code": "Կոդ՝",
      "status.confirmed": "Հաստատված",
      "status.seated": "Ժամանել է",
      "status.cancelled": "Չեղարկված",
      "wl.cta": "Չե՞ք գտել հարմար ժամ։ Թողեք ձեր տվյալները, և մենք կկապվենք ձեզ հետ, երբ սեղան ազատվի։",
      "wl.join": "Գրանցվել սպասման ցուցակում",
      "wl.title": "Սպասման ցուցակ",
      "wl.time": "Ցանկալի ժամ",
      "wl.anyTime": "Ցանկացած ժամ",
      "wl.anyTimeOn": "{date}, ցանկացած ժամ",
      "wl.any": "Ցանկացած",
      "wl.submit": "Գրանցվել",
      "wl.doneTitle": "Դուք սպասման ցուցակում եք",
      "wl.doneText": "{when} · {guests}։ Երբ սեղան ազատվի, կզանգահարենք {phone} համարով։",
      "wl.empty": "Այս օրվա համար սպասողներ չկան։",
      "wl.freeTable": "Ազատ սեղան",
      "wl.noFree": "չկա",
      "wl.status.waiting": "Սպասում է",
      "wl.status.contacted": "Կապ է հաստատվել",
      "wl.status.booked": "Ամրագրվել է",
      "wl.status.removed": "Հեռացված",
      "wl.btn.contacted": "Կապ հաստատվեց",
      "wl.btn.booked": "Ամրագրվեց",
      "wl.btn.removed": "Հեռացնել",
      "wl.btn.restore": "Վերականգնել",
      "acc.sendLink": "Ստանալ մուտքի հղումը",
      "acc.linkSent": "Մուտքի հղումն ուղարկվեց {email} հասցեին։ Բացեք նամակը և սեղմեք հղման վրա։",
      "acc.sendFailed": "Չհաջողվեց ուղարկել նամակը։ Ստուգեք էլ. փոստը կամ փորձեք մի քանի րոպե հետո։",
      "acc.signedInAs": "Դուք մուտք եք գործել որպես",
      "acc.empty": "Այս էլ. փոստով ամրագրումներ դեռ չկան։",
      "acc.upcoming": "Առաջիկա",
      "acc.past": "Անցած և չեղարկված",
      "lookup.title": "Գտնել ամրագրումը կոդով",
      "lookup.ref": "Ամրագրման կոդ",
      "lookup.refPh": "օր.՝ K7Q2MX",
      "lookup.notFound": "Այս կոդով և էլ. փոստով ամրագրում չի գտնվել։",
      "admin.title": "Աշխատակազմի էջ",
      "login.title": "Մուտք",
      "login.intro": "Մուտք գործեք էլ. փոստով և գաղտնաբառով։",
      "login.wrong": "Սխալ էլ. փոստ կամ գաղտնաբառ։",
      "login.linkExpired": "Հղումը սխալ է կամ ժամկետն անցել է։ Խնդրում ենք ստանալ նոր հղում։",
      "login.noPassword": "Գաղտնաբառ չունե՞ք։",
      "login.toSignup": "Չունե՞ք հաշիվ։ Գրանցվել",
      "login.toSignin": "Արդեն ունե՞ք հաշիվ։ Մուտք",
      "login.signupTitle": "Գրանցում",
      "login.signupIntro": "Ստեղծեք հաշիվ՝ ձեր ամրագրումները տեսնելու և կառավարելու համար։ Գաղտնաբառը՝ առնվազն 6 նիշ։",
      "login.create": "Ստեղծել հաշիվ",
      "login.exists": "Այս էլ. փոստով հաշիվ արդեն կա։ Մուտք գործեք կամ ստացեք մուտքի հղումը։",
      "login.confirmSent": "Մենք նամակ ուղարկեցինք {email} հասցեին։ Հաստատեք գրանցումը նամակի հղումով։",
      "f.newPassword": "Նոր գաղտնաբառ",
      "pw.intro": "Սահմանեք գաղտնաբառ՝ հաջորդ անգամ առանց նամակի մուտք գործելու համար։",
      "pw.save": "Պահպանել գաղտնաբառը",
      "pw.saved": "Գաղտնաբառը պահպանված է։",
      "pw.short": "Գաղտնաբառը պետք է լինի առնվազն 6 նիշ։",
      "day.prev": "Նախորդ օր",
      "day.next": "Հաջորդ օր",
      "timeline.title": "Սրահի ժամանակացույց",
      "timeline.closed": "Այս օրը փակ ենք։",
      "bookings.title": "Ամրագրումներ",
      "bookings.empty": "Այս օրվա համար ամրագրումներ չկան։",
      "th.time": "Ժամ",
      "th.code": "Կոդ",
      "th.table": "Սեղան",
      "th.contact": "Կոնտակտ",
      "th.status": "Կարգավիճակ",
      "stats.bookings": () => "ամրագրում",
      "stats.guests": () => "հյուր",
      "stats.waiting": () => "սպասող",
      "stats.network": "Կապի սխալ։ Ստուգեք ինտերնետը։",
      "seats": (p) => p.n + " տեղ",
      "area.window": "Պատուհանի մոտ",
      "area.bar": "Բար",
      "area.hall": "Սրահ",
      "area.terrace": "Տեռաս",
      "area.private": "Առանձին սենյակ",
    },

    ru: {
      "page.title": "Бронирование столика",
      "nav.myBookings": "Мои брони",
      "nav.staff": "Персонал",
      "nav.guestPage": "Страница гостей",
      "nav.home": "Главная",
      "nav.find": "Найти бронь",
      "nav.signIn": "Войти",
      "hero.title": "Забронируйте столик",
      "hero.text": "Выберите день, укажите число гостей и время.",
      "f.date": "Дата",
      "f.guests": "Гости",
      "f.name": "Имя",
      "f.phone": "Телефон",
      "f.email": "Email",
      "f.optional": "(необязательно)",
      "f.notes": "Комментарий",
      "f.requests": "Особые пожелания",
      "f.requestsPh": "Аллергии, детский стул, повод...",
      "f.password": "Пароль",
      "guests": (p) => p.n + " " + ru(p.n, "гость", "гостя", "гостей"),
      "slots.title": "Свободное время",
      "msg.pickDate": "Выберите дату в пределах ближайших {days} дней.",
      "msg.closed": "{date} мы закрыты. Пожалуйста, выберите другой день.",
      "msg.loading": "Загрузка...",
      "msg.noneLeftToday": "На сегодня свободного времени больше нет. Пожалуйста, выберите другой день.",
      "msg.fullyBooked": "К сожалению, в этот день нет свободных столиков ({guests}).",
      "msg.network": "Ошибка связи. Проверьте интернет и попробуйте снова.",
      "msg.tooMany": "Слишком много попыток. Попробуйте через несколько минут.",
      "msg.slotTaken": "К сожалению, это время уже заняли. Пожалуйста, выберите другое.",
      "atTime": "{date}, в {time}",
      "details.title": "Ваши данные",
      "btn.changeTime": "Изменить время",
      "btn.confirm": "Подтвердить бронь",
      "btn.back": "Назад",
      "btn.ok": "Хорошо",
      "btn.find": "Найти",
      "btn.signOut": "Выйти",
      "btn.signIn": "Войти",
      "btn.today": "Сегодня",
      "btn.cancel": "Отменить",
      "btn.cancelBooking": "Отменить бронь",
      "btn.newBooking": "Новая бронь",
      "btn.seat": "Пришёл",
      "conf.title": "Бронь подтверждена!",
      "conf.text": "Спасибо, {name}! Ваша бронь: {date}, {time} ({guests}). Ждём вас!",
      "conf.refLabel": "Код вашей брони:",
      "conf.keep": "Сохраните этот код, чтобы изменить или отменить бронь.",
      "conf.emailed": "Код и детали отправлены на {email}. За день до визита придёт напоминание.",
      "confirmCancel": "Отменить эту бронь?",
      "confirmCancelRef": "Отменить бронь {ref}?",
      "lbl.name": "Имя:",
      "lbl.notes": "Комментарий:",
      "lbl.status": "Статус:",
      "lbl.code": "Код:",
      "status.confirmed": "Подтверждена",
      "status.seated": "Гость пришёл",
      "status.cancelled": "Отменена",
      "wl.cta": "Не нашли удобное время? Оставьте контакты, и мы свяжемся с вами, когда освободится столик.",
      "wl.join": "Записаться в лист ожидания",
      "wl.title": "Лист ожидания",
      "wl.time": "Желаемое время",
      "wl.anyTime": "Любое время",
      "wl.anyTimeOn": "{date}, любое время",
      "wl.any": "Любое",
      "wl.submit": "Записаться",
      "wl.doneTitle": "Вы в листе ожидания",
      "wl.doneText": "{when} · {guests}. Когда освободится столик, мы позвоним по номеру {phone}.",
      "wl.empty": "На этот день в листе ожидания никого нет.",
      "wl.freeTable": "Свободный стол",
      "wl.noFree": "нет",
      "wl.status.waiting": "Ожидает",
      "wl.status.contacted": "Связались",
      "wl.status.booked": "Забронировал",
      "wl.status.removed": "Удалён",
      "wl.btn.contacted": "Связались",
      "wl.btn.booked": "Забронировал",
      "wl.btn.removed": "Удалить",
      "wl.btn.restore": "Вернуть",
      "acc.sendLink": "Получить ссылку для входа",
      "acc.linkSent": "Ссылка для входа отправлена на {email}. Откройте письмо и нажмите на ссылку.",
      "acc.sendFailed": "Не удалось отправить письмо. Проверьте email или попробуйте через несколько минут.",
      "acc.signedInAs": "Вы вошли как",
      "acc.empty": "Броней с этим email пока нет.",
      "acc.upcoming": "Предстоящие",
      "acc.past": "Прошедшие и отменённые",
      "lookup.title": "Найти бронь по коду",
      "lookup.ref": "Код брони",
      "lookup.refPh": "напр. K7Q2MX",
      "lookup.notFound": "Бронь с таким кодом и email не найдена.",
      "admin.title": "Страница персонала",
      "login.title": "Вход",
      "login.intro": "Войдите по email и паролю.",
      "login.wrong": "Неверный email или пароль.",
      "login.linkExpired": "Ссылка неверна или устарела. Получите новую ссылку.",
      "login.noPassword": "Нет пароля?",
      "login.toSignup": "Нет аккаунта? Зарегистрироваться",
      "login.toSignin": "Уже есть аккаунт? Войти",
      "login.signupTitle": "Регистрация",
      "login.signupIntro": "Создайте аккаунт, чтобы видеть свои брони и управлять ими. Пароль не короче 6 символов.",
      "login.create": "Создать аккаунт",
      "login.exists": "Аккаунт с этим email уже есть. Войдите или получите ссылку для входа.",
      "login.confirmSent": "Мы отправили письмо на {email}. Подтвердите регистрацию по ссылке из письма.",
      "f.newPassword": "Новый пароль",
      "pw.intro": "Задайте пароль, чтобы в следующий раз входить без письма.",
      "pw.save": "Сохранить пароль",
      "pw.saved": "Пароль сохранён.",
      "pw.short": "Пароль должен быть не короче 6 символов.",
      "day.prev": "Предыдущий день",
      "day.next": "Следующий день",
      "timeline.title": "Схема зала",
      "timeline.closed": "В этот день мы закрыты.",
      "bookings.title": "Брони",
      "bookings.empty": "На этот день броней нет.",
      "th.time": "Время",
      "th.code": "Код",
      "th.table": "Стол",
      "th.contact": "Контакт",
      "th.status": "Статус",
      "stats.bookings": (p) => ru(p.n, "бронь", "брони", "броней"),
      "stats.guests": (p) => ru(p.n, "гость", "гостя", "гостей"),
      "stats.waiting": () => "в ожидании",
      "stats.network": "Ошибка связи. Проверьте интернет.",
      "seats": (p) => p.n + " " + ru(p.n, "место", "места", "мест"),
      "area.window": "У окна",
      "area.bar": "Бар",
      "area.hall": "Зал",
      "area.terrace": "Терраса",
      "area.private": "Отдельный зал",
    },

    en: {
      "page.title": "Book a Table",
      "nav.myBookings": "My bookings",
      "nav.staff": "Staff",
      "nav.guestPage": "Guest page",
      "nav.home": "Home",
      "nav.find": "Find booking",
      "nav.signIn": "Sign in",
      "hero.title": "Reserve your table",
      "hero.text": "Pick a day, tell us how many are coming, and choose a time.",
      "f.date": "Date",
      "f.guests": "Guests",
      "f.name": "Name",
      "f.phone": "Phone",
      "f.email": "Email",
      "f.optional": "(optional)",
      "f.notes": "Notes",
      "f.requests": "Special requests",
      "f.requestsPh": "Allergies, high chair, occasion...",
      "f.password": "Password",
      "guests": (p) => p.n + (p.n === 1 ? " guest" : " guests"),
      "slots.title": "Available times",
      "msg.pickDate": "Please choose a date within the next {days} days.",
      "msg.closed": "We're closed on {date}. Please pick another day.",
      "msg.loading": "Loading...",
      "msg.noneLeftToday": "There are no more times left today. Please pick another day.",
      "msg.fullyBooked": "Sorry, there are no free tables for {guests} on this day.",
      "msg.network": "Connection error. Check your internet and try again.",
      "msg.tooMany": "Too many attempts. Please try again in a few minutes.",
      "msg.slotTaken": "Sorry, that time has just been taken. Please pick another.",
      "atTime": "{date} at {time}",
      "details.title": "Your details",
      "btn.changeTime": "Change time",
      "btn.confirm": "Confirm booking",
      "btn.back": "Back",
      "btn.ok": "OK",
      "btn.find": "Find",
      "btn.signOut": "Sign out",
      "btn.signIn": "Sign in",
      "btn.today": "Today",
      "btn.cancel": "Cancel",
      "btn.cancelBooking": "Cancel booking",
      "btn.newBooking": "Make another booking",
      "btn.seat": "Seat",
      "conf.title": "You're booked!",
      "conf.text": "Thanks {name}, we'll see you on {date} at {time} ({guests}).",
      "conf.refLabel": "Your booking code:",
      "conf.keep": "Keep this code to change or cancel your booking.",
      "conf.emailed": "We've emailed the code and details to {email}. You'll get a reminder the day before.",
      "confirmCancel": "Cancel this booking?",
      "confirmCancelRef": "Cancel booking {ref}?",
      "lbl.name": "Name:",
      "lbl.notes": "Notes:",
      "lbl.status": "Status:",
      "lbl.code": "Code:",
      "status.confirmed": "Confirmed",
      "status.seated": "Seated",
      "status.cancelled": "Cancelled",
      "wl.cta": "Can't find a good time? Leave your details and we'll contact you when a table frees up.",
      "wl.join": "Join the waitlist",
      "wl.title": "Waitlist",
      "wl.time": "Preferred time",
      "wl.anyTime": "Any time",
      "wl.anyTimeOn": "{date}, any time",
      "wl.any": "Any",
      "wl.submit": "Join",
      "wl.doneTitle": "You're on the waitlist",
      "wl.doneText": "{when} · {guests}. We'll call you at {phone} when a table frees up.",
      "wl.empty": "Nobody on the waitlist for this day.",
      "wl.freeTable": "Free table",
      "wl.noFree": "none",
      "wl.status.waiting": "Waiting",
      "wl.status.contacted": "Contacted",
      "wl.status.booked": "Booked",
      "wl.status.removed": "Removed",
      "wl.btn.contacted": "Contacted",
      "wl.btn.booked": "Booked",
      "wl.btn.removed": "Remove",
      "wl.btn.restore": "Restore",
      "acc.sendLink": "Send me a sign-in link",
      "acc.linkSent": "We've sent a sign-in link to {email}. Open the email and click the link.",
      "acc.sendFailed": "Couldn't send the email. Check the address or try again in a few minutes.",
      "acc.signedInAs": "Signed in as",
      "acc.empty": "No bookings with this email yet.",
      "acc.upcoming": "Upcoming",
      "acc.past": "Past and cancelled",
      "lookup.title": "Find a booking by code",
      "lookup.ref": "Booking code",
      "lookup.refPh": "e.g. K7Q2MX",
      "lookup.notFound": "No booking found with that code and email.",
      "admin.title": "Staff page",
      "login.title": "Sign in",
      "login.intro": "Sign in with your email and password.",
      "login.wrong": "Wrong email or password.",
      "login.linkExpired": "This link is invalid or has expired. Please get a new one.",
      "login.noPassword": "No password?",
      "login.toSignup": "No account? Sign up",
      "login.toSignin": "Already have an account? Sign in",
      "login.signupTitle": "Sign up",
      "login.signupIntro": "Create an account to see and manage your bookings. Passwords need at least 6 characters.",
      "login.create": "Create account",
      "login.exists": "An account with this email already exists. Sign in or get a sign-in link.",
      "login.confirmSent": "We've sent an email to {email}. Confirm your sign-up with the link in it.",
      "f.newPassword": "New password",
      "pw.intro": "Set a password to sign in without an email next time.",
      "pw.save": "Save password",
      "pw.saved": "Password saved.",
      "pw.short": "Password must be at least 6 characters.",
      "day.prev": "Previous day",
      "day.next": "Next day",
      "timeline.title": "Floor timeline",
      "timeline.closed": "Closed on this day.",
      "bookings.title": "Bookings",
      "bookings.empty": "No bookings for this day.",
      "th.time": "Time",
      "th.code": "Code",
      "th.table": "Table",
      "th.contact": "Contact",
      "th.status": "Status",
      "stats.bookings": (p) => (p.n === 1 ? "booking" : "bookings"),
      "stats.guests": (p) => (p.n === 1 ? "guest" : "guests"),
      "stats.waiting": () => "waiting",
      "stats.network": "Connection error. Check your internet.",
      "seats": (p) => p.n + (p.n === 1 ? " seat" : " seats"),
      "area.window": "Window",
      "area.bar": "Bar",
      "area.hall": "Main hall",
      "area.terrace": "Terrace",
      "area.private": "Private room",
    },
  };

  function load() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved && dict[saved]) return saved;
    } catch (e) {
      // Storage blocked: fall back to the default.
    }
    const def = TB.config && TB.config.defaultLanguage;
    return dict[def] ? def : "hy";
  }

  let lang = load();
  const listeners = [];

  function has(key) {
    return key in dict[lang] || key in dict.hy;
  }

  function t(key, params) {
    params = params || {};
    let v = key in dict[lang] ? dict[lang][key] : dict.hy[key];
    if (v === undefined) return key;
    if (typeof v === "function") return v(params);
    return v.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
  }

  function apply() {
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    document.documentElement.lang = lang;
    renderSwitch();
  }

  function renderSwitch() {
    const box = document.getElementById("lang-switch");
    if (!box) return;
    box.innerHTML = "";
    for (const code of Object.keys(LANGS)) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = LANGS[code];
      b.lang = code;
      b.setAttribute("aria-pressed", String(code === lang));
      b.addEventListener("click", () => setLang(code));
      box.appendChild(b);
    }
  }

  function setLang(code) {
    if (!dict[code] || code === lang) return;
    lang = code;
    try {
      localStorage.setItem(KEY, code);
    } catch (e) {
      // Not remembered, but the page still switches.
    }
    apply();
    listeners.forEach((fn) => fn());
  }

  // Pages register a callback to redraw their dynamic text after a switch.
  function onChange(fn) {
    listeners.push(fn);
  }

  return {
    t,
    has,
    apply,
    setLang,
    onChange,
    get lang() {
      return lang;
    },
  };
})();

// Scripts sit at the end of <body>, so the page is already parsed here.
TB.i18n.apply();
