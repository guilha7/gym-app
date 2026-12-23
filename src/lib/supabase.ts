import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AppData, DailyLog, FootballSession, WorkoutSession } from '../types';
import { normalizeAppData } from './storage';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabaseDiagnostics = {
  hasUrl: Boolean(supabaseUrl),
  hasAnonKey: Boolean(supabaseAnonKey),
  urlHost: (() => {
    if (!supabaseUrl) return null;
    try {
      return new URL(supabaseUrl).host;
    } catch {
      return 'URL mal formatado';
    }
  })(),
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'atletapro-supabase-auth',
      },
    })
  : null;

export function formatSupabaseError(err: unknown): string {
  if (!err) return 'Erro desconhecido no Supabase.';
  if (err instanceof Error) return err.message;
  if (typeof err === 'object') {
    const e = err as { message?: string; details?: string; hint?: string; code?: string };
    const parts = [e.message, e.details, e.hint].filter(Boolean);
    if (parts.length > 0) {
      return e.code ? `[${e.code}] ${parts.join(' — ')}` : parts.join(' — ');
    }
  }
  return String(err);
}

/**
 * Pushes full local state to Supabase, syncing upserts AND deletions cleanly,
 * and returns the server-assigned `updated_at` timestamp from `athlete_configs`.
 */
export async function pushAppDataToSupabase(user: User, data: AppData): Promise<string> {
  if (!supabase) throw new Error('Cliente Supabase não configurado.');

  // 1. Fetch existing remote keys to sync deletions cleanly (so deleted logs/sessions don't reappear)
  const [remoteDailyKeys, remoteWsKeys, remoteFbKeys] = await Promise.all([
    supabase.from('daily_logs').select('log_date').eq('user_id', user.id),
    supabase.from('workout_sessions').select('id').eq('user_id', user.id),
    supabase.from('football_sessions').select('id').eq('user_id', user.id),
  ]);

  if (remoteDailyKeys.error) throw remoteDailyKeys.error;
  if (remoteWsKeys.error) throw remoteWsKeys.error;
  if (remoteFbKeys.error) throw remoteFbKeys.error;

  const localDates = new Set(Object.keys(data.dailyLogs));
  const datesToDelete = (remoteDailyKeys.data ?? [])
    .map((r) => String(r.log_date))
    .filter((d) => !localDates.has(d));

  const localWsIds = new Set(data.workoutSessions.map((w) => w.id));
  const wsToDelete = (remoteWsKeys.data ?? [])
    .map((r) => String(r.id))
    .filter((id) => !localWsIds.has(id));

  const localFbIds = new Set(data.footballSessions.map((f) => f.id));
  const fbToDelete = (remoteFbKeys.data ?? [])
    .map((r) => String(r.id))
    .filter((id) => !localFbIds.has(id));

  if (datesToDelete.length > 0) {
    const { error } = await supabase
      .from('daily_logs')
      .delete()
      .eq('user_id', user.id)
      .in('log_date', datesToDelete);
    if (error) throw error;
  }

  if (wsToDelete.length > 0) {
    const { error } = await supabase
      .from('workout_sessions')
      .delete()
      .eq('user_id', user.id)
      .in('id', wsToDelete);
    if (error) throw error;
  }

  if (fbToDelete.length > 0) {
    const { error } = await supabase
      .from('football_sessions')
      .delete()
      .eq('user_id', user.id)
      .in('id', fbToDelete);
    if (error) throw error;
  }

  // 2. Upsert daily logs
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

  // 3. Upsert workout sessions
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

  // 4. Upsert football sessions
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

  // 5. Upsert athlete_configs LAST so its server `updated_at` acts as the canonical sync version
  // Pack baseFoods & recipes inside preferences JSONB so zero SQL schema migrations are required
  const { data: cfgData, error: cfgError } = await supabase
    .from('athlete_configs')
    .upsert({
      user_id: user.id,
      profile: data.profile,
      preferences: {
        ...data.preferences,
        _dataVersion: data.version,
        _baseFoods: data.baseFoods,
        _recipes: data.recipes,
      },
      day_types: data.dayTypes,
      foods: data.foods,
      workout_models: data.workoutModels,
      exercise_notes: data.exerciseNotes,
      updated_at: new Date().toISOString(),
    })
    .select('updated_at')
    .single();

  if (cfgError) throw cfgError;
  return (cfgData?.updated_at as string | undefined) ?? new Date().toISOString();
}

export async function pullAppDataFromSupabase(user: User): Promise<AppData | null> {
  if (!supabase) return null;

  const [cfgRes, dailyRes, wsRes, fbRes] = await Promise.all([
    supabase.from('athlete_configs').select('*').eq('user_id', user.id).maybeSingle(),
    supabase.from('daily_logs').select('log_date, payload, updated_at').eq('user_id', user.id),
    supabase.from('workout_sessions').select('id, payload, updated_at').eq('user_id', user.id),
    supabase.from('football_sessions').select('id, payload, updated_at').eq('user_id', user.id),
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

  const timestamps: number[] = [];
  const collectTs = (ts: unknown) => {
    if (typeof ts === 'string') {
      const parsed = Date.parse(ts);
      if (!Number.isNaN(parsed)) timestamps.push(parsed);
    }
  };

  collectTs(cfgRes.data?.updated_at);

  const dailyLogs: Record<string, DailyLog> = {};
  for (const row of dailyRes.data ?? []) {
    collectTs(row.updated_at);
    const log = row.payload as DailyLog;
    if (log && log.date) {
      dailyLogs[log.date] = log;
    }
  }

  const workoutSessions: WorkoutSession[] = [];
  for (const row of wsRes.data ?? []) {
    collectTs(row.updated_at);
    const ws = row.payload as WorkoutSession;
    if (ws) workoutSessions.push(ws);
  }

  const footballSessions: FootballSession[] = [];
  for (const row of fbRes.data ?? []) {
    collectTs(row.updated_at);
    const fb = row.payload as FootballSession;
    if (fb) footballSessions.push(fb);
  }

  const latestTs =
    timestamps.length > 0
      ? new Date(Math.max(...timestamps)).toISOString()
      : new Date().toISOString();

  const rawPrefs = (cfgRes.data?.preferences ?? {}) as Record<string, unknown>;
  const { _dataVersion, _baseFoods, _recipes, ...cleanPreferences } = rawPrefs;

  return normalizeAppData({
    version: typeof _dataVersion === 'number' ? _dataVersion : 1,
    updatedAt: latestTs,
    profile: cfgRes.data?.profile,
    preferences: cleanPreferences as Partial<AppData['preferences']> as AppData['preferences'],
    dayTypes: cfgRes.data?.day_types,
    foods: cfgRes.data?.foods,
    baseFoods: Array.isArray(_baseFoods) ? (_baseFoods as AppData['baseFoods']) : undefined,
    recipes: Array.isArray(_recipes) ? (_recipes as AppData['recipes']) : undefined,
    workoutModels: cfgRes.data?.workout_models,
    exerciseNotes: cfgRes.data?.exercise_notes,
    dailyLogs,
    workoutSessions,
    footballSessions,
  });
}
