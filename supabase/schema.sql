-- ============================================================================
-- AtletaPRO — Schema Supabase (Postgres + Row Level Security)
-- Cola e executa este ficheiro completo no SQL Editor do teu projeto Supabase.
-- ============================================================================

-- Função utilitária para atualizar automaticamente o campo updated_at
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. Configuração do Atleta (perfil, metas por tipo de dia, alimentos, planos e notas)
-- ============================================================================
create table if not exists public.athlete_configs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  preferences jsonb not null default '{}'::jsonb,
  day_types jsonb not null default '[]'::jsonb,
  foods jsonb not null default '[]'::jsonb,
  workout_models jsonb not null default '[]'::jsonb,
  exercise_notes jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_updated_at_athlete_configs on public.athlete_configs;
create trigger set_updated_at_athlete_configs
before update on public.athlete_configs
for each row execute function public.handle_updated_at();

alter table public.athlete_configs enable row level security;

drop policy if exists "athlete_configs_select_own" on public.athlete_configs;
create policy "athlete_configs_select_own"
  on public.athlete_configs for select
  using (auth.uid() = user_id);

drop policy if exists "athlete_configs_insert_own" on public.athlete_configs;
create policy "athlete_configs_insert_own"
  on public.athlete_configs for insert
  with check (auth.uid() = user_id);

drop policy if exists "athlete_configs_update_own" on public.athlete_configs;
create policy "athlete_configs_update_own"
  on public.athlete_configs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "athlete_configs_delete_own" on public.athlete_configs;
create policy "athlete_configs_delete_own"
  on public.athlete_configs for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 2. Registos Diários (nutrição, água, checklist, sono, prontidão, peso)
-- ============================================================================
create table if not exists public.daily_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  day_type_id text not null default 'normal',
  fasting_weight_kg numeric(5, 2),
  sleep_hours numeric(4, 2),
  sleep_quality smallint,
  valerian_tea_done boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, log_date)
);

create index if not exists idx_daily_logs_user_date
  on public.daily_logs (user_id, log_date desc);

drop trigger if exists set_updated_at_daily_logs on public.daily_logs;
create trigger set_updated_at_daily_logs
before update on public.daily_logs
for each row execute function public.handle_updated_at();

alter table public.daily_logs enable row level security;

drop policy if exists "daily_logs_select_own" on public.daily_logs;
create policy "daily_logs_select_own"
  on public.daily_logs for select
  using (auth.uid() = user_id);

drop policy if exists "daily_logs_insert_own" on public.daily_logs;
create policy "daily_logs_insert_own"
  on public.daily_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "daily_logs_update_own" on public.daily_logs;
create policy "daily_logs_update_own"
  on public.daily_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "daily_logs_delete_own" on public.daily_logs;
create policy "daily_logs_delete_own"
  on public.daily_logs for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 3. Sessões de Treino de Ginásio
-- ============================================================================
create table if not exists public.workout_sessions (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  session_date date not null,
  workout_name text not null,
  duration_seconds integer not null default 0,
  total_working_sets integer not null default 0,
  total_volume_kg numeric(10, 2) not null default 0,
  started_at timestamptz,
  finished_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, id)
);

create index if not exists idx_workout_sessions_user_date
  on public.workout_sessions (user_id, session_date desc);

drop trigger if exists set_updated_at_workout_sessions on public.workout_sessions;
create trigger set_updated_at_workout_sessions
before update on public.workout_sessions
for each row execute function public.handle_updated_at();

alter table public.workout_sessions enable row level security;

drop policy if exists "workout_sessions_select_own" on public.workout_sessions;
create policy "workout_sessions_select_own"
  on public.workout_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "workout_sessions_insert_own" on public.workout_sessions;
create policy "workout_sessions_insert_own"
  on public.workout_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "workout_sessions_update_own" on public.workout_sessions;
create policy "workout_sessions_update_own"
  on public.workout_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "workout_sessions_delete_own" on public.workout_sessions;
create policy "workout_sessions_delete_own"
  on public.workout_sessions for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. Sessões de Futebol + Calculadora de Suor
-- ============================================================================
create table if not exists public.football_sessions (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  session_date date not null,
  session_type text not null,
  duration_min integer not null default 60,
  intensity text not null default 'Média',
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, id)
);

create index if not exists idx_football_sessions_user_date
  on public.football_sessions (user_id, session_date desc);

drop trigger if exists set_updated_at_football_sessions on public.football_sessions;
create trigger set_updated_at_football_sessions
before update on public.football_sessions
for each row execute function public.handle_updated_at();

alter table public.football_sessions enable row level security;

drop policy if exists "football_sessions_select_own" on public.football_sessions;
create policy "football_sessions_select_own"
  on public.football_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "football_sessions_insert_own" on public.football_sessions;
create policy "football_sessions_insert_own"
  on public.football_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "football_sessions_update_own" on public.football_sessions;
create policy "football_sessions_update_own"
  on public.football_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "football_sessions_delete_own" on public.football_sessions;
create policy "football_sessions_delete_own"
  on public.football_sessions for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 5. Permissões explícitas para o role authenticated (a RLS restringe ao próprio user_id)
-- ============================================================================
grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.athlete_configs to authenticated;
grant select, insert, update, delete on table public.daily_logs to authenticated;
grant select, insert, update, delete on table public.workout_sessions to authenticated;
grant select, insert, update, delete on table public.football_sessions to authenticated;

-- Atualiza a cache da API do Supabase imediatamente
notify pgrst, 'reload schema';
