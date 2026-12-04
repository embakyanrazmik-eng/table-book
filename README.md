# Table & Book

## 1. Ինչ է TableBook-ը

Ռեստորանում սեղան ամրագրելու վեբ հավելված։ Այն բաղկացած է React էջերից, որոնք կառուցվում են Vite-ով, և Node.js-ով գրված փոքր սերվերից, որը բոլոր տվյալները պահում է մեկ SQLite ֆայլում։ Սերվերն ունի մեկ կախվածություն՝ `nodemailer`-ը, որն ուղարկում է նամակները։

Էջերը հայերեն և ռուսերեն են, իսկ լեզուն փոխվում է վերնագրի անջատիչով (թարգմանությունները՝ [`frontend/src/lib/i18n.js`](frontend/src/lib/i18n.js))։ Լուսնի և արևի կոճակը փոխում է լուսավոր և մուգ թեմաները։ Սկզբում թեման հետևում է սարքի կարգավորմանը, իսկ այցելուի ընտրությունը հիշվում է։

- **Հյուրեր** (`index.html`)՝
  - ընտրում են ռեստորանը և մասնաճյուղը, օրը, հյուրերի քանակը և ազատ ժամը;
  - ամրագրում են և ստանում են 6 նիշանոց կոդ, հաստատման նամակ և հիշեցում նախորդ օրը;
  - հարմար սեղան չլինելու դեպքում գրանցվում են սպասման ցուցակում։
- **Մուտք** (`login.html`)՝ մեկ ձև աշխատակիցների և հյուրերի համար։ Հյուրը կարող է մուտք գործել նաև նամակով ստացված հղումով կամ գրանցվել գաղտնաբառով։
- **Կապ** (`contact.html`)՝ հեռախոս և էլ. փոստ, ամրագրման որոնում կոդով և էլ. փոստով, և հաղորդագրության ձև։
- **Իմ ամրագրումները** (`account.html`)՝ մուտք գործած հյուրը տեսնում և չեղարկում է իր ամրագրումները և փոխում է գաղտնաբառը։
- **Ադմին** (`admin.html`, միայն աշխատակիցների համար)՝
  - օրվա ամրագրումները, սրահի ժամացույցը և սպասման ցուցակը;
  - հյուրին նստած կամ ամրագրումը չեղարկված նշելը;
  - սեղանների կամ ժամերի փակումը։
- **Ազատ ժամերի կանոններ**՝
  - ամրագրումը սեղանը զբաղեցնում է `slotDurationMin` րոպե (լռելյայն՝ 2 ժամ);
  - սերվերը ինքն է ընտրում ամենափոքր ազատ սեղանը, որում տեղավորվում են հյուրերը;
  - ժամերը վերցվում են ամեն օրվա աշխատանքային ժամերից։

## 2. Կառուցվածք

```
backend/            Սերվերը՝ server.js (API /api-ով և frontend/dist/-ի էջերը), db.js, auth.js, mail.js, staff.js, backup.js
backend/shared/     config.mjs (ռեստորաններ, ժամեր, սեղաններ) և availability.mjs (ազատ ժամեր); կարդում են և՛ սերվերը, և՛ էջերը
backend/public/     Նկարներ (img/) և hello.html; build-ի ժամանակ պատճենվում են frontend/dist/
backend/data/       SQLite բազա (tablebook.db) և jwt-secret; git-ում չէ
frontend/           Բոլոր React էջերը (Vite)՝ index, login, contact, account, admin, find, restaurants
frontend/src/       pages/, components/, lib/, shared/menus.mjs, styles.css; backend/shared-ը միանում է @shared/-ով
frontend/dist/      Կառուցված էջերը (npm run build frontend/-ում); սերվերը սպասարկում է դրանք; git-ում չէ
docs/               Փաստաթղթեր (SETUP.md)
```

## 3. Պահանջներ

- Node.js **24** կամ ավելի նոր։ Սերվերն օգտագործում է ներկառուցված `node:sqlite`-ը, և `backend/package.json`-ում նշված է `"node": ">=24"`։
- Git

## 4. Գործարկում

Ամեն հրամանից առաջ նշված է, թե որ թղթապանակում է այն գործարկվում։ Օրինակները PowerShell-ի համար են։ Արմատում (`table-book/`) npm հրամաններ չկան։

**Առաջին terminal՝ էջերի build-ը և սերվերը (port 3000)**

1. `frontend/`-ում տեղադրեք փաթեթները և կառուցեք էջերը `frontend/dist/`-ի մեջ։ Առանց այս քայլի 3000-ում էջեր չեն լինի, միայն API-ն կաշխատի։
   ```powershell
   cd frontend
   npm install
   npm run build
   cd ..
   ```
2. `backend/`-ում տեղադրեք սերվերի փաթեթները և ստեղծեք `.env` ֆայլը։
   ```powershell
   cd backend
   npm install
   Copy-Item .env.example .env
   ```
3. `backend/.env`-ում `JWT_SECRET`-ը կարող եք լրացնել երկար պատահական տողով։ Եթե այն դատարկ թողնեք, սերվերը առաջին գործարկման ժամանակ ինքը կստեղծի `backend/data/jwt-secret`-ը։ `DB_FILE=data/tablebook.db` տողը թողեք այնպես, ինչպես կա. ճանապարհը հաշվվում է `backend/`-ից։
4. `backend/`-ում գործարկեք սերվերը.
   ```powershell
   npm start
   ```
   Սերվերը կաշխատի http://localhost:3000 հասցեում։ Առանց SMTP կարգավորումների նամակները կտպվեն terminal-ում։ Էջերը փոխելուց հետո նորից գործարկեք `npm run build`-ը `frontend/`-ում։

