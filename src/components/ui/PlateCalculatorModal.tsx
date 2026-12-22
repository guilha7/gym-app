import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Modal } from './Modal';
import { calculateBarbellPlates, formatNumberPT } from '../../lib/utils';

interface PlateCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  initialWeightKg: number;
  defaultBarWeightKg?: number;
  onApplyWeight?: (weightKg: number) => void;
}

const PLATE_STYLES: Record<number, { bg: string; h: string }> = {
  25: { bg: 'bg-rose-500 text-white', h: 'h-20' },
  20: { bg: 'bg-sky-500 text-white', h: 'h-20' },
  15: { bg: 'bg-amber-400 text-zinc-950', h: 'h-16' },
  10: { bg: 'bg-emerald-500 text-zinc-950', h: 'h-14' },
  5: { bg: 'bg-zinc-200 text-zinc-950', h: 'h-12' },
  2.5: { bg: 'bg-zinc-400 text-zinc-950', h: 'h-10' },
  1.25: { bg: 'bg-zinc-500 text-white', h: 'h-8' },
};

function PlateCalculatorBody({
  initialWeightKg,
  defaultBarWeightKg,
  onApplyWeight,
  onClose,
}: {
  initialWeightKg: number;
  defaultBarWeightKg: number;
  onApplyWeight?: (weightKg: number) => void;
  onClose: () => void;
}) {
  const [targetWeight, setTargetWeight] = useState(initialWeightKg > 0 ? initialWeightKg : 60);
  const [barWeight, setBarWeight] = useState(defaultBarWeightKg);

  const result = calculateBarbellPlates(targetWeight, barWeight);

  const counts = new Map<number, number>();
  for (const p of result.platesPerSide) {
    counts.set(p, (counts.get(p) ?? 0) + 1);
  }

  return (
    <div className="space-y-5">
      {/* Bar Weight Selector */}
      <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950/70 p-3">
        <span className="text-xs font-medium text-zinc-400">Peso da barra</span>
        <div className="flex gap-1.5">
          {[20, 15, 10].map((bw) => (
            <button
              key={bw}
              type="button"
              onClick={() => setBarWeight(bw)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                barWeight === bw
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              {bw} kg
            </button>
          ))}
        </div>
      </div>

      {/* Target Load Stepper */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setTargetWeight((w) => Math.max(barWeight, Number((w - 2.5).toFixed(2))))}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 hover:bg-zinc-700 active:scale-95"
        >
          <Minus className="h-5 w-5" />
        </button>

        <div className="flex-1 text-center">
          <label className="block text-[11px] uppercase tracking-wider text-zinc-400">
            Carga total (kg)
          </label>
          <input
            type="number"
            step="2.5"
            min={0}
            value={targetWeight}
            onChange={(e) => setTargetWeight(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-28 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-center text-2xl font-bold tabular-nums text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setTargetWeight((w) => Number((w + 2.5).toFixed(2)))}
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-800 text-zinc-100 hover:bg-zinc-700 active:scale-95"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {/* Visual Barbell Preview */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
        <div className="mb-3 flex items-center justify-between text-xs text-zinc-400">
          <span>Cada lado (barra {barWeight} kg)</span>
          <span className="font-semibold text-emerald-400 tabular-nums">
            Total real: {formatNumberPT(result.achievableWeight, 2)} kg
          </span>
        </div>

        <div className="flex h-24 items-center justify-center overflow-x-auto py-2">
          <div className="flex items-center gap-0.5">
            {[...result.platesPerSide].reverse().map((p, idx) => {
              const st = PLATE_STYLES[p] ?? { bg: 'bg-zinc-400 text-zinc-950', h: 'h-12' };
              return (
                <div
                  key={`L-${idx}`}
                  className={`flex w-6 items-center justify-center rounded-sm text-[10px] font-bold ${st.bg} ${st.h}`}
                >
                  <span className="-rotate-90 whitespace-nowrap">{p}</span>
                </div>
              );
            })}
          </div>

          <div className="mx-1 flex h-2.5 w-24 shrink-0 items-center justify-center rounded-full bg-zinc-600 text-[9px] font-semibold text-zinc-200">
            {barWeight}kg
          </div>

          <div className="flex items-center gap-0.5">
            {result.platesPerSide.map((p, idx) => {
              const st = PLATE_STYLES[p] ?? { bg: 'bg-zinc-400 text-zinc-950', h: 'h-12' };
              return (
                <div
                  key={`R-${idx}`}
                  className={`flex w-6 items-center justify-center rounded-sm text-[10px] font-bold ${st.bg} ${st.h}`}
                >
                  <span className="-rotate-90 whitespace-nowrap">{p}</span>
                </div>
              );
            })}
          </div>
        </div>

        {result.platesPerSide.length === 0 ? (
          <p className="mt-2 text-center text-xs text-zinc-400">
            Apenas a barra ({barWeight} kg) — sem discos adicionais.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {Array.from(counts.entries()).map(([plate, qty]) => (
              <span
                key={plate}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-zinc-200 tabular-nums"
              >
                {qty}× {formatNumberPT(plate, plate % 1 === 0 ? 0 : 2)} kg / lado
              </span>
            ))}
          </div>
        )}

        {result.remainderPerSide > 0 && (
          <p className="mt-2 text-center text-xs text-amber-400">
            Nota: faltam {formatNumberPT(result.remainderPerSide * 2, 2)} kg (menor disco: 1,25 kg).
          </p>
        )}
      </div>

      {onApplyWeight && (
        <button
          type="button"
          onClick={() => {
            onApplyWeight(result.achievableWeight);
            onClose();
          }}
          className="w-full rounded-xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.99]"
        >
          Aplicar {formatNumberPT(result.achievableWeight, 2)} kg na série
        </button>
      )}
    </div>
  );
}

export function PlateCalculatorModal({
  open,
  onClose,
  initialWeightKg,
  defaultBarWeightKg = 20,
  onApplyWeight,
}: PlateCalculatorModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Calculadora de Discos"
      subtitle="Discos necessários em cada lado da barra"
    >
      {open && (
        <PlateCalculatorBody
          key={`${initialWeightKg}-${defaultBarWeightKg}`}
          initialWeightKg={initialWeightKg}
          defaultBarWeightKg={defaultBarWeightKg}
          onApplyWeight={onApplyWeight}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
