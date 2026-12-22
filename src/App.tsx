import { lazy, Suspense } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { RestTimerProvider } from './context/RestTimerContext';
import { AppShell } from './components/layout/AppShell';
import { TodayView } from './components/today/TodayView';
import { FoodView } from './components/food/FoodView';
import { WorkoutView } from './components/workout/WorkoutView';
import { SettingsView } from './components/settings/SettingsView';

const ProgressView = lazy(() =>
  import('./components/progress/ProgressView').then((m) => ({ default: m.ProgressView })),
);

function MainRouter() {
  const { activeTab } = useApp();

  return (
    <AppShell>
      {activeTab === 'today' && <TodayView />}
      {activeTab === 'food' && <FoodView />}
      {activeTab === 'workout' && <WorkoutView />}
      {activeTab === 'progress' && (
        <Suspense
          fallback={
            <div className="flex h-64 items-center justify-center text-xs text-zinc-400">
              A carregar gráficos de progresso...
            </div>
          }
        >
          <ProgressView />
        </Suspense>
      )}
      {activeTab === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <RestTimerProvider>
        <MainRouter />
      </RestTimerProvider>
    </AppProvider>
  );
}
