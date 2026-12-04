# CLAUDE.md

## Նախագիծը

- Սերվերը՝ `backend/server.js` (Node.js, `node:http`, SQLite `backend/db.js`-ով; բազան՝ `backend/data/tablebook.db`)։ Այն սպասարկում է API-ն և `frontend/dist/`-ի էջերը։
- Ռեստորանների կարգավորումները և ազատ ժամերի կանոնները՝ `backend/shared/config.mjs` և `availability.mjs`։ Էջերը դրանք ներմուծում են `@shared/...`-ով։
- Բոլոր React էջերը՝ `frontend/` (Vite; `index`, `login`, `contact`, `account`, `admin`, `find`, `restaurants`)։ `/api`-ն dev ռեժիմում proxy-ով գնում է `http://localhost:3000`։
- Նկարները՝ `backend/public/` (build-ի ժամանակ պատճենվում են `frontend/dist/`)։
- Փաստաթղթերը՝ `docs/` (`docs/SETUP.md`)։

## Կառուցվածք

- Սերվերի կոդը միայն `backend/`-ում է, էջերի կոդը՝ միայն `frontend/`-ում։
- npm հրամանները գործարկիր համապատասխան թղթապանակում (`backend/` կամ `frontend/`); արմատում `package.json` չկա։
- Նոր փաստաթղթերը դիր `docs/`-ում։
- Արմատում նոր ֆայլեր մի ստեղծիր առանց խնդրելու։
