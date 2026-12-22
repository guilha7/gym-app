import { Pause, Play, SkipForward, Sun, Timer, VolumeX } from 'lucide-react';
import { useRestTimer } from '../../context/RestTimerContext';
import { formatSecondsClock } from '../../lib/utils';

export function FloatingRestBar() {
  const {
    isVisible,
    isPaused,
    isFinished,
    totalSeconds,
    remainingSeconds,
    label,
    pauseRest,
    resumeRest,
    adjustRest,
    skipRest,
    wakeLockEnabled,
  } = useRestTimer();

  if (!isVisible) return null;

  const progressPct =
    totalSeconds > 0
      ? Math.min(100, Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100))
      : 100;

  return (
    <div
      className="fixed bottom-[76px] left-3 right-3 z-40 md:bottom-5 md:left-auto md:right-6 md:w-[420px]"
      role="status"
      aria-live="polite"
    >
      <div
        className={`overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-md transition-all ${
          isFinished
            ? 'animate-rest-done border-emerald-400 bg-emerald-950/95 text-emerald-50'
            : 'border-zinc-700/80 bg-zinc-900/95 text-zinc-100'
        }`}
      >
        {/* Top visual progress strip */}
        <div className="h-1.5 w-full bg-zinc-800">
          <div
            className={`h-full transition-all duration-300 ${
              isFinished ? 'bg-emerald-400' : isPaused ? 'bg-amber-400' : 'bg-emerald-500'
            }`}
            style={{ width: `${isFinished ? 100 : progressPct}%` }}
          />
        </div>

        <div className="p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                <Timer className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">{label}</span>
                <span className="inline-flex items-center gap-0.5 rounded bg-zinc-800/90 px-1.5 py-0.5 text-[10px] text-zinc-400">
                  <VolumeX className="h-2.5 w-2.5" />
                  Silencioso
                </span>
                {wakeLockEnabled && (
                  <span
                    className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300"
                    title="Ecrã aceso ativo"
                  >
                    <Sun className="h-2.5 w-2.5" />
                  </span>
                )}
              </div>

              {isFinished ? (
                <p className="mt-1 text-sm font-bold text-emerald-300">
                  Descanso terminado — próxima série
                </p>
              ) : (
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold tracking-tight tabular-nums text-white">
                    {formatSecondsClock(remainingSeconds)}
                  </span>
                  {isPaused && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                      Em pausa
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1.5">
              {!isFinished && (
                <>
                  <button
                    type="button"
                    onClick={() => adjustRest(-15)}
                    className="flex h-10 items-center justify-center rounded-xl bg-zinc-800 px-2.5 text-xs font-bold text-zinc-200 hover:bg-zinc-700 active:scale-95"
                  >
                    -15s
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustRest(30)}
                    className="flex h-10 items-center justify-center rounded-xl bg-zinc-800 px-2.5 text-xs font-bold text-zinc-200 hover:bg-zinc-700 active:scale-95"
                  >
                    +30s
                  </button>
                  <button
                    type="button"
                    onClick={isPaused ? resumeRest : pauseRest}
                    aria-label={isPaused ? 'Retomar descanso' : 'Pausar descanso'}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 hover:bg-zinc-700 active:scale-95"
                  >
                    {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  </button>
                </>
              )}

              {isFinished && (
                <button
                  type="button"
                  onClick={() => adjustRest(30)}
                  className="flex h-10 items-center justify-center rounded-xl bg-emerald-800/80 px-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-700 active:scale-95"
                >
                  +30s
                </button>
              )}

              <button
                type="button"
                onClick={skipRest}
                aria-label={isFinished ? 'Fechar temporizador' : 'Saltar descanso'}
                className={`flex h-10 items-center gap-1 rounded-xl px-3 text-xs font-semibold transition active:scale-95 ${
                  isFinished
                    ? 'bg-emerald-400 text-zinc-950 hover:bg-emerald-300'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>{isFinished ? 'OK' : 'Saltar'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
