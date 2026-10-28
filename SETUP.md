# Настройка общей базы броней

После этих шагов брони хранятся в интернете (Supabase), и их видят все устройства: компьютер, телефон персонала, телефоны гостей. Всё бесплатно.

## 1. Создайте базу в Supabase

1. Зайдите на https://supabase.com и нажмите **Start your project**. Войдите через GitHub.
2. Нажмите **New project**:
   - **Name**: `table-book`
   - **Database Password**: придумайте и сохраните (для сайта он не нужен).
   - **Region**: ближайший к Армении, например **Frankfurt (eu-central-1)**.
3. Нажмите **Create new project** и подождите 1–2 минуты.

## 2. Создайте таблицы

1. Слева откройте **SQL Editor** и нажмите **New query**.
2. Скопируйте всё содержимое файла [`supabase/schema.sql`](supabase/schema.sql) и вставьте его.
3. Нажмите **Run**. Внизу должно появиться **Success**.

## 3. Создайте вход для персонала

1. Слева откройте **Authentication → Users** и нажмите **Add user → Create new user**.
2. Введите email и пароль сотрудника, включите **Auto Confirm User** и нажмите **Create user**.
3. Снова откройте **SQL Editor → New query**, вставьте строку ниже (со своим email) и нажмите **Run**:
   ```sql
   insert into staff (email) values ('ваш-email@example.com');
   ```
   Для каждого сотрудника повторите шаги 1–3.
4. Рекомендуется: **Authentication → Sign In / Providers**, выключите **Allow new users to sign up**, чтобы посторонние не создавали аккаунты.

## 4. Подключите сайт к базе

1. Откройте **Project Settings → API Keys** (или **Settings → API**).
2. Скопируйте:
   - **Project URL**: вида `https://abcdxyz.supabase.co`;
   - ключ **anon public** (вкладка **Legacy API Keys**).
3. Вставьте их в [`js/config.js`](js/config.js):
   ```js
   supabaseUrl: "https://abcdxyz.supabase.co",
   supabaseAnonKey: "eyJhbGciOi...",
   ```

Ключ **anon public** можно публиковать: данные защищают правила из `schema.sql`.
**Никогда** не вставляйте и никому не отправляйте ключ **service_role** или **secret**: он открывает полный доступ к базе.

## 5. Опубликуйте сайт в интернете (Netlify)

Репозиторий остаётся приватным.

1. Зайдите на https://app.netlify.com и войдите через GitHub.
2. **Add new site → Import an existing project → GitHub**.
3. Разрешите Netlify доступ к репозиторию `table-book` и выберите его.
4. Поля сборки оставьте как есть: **Build command** пустое, **Publish directory** `.`. Нажмите **Deploy**.
5. Через минуту появится адрес вида `https://имя.netlify.app`. Его можно поменять в **Site configuration → Change site name**.

После каждого изменения в репозитории (git push) Netlify обновит сайт сам.

## Проверка

- Откройте сайт на компьютере и сделайте бронь.
- Откройте `адрес-сайта/admin.html` на телефоне и войдите по email и паролю из шага 3. Бронь должна быть видна.
- Страница персонала обновляется сама каждые 30 секунд.

## Если что-то не работает

- **«Կապի սխալ»** (ошибка связи): проверьте интернет и правильность URL и ключа в `js/config.js`.
- **Вход персонала не проходит**: проверьте, что email добавлен в таблицу `staff` (шаг 3.3) и пользователь подтверждён.
- Если вы поменяли `slotDurationMin` в `js/config.js`, поменяйте `slot_minutes` в `supabase/schema.sql` и снова выполните его в SQL Editor.
