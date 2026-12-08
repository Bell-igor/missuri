# Зал славы

Общий список работает через **Supabase**. Игра сохраняет результат автоматически после первой смены: имя запоминается в `localStorage`, дальше повторно спрашивать не нужно.

Если Supabase недоступен, результат остаётся в локальном топе, а список читается из `leaderboard.json` (резерв).

## Таблица

```sql
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 16),
  score integer not null check (score between 0 and 100000),
  created_at timestamptz not null default now(),
  hidden boolean not null default false
);

alter table public.scores enable row level security;

drop policy if exists "public read" on public.scores;
create policy "public read"
on public.scores for select
using (hidden = false);

drop policy if exists "public insert" on public.scores;
create policy "public insert"
on public.scores for insert
with check (
  char_length(name) between 1 and 16
  and score between 0 and 100000
);

create index if not exists scores_top
on public.scores (score desc, created_at asc)
where hidden = false;

grant select, insert on public.scores to anon;
```

`hidden` — для модерации: владелец проекта скрывает мат/читерский результат через Table Editor, не удаляя строку.

## Подключение

В `game.js`:

```js
const REMOTE = {
  url: 'https://vymkfjrivefyziidmlem.supabase.co',
  key: 'sb_publishable_...',
  table: 'scores',
  enabled: true,
};
```

Ключ **publishable** (`sb_publishable_...`) можно держать в браузере. **Secret/service_role** в клиент не попадает.

Запросы:

```text
GET  /rest/v1/scores?select=name,score,created_at&hidden=eq.false&order=score.desc,created_at.asc&limit=20
POST /rest/v1/scores   { "name": "...", "score": 1240 }
```

Заголовок только `apikey`. `Authorization: Bearer` для нового publishable-ключа не нужен.

## Резервный JSON

Если Supabase недоступен, игра показывает `leaderboard.json`:

```json
{
  "updated": "2026-12-08",
  "scores": [
    { "name": "малышарик", "score": 1240, "date": "2026-12-08" }
  ]
}
```

## GitHub Pages

**Settings → Pages → Deploy from a branch → main → / (root)**.

`https://bell-igor.github.io/missuri/`

## Ограничение

Клиентский счёт можно подделать: игрок способен отправить любое число в пределах 0–100000. Для фанатской игры это приемлемо. Для призов нужен серверный Edge Function/rate limit или ручная проверка.
