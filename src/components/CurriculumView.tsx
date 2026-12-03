import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronRight, Code2, Search } from 'lucide-react';
import { ALL_LESSONS, CURRICULUM, DifficultyLevel, Lesson, TOTAL_XP } from '../data/curriculum';
import { UserProgress, calculateStreak } from '../storage/offlineDb';

interface CurriculumViewProps {
  progress: UserProgress;
  onSelectLesson: (lesson: Lesson) => void;
  onOpenSandbox: () => void;
}

type FilterOption = 'All' | DifficultyLevel;

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  progress,
  onSelectLesson,
  onOpenSandbox,
}) => {
  const [filter, setFilter] = useState<FilterOption>('All');
  const [query, setQuery] = useState('');
  const [imgError, setImgError] = useState(false);

  const completedSet = useMemo(
    () => new Set(progress.completedLessonIds),
    [progress.completedLessonIds]
  );

  const earnedXp = useMemo(
    () => ALL_LESSONS.filter((l) => completedSet.has(l.id)).reduce((s, l) => s + l.xp, 0),
    [completedSet]
  );

  const streak = useMemo(() => calculateStreak(progress.activeDates), [progress.activeDates]);

  const nextLesson = useMemo(() => {
    const firstIncomplete = ALL_LESSONS.find((l) => !completedSet.has(l.id));
    if (firstIncomplete) return firstIncomplete;
    return ALL_LESSONS.find((l) => l.id === progress.lastLessonId) ?? ALL_LESSONS[0];
  }, [completedSet, progress.lastLessonId]);

  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURRICULUM.map((mod) => {
      const matchingLessons = mod.lessons.filter((lesson) => {
        const matchesFilter = filter === 'All' || lesson.difficulty === filter;
        const matchesQuery =
          !q ||
          lesson.title.toLowerCase().includes(q) ||
          lesson.summary.toLowerCase().includes(q) ||
          mod.title.toLowerCase().includes(q);
        return matchesFilter && matchesQuery;
      });
      return { ...mod, lessons: matchingLessons };
    }).filter((mod) => mod.lessons.length > 0);
  }, [filter, query]);

  const pctComplete = Math.round((completedSet.size / ALL_LESSONS.length) * 100);

  return (
    <div className="space-y-8">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-blue-700 dark:text-sky-400">
              Offline Python 3 Curriculum · Android Ready
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Master Python through hands-on code challenges
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Write real Python, verify solutions against automated test cases, and keep your streak synced locally on your device even with zero network signal.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectLesson(nextLesson)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 active:scale-[0.98] transition-all min-h-[48px]"
              >
                <span>
                  {completedSet.size === 0 ? 'Start Lesson 01' : `Resume: ${nextLesson.title}`}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onOpenSandbox}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[48px]"
              >
                <Code2 className="h-4 w-4 shrink-0" />
                <span>Open Sandbox</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{completedSet.size} of {ALL_LESSONS.length} lessons completed ({pctComplete}%)</span>
              <span aria-hidden="true">·</span>
              <span>{earnedXp} / {TOTAL_XP} XP</span>
              <span aria-hidden="true">·</span>
              <span>{streak}-day streak</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 min-h-[190px]">
          {!imgError ? (
            <img
              src="/src/assets/images/hero_python_studio_1796313562082.jpg"
              alt="Layered Python code cards and geometric logic ribbons"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 p-6 text-center text-slate-200">
              <Code2 className="h-10 w-10 text-sky-400 mb-2" />
              <p className="text-sm font-semibold">PySprint Offline Runtime</p>
              <p className="text-xs text-slate-400 mt-1">18 Interactive Challenges</p>
            </div>
          )}
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Filter lessons by difficulty"
        >
          {(['All', 'Beginner', 'Intermediate', 'Applied'] as FilterOption[]).map((opt) => (
            <button
              key={opt}
              type="button"
              role="tab"
              aria-selected={filter === opt}
              onClick={() => setFilter(opt)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                filter === opt
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {opt === 'All' ? 'All Tracks' : opt}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics or challenges..."
            aria-label="Search lessons"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      </section>

      {/* Modules Grid */}
      {filteredModules.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No matching lessons found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try clearing your search query or switching back to All Tracks.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('All');
              setQuery('');
            }}
            className="mt-4 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[40px]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredModules.map((mod) => {
            const modCompletedCount = mod.lessons.filter((l) => completedSet.has(l.id)).length;
            const modPct = Math.round((modCompletedCount / mod.lessons.length) * 100);

            return (
              <div
                key={mod.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {mod.number}. {mod.title}
                    </h2>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {modCompletedCount}/{mod.lessons.length} done
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {mod.subtitle}
                  </p>

                  {/* Thin module progress track */}
                  <div className="mt-4 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-700 dark:bg-sky-400 transition-all duration-300"
                      style={{ width: `${modPct}%` }}
                    />
                  </div>

                  {/* Tap List Rows */}
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
                    {mod.lessons.map((lesson) => {
                      const isDone = completedSet.has(lesson.id);
                      const hasDraft = Boolean(
                        progress.drafts[lesson.id] &&
                          progress.drafts[lesson.id] !== lesson.challenge.starterCode
                      );

                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => onSelectLesson(lesson)}
                          className="w-full py-3.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors min-h-[60px]"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                                isDone
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {isDone ? <CheckCircle2 className="h-4 w-4" /> : `0${lesson.order}`}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {lesson.title}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                <span>{lesson.durationMin} min</span>
                                <span aria-hidden="true">·</span>
                                <span>{lesson.xp} XP</span>
                                <span aria-hidden="true">·</span>
                                <span>{lesson.difficulty}</span>
                                {isDone ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                      Completed
                                    </span>
                                  </>
                                ) : hasDraft ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-blue-700 dark:text-sky-400">
                                      Draft saved
                                    </span>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
