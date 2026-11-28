# Подключение Supabase и публикация TaskFlow

## 1. Создайте проект

1. Создайте проект на [Supabase Dashboard](https://supabase.com/dashboard).
2. В **Project settings → API** скопируйте Project URL и Publishable key. Допускается legacy `anon` key, если publishable key ещё не используется в проекте.
3. Скопируйте `.env.example` в `.env` и заполните:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_publishable_or_anon_key
```

Не добавляйте Service Role Key в `.env`, Vercel или браузерный код. Он не нужен клиентскому приложению.

## 2. Примените схему и RLS

Откройте **SQL Editor** в Supabase, вставьте содержимое `supabase/migrations/20261128_taskflow.sql` и выполните его. Миграция создаёт:

- профиль, проекты, Kanban-колонки, задачи, списки желаний, желания, настройки, избранное и активность;
- обязательное поле `user_id` в каждой пользовательской таблице;
- политики RLS для `select`, `insert`, `update` и `delete` — только для строки, где `auth.uid() = user_id`;
- приватный bucket `avatars` с политиками, ограничивающими путь папкой UUID владельца;
- функцию атомарной синхронизации `replace_taskflow_workspace`, работающую в контексте текущего JWT и не обходящую RLS;
- триггер создания профиля после регистрации.

## 3. Настройте Auth

В **Authentication → URL Configuration** добавьте:

- Site URL: `http://localhost:5173` для разработки;
- Redirect URLs: `http://localhost:5173/**`;
- после публикации добавьте `https://your-domain.vercel.app/**` (и ваш собственный домен, если есть).

В **Authentication → Providers → Email** включите Email provider. В production оставьте включённым **Confirm email**: TaskFlow покажет пользователю сообщение о подтверждении и не будет имитировать вход.

## 4. Локальный запуск

```powershell
Copy-Item .env.example .env
# внесите свои значения в .env
npm install
npm run dev
```

После первого входа TaskFlow предложит перенести найденные данные LocalStorage. Копия не удаляется до успешной облачной записи. Хеш импорта хранится в `migration_imports`, поэтому один и тот же снимок не импортируется повторно.

## 5. Публикация на Vercel

1. Загрузите проект в GitHub/GitLab или импортируйте папку через Vercel.
2. Framework preset: **Vite**; build command: `npm run build`; output directory: `dist`.
3. В **Settings → Environment Variables** добавьте `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY` для Production, Preview и Development.
4. Выполните Deploy.
5. Добавьте конечный URL Vercel в Redirect URLs Supabase, затем redeploy.

## Проверка безопасности

Создайте два тестовых аккаунта. В первом добавьте проект, задачу и желание. Во втором эти записи не должны появиться, а прямой запрос к таблицам с JWT второго аккаунта вернёт только его строки — это обеспечивают политики RLS.
