import { useState } from 'react';
import { Check, Sliders, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DayTargetsEditor } from './DayTargetsEditor';
import { FoodLibraryEditor } from './FoodLibraryEditor';
import { WorkoutPlansEditor } from './WorkoutPlansEditor';
import { SyncBackupPanel } from './SyncBackupPanel';

export function SettingsView() {
  const { data, updateProfile, updatePreferences } = useApp();
  const [profileSaved, setProfileSaved] = useState(false);

  const [name, setName] = useState(data.profile.name);
  const [age, setAge] = useState(data.profile.age);
  const [heightCm, setHeightCm] = useState(data.profile.heightCm);
  const [currentWeightKg, setCurrentWeightKg] = useState(data.profile.currentWeightKg);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      ...data.profile,
      name: name.trim() || 'Atleta',
      age: Math.max(14, Number(age) || 21),
      heightCm: Math.max(120, Number(heightCm) || 191),
      currentWeightKg: Math.max(40, Number(currentWeightKg) || 85),
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Perfil do Atleta */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="mb-3 flex items-center gap-2">
          <User className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-bold text-white">Perfil do Atleta</h2>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Nome</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Idade</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(Number(e.target.value) || 21)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-bold tabular-nums text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Altura (cm)</label>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value) || 191)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-bold tabular-nums text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Peso base (kg)</label>
              <input
                type="number"
                step="0.1"
                value={currentWeightKg}
                onChange={(e) => setCurrentWeightKg(Number(e.target.value) || 85)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-bold tabular-nums text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-500">
              Objetivo: ganho de massa muscular limpo (+0,25 a +0,35 kg/semana)
            </span>
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
            >
              <Check className="h-3.5 w-3.5" />
              {profileSaved ? 'Guardado!' : 'Guardar Perfil'}
            </button>
          </div>
        </form>
      </section>

      {/* Preferências do Temporizador & Treino */}
      <section className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-sky-400" />
          <h3 className="text-sm font-bold text-white">Preferências de Treino & Descanso</h3>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-3">
          <div>
            <div className="text-xs font-semibold text-white">
              Vibração subtil no fim do descanso
            </div>
            <div className="text-[11px] text-zinc-400">
              O alerta é sempre 100% silencioso (zero som ou beep). Ativa vibração ligeira se o
              telemóvel suportar.
            </div>
          </div>
          <input
            type="checkbox"
            checked={data.preferences.vibrateOnRestEnd}
            onChange={(e) => updatePreferences({ vibrateOnRestEnd: e.target.checked })}
            className="h-5 w-5 accent-emerald-500"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
            <label className="block text-[11px] text-zinc-400">Descanso de aquecimento (seg)</label>
            <input
              type="number"
              step={15}
              min={30}
              max={180}
              value={data.preferences.warmupRestSeconds}
              onChange={(e) =>
                updatePreferences({
                  warmupRestSeconds: Math.max(30, Number(e.target.value) || 60),
                })
              }
              className="mt-1.5 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-bold tabular-nums text-white"
            />
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
            <label className="block text-[11px] text-zinc-400">Barra padrão (discos)</label>
            <select
              value={data.preferences.defaultBarbellKg}
              onChange={(e) => updatePreferences({ defaultBarbellKg: Number(e.target.value) })}
              className="mt-1.5 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-bold text-white"
            >
              <option value={20}>20 kg (Olímpica)</option>
              <option value={15}>15 kg</option>
              <option value={10}>10 kg</option>
            </select>
          </div>
        </div>
      </section>

      {/* Sync + Backup + Demo Data */}
      <SyncBackupPanel />

      {/* Metas por Tipo de Dia */}
      <DayTargetsEditor />

      {/* Planos de Treino */}
      <WorkoutPlansEditor />

      {/* Biblioteca de Alimentos */}
      <FoodLibraryEditor />
    </div>
  );
}
