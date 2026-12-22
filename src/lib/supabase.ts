import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AppData, DailyLog, FootballSession, WorkoutSession } from '../types';
import { normalizeAppData } from './storage';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function pushAppDataToSupabase(user: User, data: AppData): Promise<void> {
  if (!supabase) return;

  const { error: cfgError } = await supabase.from('athlete_configs').upsert({
    user_id: user.id,
    profile: data.profile,
    preferences: data.preferences,
    day_types: data.dayTypes,
    foods: data.foods,
    workout_models: data.workoutModels,
    exercise_notes: data.exerciseNotes,
    updated_at: data.updatedAt,
  });
  if (cfgError) throw cfgError;

  const dailyRows = Object.values(data.dailyLogs).map((log) => ({
    user_id: user.id,
    log_date: log.date,
    day_type_id: log.dayTypeId,
    fasting_weight_kg: log.fastingWeightKg ?? null,
    sleep_hours: log.sleepHours ?? null,
    sleep_quality: log.sleepQuality ?? null,
    valerian_tea_done: log.valerianTeaDone,
    payload: log,
  }));

  if (dailyRows.length > 0) {
    const { error: dailyError } = await supabase
      .from('daily_logs')
      .upsert(dailyRows, { onConflict: 'user_id,log_date' });
    if (dailyError) throw dailyError;
  }

  const workoutRows = data.workoutSessions.map((ws) => ({
    id: ws.id,
    user_id: user.id,
    session_date: ws.date,
    workout_name: ws.workoutName,
    duration_seconds: ws.durationSeconds,
    total_working_sets: ws.totalWorkingSets,
    total_volume_kg: ws.totalVolumeKg,
    started_at: ws.startedAt,
    finished_at: ws.finishedAt,
    payload: ws,
  }));

  if (workoutRows.length > 0) {
    const { error: wsError } = await supabase
      .from('workout_sessions')
      .upsert(workoutRows, { onConflict: 'user_id,id' });
    if (wsError) throw wsError;
  }

  const footballRows = data.footballSessions.map((fb) => ({
    id: fb.id,
    user_id: user.id,
    session_date: fb.date,
    session_type: fb.type,
    duration_min: fb.durationMin,
    intensity: fb.intensity,
    payload: fb,
  }));

  if (footballRows.length > 0) {
    const { error: fbError } = await supabase
      .from('football_sessions')
      .upsert(footballRows, { onConflict: 'user_id,id' });
    if (fbError) throw fbError;
  }
}

export async function pullAppDataFromSupabase(user: User): Promise<AppData | null> {
  if (!supabase) return null;

  const [cfgRes, dailyRes, wsRes, fbRes] = await Promise.all([
    supabase.from('athlete_configs').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.from('daily_logs').select('log_date, payload').eq('user_id', user.id),
    supabase.from('workout_sessions').select('id, payload').eq('user_id', user.id),
    supabase.from('football_sessions').select('id, payload').eq('user_id', user.id),
  ]);

  if (cfgRes.error) throw cfgRes.error;
  if (dailyRes.error) throw dailyRes.error;
  if (wsRes.error) throw wsRes.error;
  if (fbRes.error) throw fbRes.error;

  const hasAnyCloudData =
    Boolean(cfgRes.data) ||
    (dailyRes.data?.length ?? 0) > 0 ||
    (wsRes.data?.length ?? 0) > 0 ||
    (fbRes.data?.length ?? 0) > 0;

  if (!hasAnyCloudData) return null;

  const dailyLogs: Record<string, DailyLog> = {};
  for (const row of dailyRes.data ?? []) {
    const log = row.payload as DailyLog;
    if (log && log.date) {
      dailyLogs[log.date] = log;
    }
  }

  const workoutSessions: WorkoutSession[] = (wsRes.data ?? [])
    .map((row) => row.payload as WorkoutSession)
    .filter(Boolean);

  const footballSessions: FootballSession[] = (fbRes.data ?? [])
    .map((row) => row.payload as FootballSession)
    .filter(Boolean);

  return normalizeAppData({
    version: 1,
    updatedAt: (cfgRes.data?.updated_at as string | undefined) ?? new Date().toISOString(),
    profile: cfgRes.data?.profile,
    preferences: cfgRes.data?.preferences,
    dayTypes: cfgRes.data?.day_types,
    foods: cfgRes.data?.foods,
    workoutModels: cfgRes.data?.workout_models,
    exerciseNotes: cfgRes.data?.exercise_notes,
    dailyLogs,
    workoutSessions,
    footballSessions,
  });
}
