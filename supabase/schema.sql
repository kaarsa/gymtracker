-- =============================================================================
-- Gym Tracker: complete database setup
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Safe to run more than once: it never drops tables or user data.
--
-- All weights are stored in kilograms. The app converts to lbs for display.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------

create table if not exists public.exercises (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users (id) on delete cascade, -- null = global default
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  muscle_group text not null check (muscle_group in ('Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core')),
  equipment    text not null check (equipment in ('Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell', 'Other')),
  is_custom    boolean not null default false,
  created_at   timestamptz not null default now(),
  check (is_custom = (user_id is not null))
);

create table if not exists public.workouts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name             text not null default 'Workout' check (char_length(btrim(name)) between 1 and 80),
  started_at       timestamptz not null default now(),
  ended_at         timestamptz,                      -- null = workout in progress
  duration_seconds integer check (duration_seconds >= 0),
  total_volume     numeric(12, 3) not null default 0 check (total_volume >= 0),
  notes            text check (char_length(notes) <= 2000),
  is_demo          boolean not null default false,   -- created by "Seed Demo History"
  created_at       timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);

create table if not exists public.workout_sets (
  id             uuid primary key default gen_random_uuid(),
  workout_id     uuid not null references public.workouts (id) on delete cascade,
  exercise_id    uuid not null references public.exercises (id) deferrable initially deferred, -- deferred so account deletion can cascade
  exercise_order integer not null default 0 check (exercise_order >= 0), -- position of the exercise in the workout
  set_number     integer not null check (set_number > 0),
  weight         numeric(8, 3) check (weight >= 0),  -- null = not filled in yet
  reps           integer check (reps between 0 and 1000),
  rpe            numeric(3, 1) check (rpe between 1 and 10),
  is_completed   boolean not null default false,
  created_at     timestamptz not null default now(),
  check (not is_completed or (weight is not null and reps > 0))
);

create table if not exists public.workout_templates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users (id) on delete cascade, -- null = built-in routine
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  description text check (char_length(description) <= 300),
  created_at  timestamptz not null default now()
);

