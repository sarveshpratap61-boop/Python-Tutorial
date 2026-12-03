import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Moon,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ALL_LESSONS, CURRICULUM, TOTAL_XP } from '../data/curriculum';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  UserProgress,
  calculateStreak,
  exportProgressJson,
  getLocalDateKey,
  parseImportedProgress,
} from '../storage/offlineDb';
import { PWAInstallButton } from './PWAInstallButton';

interface ProgressViewProps {
  progress: UserProgress;
  onToggleTheme: (theme: 'light' | 'dark') => void;
  onImportProgress: (next: UserProgress) => void;
  onResetProgress: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  progress,
  onToggleTheme,
  onImportProgress,
  onResetProgress,
}) => {
  const isOnline = useOnlineStatus();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const completedSet = useMemo(
    () => new Set(progress.completedLessonIds),
    [progress.completedLessonIds]
  );

  const earnedXp = useMemo(
    () => ALL_LESSONS.filter((l) => completedSet.has(l.id)).reduce((s, l) => s + l.xp, 0),
    [completedSet]
  );

  const streak = useMemo(() => calculateStreak(progress.activeDates), [progress.activeDates]);

  const last7Days = useMemo(() => {
    const activeSet = new Set(progress.activeDates);
    const days: { key: string; weekday: string; dayNum: string; active: boolean }[] = [];
    const today = new Date();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = getLocalDateKey(d);
      days.push({
        key,
        weekday: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 1),
        dayNum: String(d.getDate()),
        active: activeSet.has(key),
      });
    }
    return days;
  }, [progress.activeDates]);

  const handleExport = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pysprint-progress-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Progress backup exported to JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProgress(text);
      onImportProgress(parsed);
      setStatusMessage('Offline progress restored from backup.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not import backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Offline Progress & Device Sync
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            All challenges, code drafts, and streaks are persisted locally in IndexedDB on your device.
          </p>
        </div>

        {/* Theme Switch */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 self-start"
          role="group"
          aria-label="Color theme"
        >
          <button
            type="button"
            onClick={() => onToggleTheme('light')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[40px] ${
              progress.theme === 'light'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme('dark')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors min-h-[40px] ${
              progress.theme === 'dark'
                ? 'bg-slate-900 text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Dark</span>
          </button>
        </div>
      </div>

      {/* 4-Column Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Lessons Completed
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {completedSet.size} / {ALL_LESSONS.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">XP Earned</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {earnedXp} / {TOTAL_XP}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Streak
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {streak} {streak === 1 ? 'day' : 'days'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Offline Runs
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {progress.totalRuns}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 7-Day Activity & Module Breakdown */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                7-Day Study Activity
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {progress.activeDates.length} total active days
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {last7Days.map((day) => (
                <div
                  key={day.key}
                  className={`flex flex-col items-center justify-center rounded-xl border py-3 px-1 tabular-nums ${
                    day.active
                      ? 'border-blue-700 bg-blue-700 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="text-[11px] font-medium">{day.weekday}</span>
                  <span className="mt-1 text-sm font-bold">{day.dayNum}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Module Mastery
            </h2>
            <div className="space-y-4">
              {CURRICULUM.map((mod) => {
                const done = mod.lessons.filter((l) => completedSet.has(l.id)).length;
                const pct = Math.round((done / mod.lessons.length) * 100);
                return (
                  <div key={mod.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {mod.number}. {mod.title}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {done}/{mod.lessons.length} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-700 dark:bg-sky-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Android PWA & Backup Controls */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Android Offline App
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Install PySprint to your Android home screen for full-screen standalone lessons, cached Python execution, and zero-signal access.
            </p>

            <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <span>Network Connection</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                  {isOnline ? (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Online</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-amber-600" />
                      <span>Offline Mode</span>
                    </>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Local Storage Engine</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                  <HardDrive className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                  <span>IndexedDB Active</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Last Saved</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {new Date(progress.updatedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <PWAInstallButton variant="card" />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Backup & Reset Data
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Export your completed lessons, code drafts, and streak history as a portable JSON file or restore from a previous backup.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <Download className="h-4 w-4" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <Upload className="h-4 w-4" />
                <span>Import JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            {statusMessage && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline min-h-[40px]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Reset all local progress</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3">
                  <span className="text-xs font-medium text-rose-900 dark:text-rose-200">
                    Clear all completed lessons and drafts?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white/60 min-h-[36px]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetProgress();
                        setConfirmReset(false);
                        setStatusMessage('Local progress cleared.');
                      }}
                      className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 min-h-[36px]"
                    >
                      Confirm Reset
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
