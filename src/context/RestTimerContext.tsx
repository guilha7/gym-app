import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useApp } from './AppContext';

interface RestTimerContextValue {
  isVisible: boolean;
  isRunning: boolean;
  isPaused: boolean;
  isFinished: boolean;
  totalSeconds: number;
  remainingSeconds: number;
  label: string;
  startRest: (seconds: number, label?: string) => void;
  pauseRest: () => void;
  resumeRest: () => void;
  adjustRest: (deltaSeconds: number) => void;
  skipRest: () => void;

  // Screen Wake Lock
  wakeLockEnabled: boolean;
  wakeLockSupported: boolean;
  toggleWakeLock: () => void;
}

const RestTimerContext = createContext<RestTimerContextValue | null>(null);

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const { data } = useApp();

  const [isVisible, setIsVisible] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [totalSeconds, setTotalSeconds] = useState(120);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [label, setLabel] = useState('Descanso');

  const endTimeMsRef = useRef<number | null>(null);
  const hasVibratedRef = useRef(false);

  // Screen Wake Lock state
  const wakeLockSupported =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [wakeLockEnabled, setWakeLockEnabled] = useState(false);
  const wakeLockSentinelRef = useRef<WakeLockSentinelLike | null>(null);

  const triggerSilentFinishAlert = useCallback(() => {
    // 100% SILENT: ZERO audio/beeps. Optional gentle haptic vibration only.
    if (
      !hasVibratedRef.current &&
      data.preferences.vibrateOnRestEnd &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      hasVibratedRef.current = true;
      try {
        navigator.vibrate([120, 60, 120]);
      } catch {
        // Ignore unsupported vibration environments
      }
    }
  }, [data.preferences.vibrateOnRestEnd]);

  // High-accuracy wall-clock countdown loop
  useEffect(() => {
    if (!isRunning || isPaused) return;

    const tick = () => {
      if (endTimeMsRef.current === null) return;
      const diffMs = endTimeMsRef.current - Date.now();
      if (diffMs <= 0) {
        setRemainingSeconds(0);
        setIsRunning(false);
        setIsFinished(true);
        endTimeMsRef.current = null;
        triggerSilentFinishAlert();
      } else {
        setRemainingSeconds(Math.ceil(diffMs / 1000));
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isRunning, isPaused, triggerSilentFinishAlert]);

  const startRest = useCallback((seconds: number, timerLabel = 'Descanso entre séries') => {
    const safeSec = Math.max(5, Math.round(seconds));
    hasVibratedRef.current = false;
    setTotalSeconds(safeSec);
    setRemainingSeconds(safeSec);
    setLabel(timerLabel);
    setIsVisible(true);
    setIsFinished(false);
    setIsPaused(false);
    setIsRunning(true);
    endTimeMsRef.current = Date.now() + safeSec * 1000;
  }, []);

  const pauseRest = useCallback(() => {
    if (!isRunning || isPaused) return;
    if (endTimeMsRef.current !== null) {
      const rem = Math.max(1, Math.ceil((endTimeMsRef.current - Date.now()) / 1000));
      setRemainingSeconds(rem);
    }
    endTimeMsRef.current = null;
    setIsPaused(true);
  }, [isPaused, isRunning]);

  const resumeRest = useCallback(() => {
    if (!isPaused || remainingSeconds <= 0) return;
    endTimeMsRef.current = Date.now() + remainingSeconds * 1000;
    setIsPaused(false);
    setIsRunning(true);
  }, [isPaused, remainingSeconds]);

  const adjustRest = useCallback(
    (deltaSeconds: number) => {
      if (isFinished) {
        if (deltaSeconds > 0) {
          startRest(deltaSeconds, label);
        }
        return;
      }

      const nextRem = Math.max(0, remainingSeconds + deltaSeconds);
      if (nextRem === 0) {
        setRemainingSeconds(0);
        setIsRunning(false);
        setIsPaused(false);
        setIsFinished(true);
        endTimeMsRef.current = null;
        triggerSilentFinishAlert();
        return;
      }

      setRemainingSeconds(nextRem);
      setTotalSeconds((prev) => Math.max(prev, nextRem));
      if (!isPaused && isRunning) {
        endTimeMsRef.current = Date.now() + nextRem * 1000;
      }
    },
    [isFinished, isPaused, isRunning, label, remainingSeconds, startRest, triggerSilentFinishAlert],
  );

  const skipRest = useCallback(() => {
    endTimeMsRef.current = null;
    setIsRunning(false);
    setIsPaused(false);
    setIsFinished(false);
    setIsVisible(false);
    setRemainingSeconds(0);
  }, []);

  // Wake Lock acquisition & silent fallback
  const acquireWakeLock = useCallback(async () => {
    if (!wakeLockSupported) return;
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock) {
        wakeLockSentinelRef.current = await nav.wakeLock.request('screen');
      }
    } catch {
      // Silent graceful fallback if browser blocks or lacks support
    }
  }, [wakeLockSupported]);

  const releaseWakeLock = useCallback(async () => {
    try {
      if (wakeLockSentinelRef.current && !wakeLockSentinelRef.current.released) {
        await wakeLockSentinelRef.current.release();
      }
    } catch {
      // Ignore release errors
    } finally {
      wakeLockSentinelRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!wakeLockEnabled) {
      releaseWakeLock();
      return;
    }

    acquireWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && wakeLockEnabled) {
        acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseWakeLock();
    };
  }, [wakeLockEnabled, acquireWakeLock, releaseWakeLock]);

  const toggleWakeLock = useCallback(() => {
    setWakeLockEnabled((prev) => !prev);
  }, []);

  return (
    <RestTimerContext.Provider
      value={{
        isVisible,
        isRunning,
        isPaused,
        isFinished,
        totalSeconds,
        remainingSeconds,
        label,
        startRest,
        pauseRest,
        resumeRest,
        adjustRest,
        skipRest,
        wakeLockEnabled,
        wakeLockSupported,
        toggleWakeLock,
      }}
    >
      {children}
    </RestTimerContext.Provider>
  );
}

export function useRestTimer(): RestTimerContextValue {
  const ctx = useContext(RestTimerContext);
  if (!ctx) throw new Error('useRestTimer deve ser usado dentro de RestTimerProvider');
  return ctx;
}