**Երկրորդ terminal՝ էջերի մշակում (port 5173)**

5. `frontend/`-ում գործարկեք dev սերվերը.
   ```powershell
   cd frontend
   npm run dev
   ```
   Բացեք http://localhost:5173 հասցեն (ռեստորանների աղյուսակը՝ http://localhost:5173/restaurants.html)։ Էջերը թարմանում են պահպանելուն պես։ `/api`-ով սկսվող հարցումները proxy-ով գնում են http://localhost:3000, ուստի առաջին terminal-ը պետք է աշխատի։

## 5. Ադմին

Աշխատակիցների հաշիվները կառավարվում են `backend/` թղթապանակից.

```powershell
npm run staff -- add you@example.com yourpassword
```
```powershell
npm run staff -- remove you@example.com
```
```powershell
npm run staff -- list
```

`add`-ը ստեղծում է աշխատակից կամ փոխում է նրա գաղտնաբառը։ Դրանից հետո մուտք գործեք `login.html`-ով, և կբացվի `admin.html`-ը։ Բազայի պահուստային պատճենը ստեղծում է `npm run backup` հրամանը, որը նույնպես գործարկվում է `backend/`-ից և պատճենը դնում է `backend/backups/`-ում։

## 6. API

Աղյուսակը կազմված է [`backend/server.js`](backend/server.js)-ից։ Հաջող պատասխանը միշտ **200** է՝ JSON-ով, իսկ սխալը տալիս է `{ "error": "<կոդ>" }`։ Սերվերը չունի DELETE և PATCH route-եր. ջնջումը և փոփոխությունը արվում են POST-ով։

Ընդհանուր սխալներ բոլոր route-երի համար՝
- **404**՝ անհայտ route;
- **415**՝ POST հարցում առանց `Content-Type: application/json`-ի;
- **413**՝ մարմինը 16 KB-ից մեծ է;
- **500**՝ սերվերի սխալ։

«Մուտք գործած» նշանակում է, որ հարցումն ունի `Authorization: Bearer <token>` վերնագիր։ Առանց դրա սերվերը պատասխանում է **401**, իսկ եթե օգտատերը աշխատակից չէ՝ **403**։ **429** նշանակում է, որ IP-ից եկել են չափազանց շատ հարցումներ։

| Մեթոդ | Route | Ով կարող է կանչել | Կոդեր |
|---|---|---|---|
| GET | `/api/me` | բոլորը | 200 |
| GET | `/api/restaurants` | բոլորը | 200 |
| GET | `/api/taken?restaurant=&date=` | բոլորը | 200, 400 |
| GET | `/api/summary?date=` | բոլորը (սահմանափակում՝ 120 հարցում 10 րոպեում) | 200, 400, 429 |
| POST | `/api/bookings` | բոլորը (30 հարցում ժամում) | 200, 400, 409, 429 |
| POST | `/api/bookings/find` | բոլորը (կոդ + էլ. փոստ) | 200, 400, 429 |
| POST | `/api/bookings/cancel` | բոլորը (կոդ + էլ. փոստ) | 200, 400, 429 |
| POST | `/api/waitlist` | բոլորը | 200, 400, 409, 429 |
| POST | `/api/contact` | բոլորը (5 հարցում 10 րոպեում) | 200, 400, 429 |
| POST | `/api/auth/signin` | բոլորը | 200, 400, 401, 429 |
| POST | `/api/auth/signup` | բոլորը | 200, 400, 429 |
| POST | `/api/auth/link` | բոլորը | 200, 400, 429 |
| POST | `/api/auth/verify` | բոլորը (նամակի հղումով) | 200, 400, 429 |
| POST | `/api/auth/signout` | բոլորը | 200 |
| GET | `/api/my-bookings` | մուտք գործած | 200, 401 |
| POST | `/api/auth/password` | մուտք գործած | 200, 400, 401 |
| GET | `/api/staff/bookings?restaurant=&date=` | աշխատակից | 200, 400, 401, 403 |
| POST | `/api/staff/bookings/:ref/status` | աշխատակից | 200, 400, 401, 403 |
| GET | `/api/staff/blocks?restaurant=&date=` | աշխատակից | 200, 400, 401, 403 |
| POST | `/api/staff/blocks` | աշխատակից | 200, 400, 401, 403 |
| POST | `/api/staff/blocks/:id/delete` | աշխատակից | 200, 400, 401, 403 |
| GET | `/api/staff/waitlist?restaurant=&date=` | աշխատակից | 200, 400, 401, 403 |
| POST | `/api/staff/waitlist/:id/status` | աշխատակից | 200, 400, 401, 403 |
| GET | `/api/staff/customers` | աշխատակից | 200, 401, 403 |
| POST | `/api/staff/customers` | աշխատակից | 200, 400, 401, 403, 409 |
| POST | `/api/staff/customers/:id` | աշխատակից | 200, 400, 401, 403, 404, 409 |
| POST | `/api/staff/customers/:id/contacted` | աշխատակից | 200, 400, 401, 403, 404 |
| POST | `/api/staff/customers/:id/delete` | աշխատակից | 200, 400, 401, 403, 404 |

Բազայի աղյուսակներն են՝ `bookings`, `waitlist`, `users`, `sessions`, `email_tokens`, `messages`, `blocks` և `customers`։

## Փաստաթղթեր

- [docs/SETUP.md](docs/SETUP.md)՝ տեղադրում և հոստինգ քայլ առ քայլ (ռուսերեն)
- [frontend/README.md](frontend/README.md)՝ նոր React էջի մասին
- [CLAUDE.md](CLAUDE.md)՝ կանոններ Claude Code-ի համար
