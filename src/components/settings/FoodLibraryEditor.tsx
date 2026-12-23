import { useState } from 'react';
import { FileJson, Pencil, Plus, Trash2 } from 'lucide-react';
import type { FoodCategory, FoodItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { uid } from '../../lib/utils';
import { Modal } from '../ui/Modal';
import { ImportFoodJsonModal } from '../food/ImportFoodJsonModal';

export function FoodLibraryEditor() {
  const { data, saveFoodItem, deleteFoodItem, importNutritionItems } = useApp();
  const [filterCat, setFilterCat] = useState<'all' | FoodCategory>('all');
  const [editing, setEditing] = useState<FoodItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const items =
    filterCat === 'all' ? data.foods : data.foods.filter((f) => f.category === filterCat);

  const openNew = () => {
    setEditing({
      id: uid('food'),
      name: '',
      category: filterCat === 'all' ? 'lanches' : filterCat,
      portionLabel: '1 porção',
      calories: 250,
      protein: 15,
      carbs: 30,
      fat: 7,
      fiber: 3,
      sodiumMg: 200,
      potassiumMg: 250,
      magnesiumMg: 35,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    saveFoodItem(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">
            Biblioteca de Alimentos ({data.foods.length})
          </h3>
          <p className="text-xs text-zinc-400">
            Edita macros, cria pratos novos ou remove itens que já não usas.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="flex items-center gap-1 rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
          >
            <FileJson className="h-3.5 w-3.5" />
            Importar JSON
          </button>
          <button
            type="button"
            onClick={openNew}
            className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo Item
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: 'Todos' },
            { id: 'principais', label: 'Principais' },
            { id: 'lanches', label: 'Lanches & Batido' },
            { id: 'pais', label: 'Comida dos Pais' },
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCat(c.id)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
              filterCat === c.id
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-inset ring-emerald-500/40'
                : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {items.map((food) => (
          <div
            key={food.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2"
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-zinc-100">{food.name}</div>
              <div className="text-[11px] tabular-nums text-zinc-500">
                {food.calories} kcal · {food.protein}g P · {food.carbs}g H · {food.fat}g G
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setEditing({ ...food })}
                aria-label="Editar alimento"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteFoodItem(food.id)}
                aria-label="Apagar alimento"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Editar Alimento"
        subtitle="Alterações aplicadas de imediato aos atalhos de 1 clique"
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Nome</label>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Categoria</label>
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value as FoodCategory })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  <option value="principais">Principais</option>
                  <option value="lanches">Lanches & Batido</option>
                  <option value="pais">Comida dos Pais</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Porção</label>
                <input
                  type="text"
                  value={editing.portionLabel}
                  onChange={(e) => setEditing({ ...editing, portionLabel: e.target.value })}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { key: 'calories', label: 'Kcal' },
                  { key: 'protein', label: 'Prot (g)' },
                  { key: 'carbs', label: 'Hidr (g)' },
                  { key: 'fat', label: 'Gord (g)' },
                  { key: 'fiber', label: 'Fibra (g)' },
                  { key: 'sodiumMg', label: 'Sódio (mg)' },
                  { key: 'potassiumMg', label: 'Potássio (mg)' },
                  { key: 'magnesiumMg', label: 'Magnésio (mg)' },
                ] as const
              ).map((f) => (
                <div key={f.key}>
                  <label className="mb-1 block text-[10px] text-zinc-400">{f.label}</label>
                  <input
                    type="number"
                    min={0}
                    value={editing[f.key]}
                    onChange={(e) =>
                      setEditing({ ...editing, [f.key]: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-bold tabular-nums text-white"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Guardar
            </button>
          </form>
        )}
      </Modal>

      <ImportFoodJsonModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        allowAddToToday={false}
        onImport={(imported) => {
          importNutritionItems(imported);
        }}
      />
    </div>
  );
}
