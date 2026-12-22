import type { ReactNode } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Dumbbell,
  HardDrive,
  Home,
  RefreshCw,
  Settings,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import type { TabId } from '../../types';
import { useApp } from '../../context/AppContext';
import { useRestTimer } from '../../context/RestTimerContext';
import { formatDatePT, getTodayISO, shiftDateISO } from '../../lib/utils';
import { FloatingRestBar } from './FloatingRestBar';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'today', label: 'Hoje', icon: Home },
  { id: 'food', label: 'Comida', icon: Utensils },
  { id: 'workout', label: 'Treino', icon: Dumbbell },
  { id: 'progress', label: 'Progresso', icon: TrendingUp },
  { id: 'settings', label: 'Definições', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const {
    activeTab,
    setActiveTab,
    selectedDate,
    setSelectedDate,
    activeWorkout,
    syncStatus,
    user,
    isCloudAvailable,
  } = useApp();
  const { isVisible: restBarVisible } = useRestTimer();

  const todayISO = getTodayISO();
  const isToday = selectedDate === todayISO;
  const showDateNav = activeTab === 'today' || activeTab === 'food';

  const renderSyncPill = () => {
    if (syncStatus === 'error') {
      return (
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          title="Ver diagnóstico de sincronização nas Definições"
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/45 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
        >
          <CloudOff className="h-3 w-3 shrink-0" />
          Erro de Sync
        </button>
      );
    }
    if (!isCloudAvailable || !user || syncStatus === 'local' || syncStatus === 'idle') {
      return (
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          title="Modo local — abre Definições para ligar a sincronização"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
        >
          <HardDrive className="h-3 w-3 shrink-0 text-zinc-400" />
          Offline / Local
        </button>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
        >
          <RefreshCw className="h-3 w-3 shrink-0 animate-spin" />
          A sincronizar...
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setActiveTab('settings')}
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
      >
        <Cloud className="h-3 w-3 shrink-0" />
        Sincronizado
      </button>
    );
  };

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100">
      {/* Desktop Compact Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-zinc-900 bg-zinc-950/95 px-4 py-6 md:flex">
        <div className="mb-7 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 font-black text-zinc-950 shadow-lg shadow-emerald-500/20">
            A
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">AtletaPRO</h1>
            <p className="text-[11px] text-zinc-400">Ganho Limpo • Ginásio & Futebol</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-5 w-5" />
                  {item.label}
                </span>
                {item.id === 'workout' && activeWorkout && (
                  <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 shadow shadow-emerald-400/60" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 space-y-3 border-t border-zinc-900 pt-4">
          {activeWorkout && activeTab !== 'workout' && (
            <button
              type="button"
              onClick={() => setActiveTab('workout')}
              className="flex w-full items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-left text-xs font-semibold text-emerald-300 hover:bg-emerald-500/15"
            >
              <span className="truncate">Treino ativo: {activeWorkout.workoutName}</span>
              <span className="ml-2 h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />
            </button>
          )}
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] text-zinc-500">Estado</span>
            {renderSyncPill()}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-zinc-900/90 bg-zinc-950/90 px-4 py-3 backdrop-blur-md md:px-8">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            {/* Mobile brand */}
            <div className="flex items-center gap-2.5 md:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-sm font-black text-zinc-950">
                A
              </div>
              <span className="text-sm font-bold tracking-tight text-white">AtletaPRO</span>
            </div>

            {/* Date Navigator (on Today & Food tabs) */}
            {showDateNav ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800/90 bg-zinc-900/90 p-1">
                <button
                  type="button"
                  onClick={() => setSelectedDate(shiftDateISO(selectedDate, -1))}
                  aria-label="Dia anterior"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white active:scale-95"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayISO)}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-100 hover:bg-zinc-800"
                  title="Voltar a hoje"
                >
                  <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="capitalize">
                    {isToday ? `Hoje · ${formatDatePT(selectedDate)}` : formatDatePT(selectedDate)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(shiftDateISO(selectedDate, 1))}
                  aria-label="Dia seguinte"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white active:scale-95"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="hidden text-sm font-semibold text-zinc-200 md:block">
                {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
              </div>
            )}

            {/* Right indicators */}
            <div className="flex items-center gap-2">
              {activeWorkout && activeTab !== 'workout' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('workout')}
                  className="flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 md:hidden"
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  Treino
                </button>
              )}
              <div className="md:hidden">{renderSyncPill()}</div>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main
          className={`mx-auto w-full max-w-4xl flex-1 px-4 pt-4 md:px-8 md:pt-6 ${
            restBarVisible ? 'pb-44 md:pb-28' : 'pb-24 md:pb-12'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Persistent Silent Floating Rest Bar (visible across all tabs!) */}
      <FloatingRestBar />

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navegação inferior"
        className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-900 bg-zinc-950/95 px-2 pt-1.5 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center rounded-xl py-2 text-[11px] font-semibold transition active:scale-95 ${
                  active ? 'text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="mt-1">{item.label}</span>
                {item.id === 'workout' && activeWorkout && (
                  <span className="absolute right-3 top-1.5 h-2 w-2 rounded-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
