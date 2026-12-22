import { Award, Clock, Dumbbell, Flame, Trophy } from 'lucide-react';
import type { WorkoutSession } from '../../types';
import { formatDurationReadable, formatNumberPT } from '../../lib/utils';
import { Modal } from '../ui/Modal';

interface WorkoutSummaryModalProps {
  session: WorkoutSession | null;
  onClose: () => void;
}

export function WorkoutSummaryModal({ session, onClose }: WorkoutSummaryModalProps) {
  if (!session) return null;

  return (
    <Modal
      open={Boolean(session)}
      onClose={onClose}
      title="Treino Concluído!"
      subtitle={`${session.workoutName} · Excelente trabalho`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 text-center">
            <Clock className="mx-auto h-4 w-4 text-sky-400" />
            <div className="mt-1.5 text-lg font-extrabold tabular-nums text-white">
              {formatDurationReadable(session.durationSeconds)}
            </div>
            <div className="text-[11px] text-zinc-400">Duração</div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 text-center">
            <Dumbbell className="mx-auto h-4 w-4 text-emerald-400" />
            <div className="mt-1.5 text-lg font-extrabold tabular-nums text-white">
              {session.totalWorkingSets}
            </div>
            <div className="text-[11px] text-zinc-400">Séries trabalho</div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 text-center">
            <Flame className="mx-auto h-4 w-4 text-amber-400" />
            <div className="mt-1.5 text-lg font-extrabold tabular-nums text-white">
              {formatNumberPT(session.totalVolumeKg)}
            </div>
            <div className="text-[11px] text-zinc-400">Volume (kg)</div>
          </div>
        </div>

        {session.prs.length > 0 ? (
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
              <Trophy className="h-4 w-4" />
              Novos Recordes Pessoais ({session.prs.length})
            </div>
            <ul className="space-y-1.5">
              {session.prs.map((pr, idx) => (
                <li
                  key={`${pr.exerciseId}-${idx}`}
                  className="flex items-start gap-2 text-xs text-emerald-100"
                >
                  <Award className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>
                    <strong>{pr.exerciseName}:</strong> {pr.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-center text-xs text-zinc-400">
            Sessão guardada no histórico. Consistência + recuperação constroem os próximos recordes.
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-emerald-500 py-3.5 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
        >
          Fechar Resumo
        </button>
      </div>
    </Modal>
  );
}