create table if not exists public.template_exercises (
  id          uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.workout_templates (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  position    integer not null check (position >= 0),
  target_sets integer not null default 3 check (target_sets between 1 and 20),
  target_reps integer not null default 10 check (target_reps between 1 and 100),
  unique (template_id, exercise_id)
);

create table if not exists public.body_metrics (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recorded_at  timestamptz not null default now(),
  weight       numeric(6, 3) not null check (weight > 0),
  body_fat_pct numeric(4, 1) check (body_fat_pct between 1 and 75),
  is_demo      boolean not null default false
);

-- -----------------------------------------------------------------------------
-- 1b. Upgrade existing tables
--     "create table if not exists" skips a table that already exists, so an older
--     version of a table could lack columns the rest of this file uses. Add any
--     missing columns first. Nothing is dropped and existing rows are kept.
-- -----------------------------------------------------------------------------

alter table public.exercises          add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.exercises          add column if not exists name text;
alter table public.exercises          add column if not exists muscle_group text;
alter table public.exercises          add column if not exists equipment text;
alter table public.exercises          add column if not exists is_custom boolean not null default false;
alter table public.exercises          add column if not exists created_at timestamptz not null default now();

alter table public.workouts           add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.workouts           add column if not exists name text not null default 'Workout';
alter table public.workouts           add column if not exists started_at timestamptz not null default now();
alter table public.workouts           add column if not exists ended_at timestamptz;
alter table public.workouts           add column if not exists duration_seconds integer;
alter table public.workouts           add column if not exists total_volume numeric(12, 3) not null default 0;
alter table public.workouts           add column if not exists notes text;
alter table public.workouts           add column if not exists is_demo boolean not null default false;
alter table public.workouts           add column if not exists created_at timestamptz not null default now();

alter table public.workout_sets       add column if not exists workout_id uuid references public.workouts (id) on delete cascade;
alter table public.workout_sets       add column if not exists exercise_id uuid references public.exercises (id) deferrable initially deferred;
alter table public.workout_sets       add column if not exists exercise_order integer not null default 0;
alter table public.workout_sets       add column if not exists set_number integer;
alter table public.workout_sets       add column if not exists weight numeric(8, 3);
alter table public.workout_sets       add column if not exists reps integer;
alter table public.workout_sets       add column if not exists rpe numeric(3, 1);
alter table public.workout_sets       add column if not exists is_completed boolean not null default false;
alter table public.workout_sets       add column if not exists created_at timestamptz not null default now();

alter table public.workout_templates  add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.workout_templates  add column if not exists name text;
alter table public.workout_templates  add column if not exists description text;
alter table public.workout_templates  add column if not exists created_at timestamptz not null default now();

alter table public.template_exercises add column if not exists template_id uuid references public.workout_templates (id) on delete cascade;
alter table public.template_exercises add column if not exists exercise_id uuid references public.exercises (id) on delete cascade;
alter table public.template_exercises add column if not exists position integer;
alter table public.template_exercises add column if not exists target_sets integer not null default 3;
alter table public.template_exercises add column if not exists target_reps integer not null default 10;

alter table public.body_metrics       add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.body_metrics       add column if not exists recorded_at timestamptz not null default now();
alter table public.body_metrics       add column if not exists weight numeric(6, 3);
alter table public.body_metrics       add column if not exists body_fat_pct numeric(4, 1);
alter table public.body_metrics       add column if not exists is_demo boolean not null default false;

-- -----------------------------------------------------------------------------
-- 2. Indexes
-- -----------------------------------------------------------------------------

create unique index if not exists exercises_global_name_key on public.exercises (lower(name)) where user_id is null;
create unique index if not exists exercises_user_name_key   on public.exercises (user_id, lower(name)) where user_id is not null;
create unique index if not exists templates_global_name_key on public.workout_templates (lower(name)) where user_id is null;
create index if not exists templates_user_idx               on public.workout_templates (user_id);
create index if not exists workouts_user_started_idx        on public.workouts (user_id, started_at desc);
-- A user can have at most one workout in progress, across all devices.
create unique index if not exists workouts_one_active_key   on public.workouts (user_id) where ended_at is null;
create index if not exists workout_sets_workout_idx         on public.workout_sets (workout_id);
create index if not exists workout_sets_exercise_idx        on public.workout_sets (exercise_id);
create index if not exists template_exercises_exercise_idx  on public.template_exercises (exercise_id);
create index if not exists body_metrics_user_recorded_idx   on public.body_metrics (user_id, recorded_at desc);

-- -----------------------------------------------------------------------------
-- 3. Row Level Security
--    workout_sets and template_exercises have no user_id column: they inherit
--    ownership from their parent row, so the two can never disagree.
-- -----------------------------------------------------------------------------

alter table public.exercises          enable row level security;
alter table public.workouts           enable row level security;
alter table public.workout_sets       enable row level security;
alter table public.workout_templates  enable row level security;
alter table public.template_exercises enable row level security;
alter table public.body_metrics       enable row level security;

-- exercises: read global + own, write own only
drop policy if exists "exercises_select" on public.exercises;
create policy "exercises_select" on public.exercises for select to authenticated
  using (user_id is null or (select auth.uid()) = user_id);
drop policy if exists "exercises_insert" on public.exercises;
create policy "exercises_insert" on public.exercises for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "exercises_update" on public.exercises;
create policy "exercises_update" on public.exercises for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "exercises_delete" on public.exercises;
create policy "exercises_delete" on public.exercises for delete to authenticated
  using ((select auth.uid()) = user_id);

-- workouts
drop policy if exists "workouts_select" on public.workouts;
create policy "workouts_select" on public.workouts for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "workouts_insert" on public.workouts;
create policy "workouts_insert" on public.workouts for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "workouts_update" on public.workouts;
create policy "workouts_update" on public.workouts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "workouts_delete" on public.workouts;
create policy "workouts_delete" on public.workouts for delete to authenticated
  using ((select auth.uid()) = user_id);

-- workout_sets: owned through workouts; may only reference exercises you can see
drop policy if exists "workout_sets_select" on public.workout_sets;
create policy "workout_sets_select" on public.workout_sets for select to authenticated
  using (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid())));
