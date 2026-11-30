-- Teacher Rosh Tools: the Rewards kids become the student list, plus notes, lesson plans and calendar events.
-- Additive only: every existing board, kid and prize row is kept.
-- Times the app edits are stored as epoch milliseconds (bigint) so they round-trip exactly.

-- workspace settings
alter table public.boards
  add column teacher_name text not null default '' check (char_length(teacher_name) <= 40);

-- students: the kids table grows a profile; on_board says who is on the Rewards board right now
alter table public.kids
  add column on_board boolean not null default true,
  add column level text not null default '' check (char_length(level) <= 40),
  add column birthday date,
  add column guardian text not null default '' check (char_length(guardian) <= 80),
  add column contact text not null default '' check (char_length(contact) <= 120),
  add column about text not null default '' check (char_length(about) <= 4000),
  add column goals jsonb not null default '[]'::jsonb check (jsonb_typeof(goals) = 'array' and pg_column_size(goals) < 65536),
  add column history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array' and pg_column_size(history) < 262144),
  add column wins jsonb not null default '[]'::jsonb check (jsonb_typeof(wins) = 'array' and pg_column_size(wins) < 16384),
  add column star_days jsonb not null default '{}'::jsonb check (jsonb_typeof(star_days) = 'object' and pg_column_size(star_days) < 16384),
  add column life_stars integer not null default 0 check (life_stars >= 0),
  add column life_won integer not null default 0 check (life_won >= 0);

-- stars and prizes earned so far count toward each student's lifetime totals
update public.kids set life_stars = stars, life_won = won;

-- notes (the quick sticky note saves here too)
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 50000),
  color text not null default 'yellow' check (char_length(color) <= 16),
  pinned boolean not null default false,
  source jsonb check (source is null or (jsonb_typeof(source) = 'object' and pg_column_size(source) < 2048)),
  created_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  edited_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_user_idx on public.notes (user_id, edited_ms desc);

-- lesson plans
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  status text not null default 'draft' check (status in ('draft', 'ready', 'taught')),
  date date,
  level text not null default '' check (char_length(level) <= 40),
  student_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(student_ids) = 'array' and pg_column_size(student_ids) < 16384),
  objectives text not null default '' check (char_length(objectives) <= 10000),
  vocab jsonb not null default '[]'::jsonb check (jsonb_typeof(vocab) = 'array' and pg_column_size(vocab) < 16384),
  materials text not null default '' check (char_length(materials) <= 10000),
  activities jsonb not null default '[]'::jsonb check (jsonb_typeof(activities) = 'array' and pg_column_size(activities) < 131072),
  homework text not null default '' check (char_length(homework) <= 10000),
  reflection text not null default '' check (char_length(reflection) <= 10000),
  created_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  edited_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lessons_user_idx on public.lessons (user_id, edited_ms desc);

-- calendar events (lessons, meetings, reminders...); weekly events repeat until repeat_until
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  kind text not null default 'lesson' check (kind in ('lesson', 'meeting', 'reminder', 'personal', 'other')),
  color text not null default 'blue' check (char_length(color) <= 16),
  starts_ms bigint not null,
  ends_ms bigint not null,
  all_day boolean not null default false,
  repeat text not null default 'none' check (repeat in ('none', 'weekly')),
  repeat_until date,
  student_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(student_ids) = 'array' and pg_column_size(student_ids) < 16384),
  lesson_id uuid,
  location text not null default '' check (char_length(location) <= 300),
  notes text not null default '' check (char_length(notes) <= 10000),
  done jsonb not null default '[]'::jsonb check (jsonb_typeof(done) = 'array' and pg_column_size(done) < 65536),
  edited_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_ms >= starts_ms)
);
create index events_user_idx on public.events (user_id, starts_ms);

create trigger notes_touch_updated_at before update on public.notes for each row execute function public.touch_updated_at();
create trigger lessons_touch_updated_at before update on public.lessons for each row execute function public.touch_updated_at();
create trigger events_touch_updated_at before update on public.events for each row execute function public.touch_updated_at();

-- access: signed-in teachers only, and only their own rows
revoke all on public.notes, public.lessons, public.events from anon;
grant select, insert, update, delete on public.notes, public.lessons, public.events to authenticated;

alter table public.notes enable row level security;
alter table public.lessons enable row level security;
alter table public.events enable row level security;

create policy "Teachers read own notes" on public.notes for select to authenticated using ((select auth.uid()) = user_id);
create policy "Teachers add own notes" on public.notes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Teachers update own notes" on public.notes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Teachers delete own notes" on public.notes for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Teachers read own lessons" on public.lessons for select to authenticated using ((select auth.uid()) = user_id);
create policy "Teachers add own lessons" on public.lessons for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Teachers update own lessons" on public.lessons for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Teachers delete own lessons" on public.lessons for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Teachers read own events" on public.events for select to authenticated using ((select auth.uid()) = user_id);
create policy "Teachers add own events" on public.events for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Teachers update own events" on public.events for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Teachers delete own events" on public.events for delete to authenticated using ((select auth.uid()) = user_id);
