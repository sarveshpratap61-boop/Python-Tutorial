import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, BookOpen, Code2, Terminal } from 'lucide-react';
import { ChallengeWorkspace } from './components/ChallengeWorkspace';
import { CurriculumView } from './components/CurriculumView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ProgressView } from './components/ProgressView';
import { SandboxView } from './components/SandboxView';
import { ALL_LESSONS, Lesson } from './data/curriculum';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  UserProgress,
  clearAllProgress,
  getLocalDateKey,
  loadProgressFromIndexedDB,
  loadProgressSync,
  saveProgress,
} from './storage/offlineDb';

type AppTab = 'curriculum' | 'challenge' | 'sandbox' | 'progress';

export default function App() {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgressSync());
  const [activeTab, setActiveTab] = useState<AppTab>('curriculum');
  const { isInstallable, isIOS, isAndroid, isInstalled } = usePWAInstall();

  useEffect(() => {
    let mounted = true;
    loadProgressFromIndexedDB().then((loaded) => {
      if (mounted) setProgress(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (progress.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', progress.theme === 'dark' ? '#0B1120' : '#FFFFFF');
    }
  }, [progress.theme]);

  const updateAndSave = useCallback((updater: (prev: UserProgress) => UserProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      void saveProgress(next);
      return next;
    });
  }, []);

  const currentLesson: Lesson = useMemo(() => {
    return ALL_LESSONS.find((l) => l.id === progress.lastLessonId) ?? ALL_LESSONS[0];
  }, [progress.lastLessonId]);

  const handleSelectLesson = useCallback(
    (lesson: Lesson) => {
      updateAndSave((prev) => ({
        ...prev,
        lastLessonId: lesson.id,
      }));
      setActiveTab('challenge');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [updateAndSave]
  );

  const handleCodeChange = useCallback(
    (key: string, nextCode: string) => {
      updateAndSave((prev) => ({
        ...prev,
        drafts: {
          ...prev.drafts,
          [key]: nextCode,
        },
      }));
    },
    [updateAndSave]
  );

  const handleRecordRun = useCallback(
    (lessonId: string | null, passedAll: boolean) => {
      const todayKey = getLocalDateKey();
      const nowIso = new Date().toISOString();
      updateAndSave((prev) => {
        const activeDates = prev.activeDates.includes(todayKey)
          ? prev.activeDates
          : [...prev.activeDates, todayKey];

        const completedLessonIds =
          lessonId && passedAll && !prev.completedLessonIds.includes(lessonId)
            ? [...prev.completedLessonIds, lessonId]
            : prev.completedLessonIds;

        const completionDates =
          lessonId && passedAll && !prev.completionDates[lessonId]
            ? { ...prev.completionDates, [lessonId]: nowIso }
            : prev.completionDates;

        return {
          ...prev,
          activeDates,
          completedLessonIds,
          completionDates,
          totalRuns: prev.totalRuns + 1,
        };
      });
    },
    [updateAndSave]
  );

  const handleToggleTheme = useCallback(
    (theme: 'light' | 'dark') => {
      updateAndSave((prev) => ({ ...prev, theme }));
    },
    [updateAndSave]
  );

  const handleImportProgress = useCallback((imported: UserProgress) => {
    setProgress(imported);
    void saveProgress(imported);
  }, []);

  const handleResetProgress = useCallback(() => {
    void clearAllProgress().then((fresh) => {
      setProgress(fresh);
    });
  }, []);

  const showInstallInHeader = !isInstalled && (isInstallable || isIOS || isAndroid);
  const currentCode =
    progress.drafts[currentLesson.id] ?? currentLesson.challenge.starterCode;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Sticky Top App Bar (56px height) */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('curriculum')}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            PySprint
          </button>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {(
              [
                { id: 'curriculum', label: 'Curriculum' },
                { id: 'challenge', label: 'Challenge' },
                { id: 'sandbox', label: 'Sandbox' },
                { id: 'progress', label: 'Progress' },
              ] as { id: AppTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'border-blue-700 text-slate-900 dark:border-sky-400 dark:text-slate-100 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Contextual Action */}
          <div className="flex items-center shrink-0">
            {showInstallInHeader ? (
              <PWAInstallButton variant="header" />
            ) : (
              <button
                type="button"
                onClick={() =>
                  setActiveTab(activeTab === 'challenge' ? 'curriculum' : 'challenge')
                }
                className="inline-flex items-center rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {activeTab === 'challenge' ? 'All Lessons' : 'Resume Lesson'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 pt-6 pb-24 md:pb-12">
        {activeTab === 'curriculum' && (
          <CurriculumView
            progress={progress}
            onSelectLesson={handleSelectLesson}
            onOpenSandbox={() => setActiveTab('sandbox')}
          />
        )}

        {activeTab === 'challenge' && (
          <ChallengeWorkspace
            lesson={currentLesson}
            code={currentCode}
            isCompleted={progress.completedLessonIds.includes(currentLesson.id)}
            onCodeChange={handleCodeChange}
            onRecordRun={(lessonId, passed) => handleRecordRun(lessonId, passed)}
            onBackToCurriculum={() => setActiveTab('curriculum')}
            onSelectLesson={handleSelectLesson}
          />
        )}

        {activeTab === 'sandbox' && (
          <SandboxView
            code={progress.drafts.sandbox ?? ''}
            onChange={(next) => handleCodeChange('sandbox', next)}
            onRecordRun={() => handleRecordRun(null, false)}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            progress={progress}
            onToggleTheme={handleToggleTheme}
            onImportProgress={handleImportProgress}
            onResetProgress={handleResetProgress}
          />
        )}
      </main>

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />

      {/* Mobile Bottom Thumb-Zone Navigation (56px height) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          {(
            [
              { id: 'curriculum', label: 'Learn', icon: BookOpen },
              { id: 'challenge', label: 'Challenge', icon: Code2 },
              { id: 'sandbox', label: 'Sandbox', icon: Terminal },
              { id: 'progress', label: 'Progress', icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors ${
                  isActive
                    ? 'text-blue-700 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.8} />
                <span className="mt-0.5 text-[11px] font-medium tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