drop policy if exists "workout_sets_insert" on public.workout_sets;
create policy "workout_sets_insert" on public.workout_sets for insert to authenticated
  with check (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
    and exists (select 1 from public.exercises e where e.id = exercise_id and (e.user_id is null or e.user_id = (select auth.uid())))
  );
drop policy if exists "workout_sets_update" on public.workout_sets;
create policy "workout_sets_update" on public.workout_sets for update to authenticated
  using (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid())))
  with check (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid()))
    and exists (select 1 from public.exercises e where e.id = exercise_id and (e.user_id is null or e.user_id = (select auth.uid())))
  );
drop policy if exists "workout_sets_delete" on public.workout_sets;
create policy "workout_sets_delete" on public.workout_sets for delete to authenticated
  using (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid())));

-- workout_templates: read built-in + own, write own only
drop policy if exists "templates_select" on public.workout_templates;
create policy "templates_select" on public.workout_templates for select to authenticated
  using (user_id is null or (select auth.uid()) = user_id);
drop policy if exists "templates_insert" on public.workout_templates;
create policy "templates_insert" on public.workout_templates for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "templates_update" on public.workout_templates;
create policy "templates_update" on public.workout_templates for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "templates_delete" on public.workout_templates;
create policy "templates_delete" on public.workout_templates for delete to authenticated
  using ((select auth.uid()) = user_id);

-- template_exercises: owned through workout_templates
drop policy if exists "template_exercises_select" on public.template_exercises;
create policy "template_exercises_select" on public.template_exercises for select to authenticated
  using (exists (select 1 from public.workout_templates t where t.id = template_id and (t.user_id is null or t.user_id = (select auth.uid()))));
drop policy if exists "template_exercises_insert" on public.template_exercises;
create policy "template_exercises_insert" on public.template_exercises for insert to authenticated
  with check (
    exists (select 1 from public.workout_templates t where t.id = template_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.exercises e where e.id = exercise_id and (e.user_id is null or e.user_id = (select auth.uid())))
  );
drop policy if exists "template_exercises_update" on public.template_exercises;
create policy "template_exercises_update" on public.template_exercises for update to authenticated
  using (exists (select 1 from public.workout_templates t where t.id = template_id and t.user_id = (select auth.uid())))
  with check (
    exists (select 1 from public.workout_templates t where t.id = template_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.exercises e where e.id = exercise_id and (e.user_id is null or e.user_id = (select auth.uid())))
  );
drop policy if exists "template_exercises_delete" on public.template_exercises;
create policy "template_exercises_delete" on public.template_exercises for delete to authenticated
  using (exists (select 1 from public.workout_templates t where t.id = template_id and t.user_id = (select auth.uid())));

-- body_metrics
drop policy if exists "body_metrics_select" on public.body_metrics;
create policy "body_metrics_select" on public.body_metrics for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "body_metrics_insert" on public.body_metrics;
create policy "body_metrics_insert" on public.body_metrics for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "body_metrics_update" on public.body_metrics;
create policy "body_metrics_update" on public.body_metrics for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "body_metrics_delete" on public.body_metrics;
create policy "body_metrics_delete" on public.body_metrics for delete to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 4. Views and functions
--    All run with the caller's permissions, so RLS still applies.
-- -----------------------------------------------------------------------------

-- One row per exercise per finished workout. Feeds the dashboard charts.
create or replace view public.exercise_sessions with (security_invoker = true) as
select
  w.id                                      as workout_id,
  w.started_at,
  e.id                                      as exercise_id,
  e.name                                    as exercise_name,
  e.muscle_group,
  count(*)::integer                         as set_count,
  max(s.weight)                             as max_weight,
  max(s.weight * (1 + s.reps / 30.0))       as best_e1rm,
  sum(s.weight * s.reps)                    as volume
from public.workout_sets s
join public.workouts w  on w.id = s.workout_id
join public.exercises e on e.id = s.exercise_id
where s.is_completed and w.ended_at is not null
group by w.id, w.started_at, e.id, e.name, e.muscle_group;

-- The sets from the caller's most recent finished session of each exercise.
create or replace function public.last_session_sets(p_exercise_ids uuid[])
returns table (exercise_id uuid, set_number integer, weight numeric, reps integer, rpe numeric, performed_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  with latest as (
    select distinct on (s.exercise_id) s.exercise_id, s.workout_id, w.started_at
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.exercise_id = any (p_exercise_ids) and s.is_completed and w.ended_at is not null
    order by s.exercise_id, w.started_at desc
  )
  select s.exercise_id, s.set_number, s.weight, s.reps, s.rpe, l.started_at
  from latest l
  join public.workout_sets s on s.workout_id = l.workout_id and s.exercise_id = l.exercise_id
  where s.is_completed
  order by s.exercise_id, s.set_number;
$$;

-- All-time heaviest set, highest-volume set and best estimated 1RM per exercise.
create or replace function public.personal_records()
returns table (
  exercise_id uuid, exercise_name text, muscle_group text, equipment text,
  max_weight numeric, max_weight_reps integer, max_weight_at timestamptz,
  best_volume numeric, best_volume_weight numeric, best_volume_reps integer, best_volume_at timestamptz,
  best_e1rm numeric, best_e1rm_weight numeric, best_e1rm_reps integer, best_e1rm_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  with done as (
    select s.exercise_id, s.weight, s.reps, w.started_at,
           s.weight * s.reps as volume, s.weight * (1 + s.reps / 30.0) as e1rm
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.is_completed and w.ended_at is not null
  ),
  heaviest as (select distinct on (d.exercise_id) d.* from done d order by d.exercise_id, d.weight desc, d.reps desc, d.started_at),
  volume   as (select distinct on (d.exercise_id) d.* from done d order by d.exercise_id, d.volume desc, d.started_at),
  strength as (select distinct on (d.exercise_id) d.* from done d order by d.exercise_id, d.e1rm desc, d.started_at)
  select e.id, e.name, e.muscle_group, e.equipment,
         h.weight, h.reps, h.started_at,
         v.volume, v.weight, v.reps, v.started_at,
         r.e1rm, r.weight, r.reps, r.started_at
  from heaviest h
  join volume v   on v.exercise_id = h.exercise_id
  join strength r on r.exercise_id = h.exercise_id
  join public.exercises e on e.id = h.exercise_id
  order by r.e1rm desc;
$$;

-- All-time tonnage of the caller's finished workouts, in kg.
create or replace function public.lifetime_volume()
returns numeric
language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(w.total_volume), 0) from public.workouts w where w.ended_at is not null;
$$;

-- Finishes a workout atomically: drops unticked sets, computes volume and duration.
-- Calling it again on a finished workout only recomputes the volume.
create or replace function public.finish_workout(p_workout_id uuid, p_duration_seconds integer default null)
returns public.workouts
language plpgsql security invoker set search_path = ''
as $$
declare
  result public.workouts;
begin
  delete from public.workout_sets where workout_id = p_workout_id and not is_completed;

  if not exists (select 1 from public.workout_sets where workout_id = p_workout_id) then
    raise exception 'Complete at least one set before finishing.';
  end if;

  update public.workouts w
  set ended_at = coalesce(
        w.ended_at,
        w.started_at + make_interval(secs => p_duration_seconds),
        greatest(now(), w.started_at)
      ),
      duration_seconds = coalesce(
        w.duration_seconds,
        p_duration_seconds,
        extract(epoch from greatest(now(), w.started_at) - w.started_at)::integer
      ),
      total_volume = (select coalesce(sum(s.weight * s.reps), 0) from public.workout_sets s where s.workout_id = p_workout_id)
  where w.id = p_workout_id
  returning w.* into result;

  if result.id is null then
    raise exception 'Workout not found.';
  end if;
  return result;
end;
$$;

-- Creates or replaces one of the caller's routines in a single transaction.
-- p_exercises: [{"exercise_id": "...", "target_sets": 3, "target_reps": 10}, ...] in order.
create or replace function public.save_template(p_template_id uuid, p_name text, p_description text, p_exercises jsonb)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := p_template_id;
begin
  if jsonb_array_length(p_exercises) = 0 then
    raise exception 'Add at least one exercise.';
  end if;

  if v_id is null then
    insert into public.workout_templates (user_id, name, description)
    values (auth.uid(), p_name, p_description)
    returning id into v_id;
  else
    update public.workout_templates set name = p_name, description = p_description
    where id = v_id and user_id = auth.uid();
    if not found then
      raise exception 'Routine not found.';
    end if;
    delete from public.template_exercises where template_id = v_id;
  end if;

  insert into public.template_exercises (template_id, exercise_id, position, target_sets, target_reps)
  select v_id, (item ->> 'exercise_id')::uuid, (ord - 1)::integer,
         (item ->> 'target_sets')::integer, (item ->> 'target_reps')::integer
  from jsonb_array_elements(p_exercises) with ordinality as t (item, ord);

  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. API privileges: signed-in users only (RLS then limits them to their rows)
-- -----------------------------------------------------------------------------

grant usage on schema public to authenticated;
revoke all on public.exercises, public.workouts, public.workout_sets, public.workout_templates,
  public.template_exercises, public.body_metrics, public.exercise_sessions from anon;
grant select, insert, update, delete on public.exercises, public.workouts, public.workout_sets,
  public.workout_templates, public.template_exercises, public.body_metrics to authenticated;
grant select on public.exercise_sessions to authenticated;

revoke execute on function public.last_session_sets(uuid[]) from public, anon;
revoke execute on function public.personal_records() from public, anon;
revoke execute on function public.lifetime_volume() from public, anon;
revoke execute on function public.finish_workout(uuid, integer) from public, anon;
revoke execute on function public.save_template(uuid, text, text, jsonb) from public, anon;
grant execute on function public.last_session_sets(uuid[]) to authenticated;
grant execute on function public.personal_records() to authenticated;
grant execute on function public.lifetime_volume() to authenticated;
grant execute on function public.finish_workout(uuid, integer) to authenticated;
grant execute on function public.save_template(uuid, text, text, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Seed: default exercises
-- -----------------------------------------------------------------------------

insert into public.exercises (name, muscle_group, equipment) values
  -- Chest
  ('Barbell Bench Press',         'Chest', 'Barbell'),
  ('Incline Barbell Bench Press', 'Chest', 'Barbell'),
  ('Dumbbell Bench Press',        'Chest', 'Dumbbell'),
  ('Incline Dumbbell Press',      'Chest', 'Dumbbell'),
  ('Dumbbell Fly',                'Chest', 'Dumbbell'),
  ('Cable Crossover',             'Chest', 'Cable'),
  ('Machine Chest Press',         'Chest', 'Machine'),
  ('Pec Deck',                    'Chest', 'Machine'),
  ('Push-Up',                     'Chest', 'Bodyweight'),
  ('Chest Dip',                   'Chest', 'Bodyweight'),
  -- Back
  ('Deadlift',                    'Back', 'Barbell'),
  ('Barbell Row',                 'Back', 'Barbell'),
  ('T-Bar Row',                   'Back', 'Barbell'),
  ('One-Arm Dumbbell Row',        'Back', 'Dumbbell'),
  ('Lat Pulldown',                'Back', 'Cable'),
  ('Seated Cable Row',            'Back', 'Cable'),
  ('Straight-Arm Pulldown',       'Back', 'Cable'),
  ('Chest-Supported Row',         'Back', 'Machine'),
  ('Pull-Up',                     'Back', 'Bodyweight'),
  ('Chin-Up',                     'Back', 'Bodyweight'),
  ('Back Extension',              'Back', 'Bodyweight'),
  -- Legs
  ('Barbell Back Squat',          'Legs', 'Barbell'),
  ('Front Squat',                 'Legs', 'Barbell'),
  ('Romanian Deadlift',           'Legs', 'Barbell'),
  ('Hip Thrust',                  'Legs', 'Barbell'),
  ('Bulgarian Split Squat',       'Legs', 'Dumbbell'),
  ('Walking Lunge',               'Legs', 'Dumbbell'),
  ('Goblet Squat',                'Legs', 'Kettlebell'),
  ('Kettlebell Swing',            'Legs', 'Kettlebell'),
  ('Leg Press',                   'Legs', 'Machine'),
  ('Hack Squat',                  'Legs', 'Machine'),
  ('Leg Extension',               'Legs', 'Machine'),
  ('Lying Leg Curl',              'Legs', 'Machine'),
  ('Seated Leg Curl',             'Legs', 'Machine'),
  ('Standing Calf Raise',         'Legs', 'Machine'),
  ('Seated Calf Raise',           'Legs', 'Machine'),
  -- Shoulders
  ('Overhead Press',              'Shoulders', 'Barbell'),
  ('Upright Row',                 'Shoulders', 'Barbell'),
  ('Dumbbell Shoulder Press',     'Shoulders', 'Dumbbell'),
  ('Arnold Press',                'Shoulders', 'Dumbbell'),
  ('Lateral Raise',               'Shoulders', 'Dumbbell'),
  ('Rear Delt Fly',               'Shoulders', 'Dumbbell'),
  ('Cable Lateral Raise',         'Shoulders', 'Cable'),
  ('Face Pull',                   'Shoulders', 'Cable'),
  ('Machine Shoulder Press',      'Shoulders', 'Machine'),
  -- Arms
  ('Barbell Curl',                'Arms', 'Barbell'),
  ('Skull Crusher',               'Arms', 'Barbell'),
  ('Close-Grip Bench Press',      'Arms', 'Barbell'),
  ('Dumbbell Curl',               'Arms', 'Dumbbell'),
  ('Hammer Curl',                 'Arms', 'Dumbbell'),
  ('Incline Dumbbell Curl',       'Arms', 'Dumbbell'),
  ('Overhead Triceps Extension',  'Arms', 'Dumbbell'),
  ('Cable Curl',                  'Arms', 'Cable'),
  ('Triceps Pushdown',            'Arms', 'Cable'),
  ('Preacher Curl',               'Arms', 'Machine'),
  -- Core
  ('Cable Crunch',                'Core', 'Cable'),
  ('Pallof Press',                'Core', 'Cable'),
  ('Hanging Leg Raise',           'Core', 'Bodyweight'),
  ('Decline Sit-Up',              'Core', 'Bodyweight'),
  ('Russian Twist',               'Core', 'Bodyweight'),
  ('Ab Wheel Rollout',            'Core', 'Other')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 7. Seed: built-in routines
-- -----------------------------------------------------------------------------

insert into public.workout_templates (name, description) values
  ('Push',      'Chest, shoulders and triceps'),
  ('Pull',      'Back, rear delts and biceps'),
  ('Legs',      'Quads, hamstrings, calves and core'),
  ('Full Body', 'One compound lift per movement pattern')
on conflict do nothing;

insert into public.template_exercises (template_id, exercise_id, position, target_sets, target_reps)
select t.id, e.id, v.position, v.target_sets, v.target_reps
from (values
  ('Push', 'Barbell Bench Press',      0, 4, 6),
  ('Push', 'Overhead Press',           1, 3, 8),
  ('Push', 'Incline Dumbbell Press',   2, 3, 10),
  ('Push', 'Lateral Raise',            3, 3, 15),
  ('Push', 'Triceps Pushdown',         4, 3, 12),
  ('Pull', 'Deadlift',                 0, 3, 5),
  ('Pull', 'Lat Pulldown',             1, 3, 10),
  ('Pull', 'Barbell Row',              2, 3, 8),
  ('Pull', 'Face Pull',                3, 3, 15),
  ('Pull', 'Barbell Curl',             4, 3, 10),
  ('Legs', 'Barbell Back Squat',       0, 4, 6),
  ('Legs', 'Romanian Deadlift',        1, 3, 8),
  ('Legs', 'Leg Press',                2, 3, 12),
  ('Legs', 'Lying Leg Curl',           3, 3, 12),
  ('Legs', 'Standing Calf Raise',      4, 4, 15),
  ('Legs', 'Hanging Leg Raise',        5, 3, 12),
  ('Full Body', 'Barbell Back Squat',  0, 3, 8),
  ('Full Body', 'Barbell Bench Press', 1, 3, 8),
  ('Full Body', 'Barbell Row',         2, 3, 8),
  ('Full Body', 'Overhead Press',      3, 2, 10),
  ('Full Body', 'Cable Crunch',        4, 3, 15)
) as v (template_name, exercise_name, position, target_sets, target_reps)
join public.workout_templates t on t.name = v.template_name and t.user_id is null
join public.exercises e         on e.name = v.exercise_name and e.user_id is null
on conflict do nothing;

commit;
