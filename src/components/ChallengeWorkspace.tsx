import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { ALL_LESSONS, Lesson } from '../data/curriculum';
import {
  ChallengeTestResult,
  PythonRunResult,
  runChallengeTests,
  runPython,
} from '../engine/pythonInterpreter';
import { PythonCodeEditor } from './PythonCodeEditor';

interface ChallengeWorkspaceProps {
  lesson: Lesson;
  code: string;
  isCompleted: boolean;
  onCodeChange: (lessonId: string, nextCode: string) => void;
  onRecordRun: (lessonId: string, passedAll: boolean) => void;
  onBackToCurriculum: () => void;
  onSelectLesson: (lesson: Lesson) => void;
}

export const ChallengeWorkspace: React.FC<ChallengeWorkspaceProps> = ({
  lesson,
  code,
  isCompleted,
  onCodeChange,
  onRecordRun,
  onBackToCurriculum,
  onSelectLesson,
}) => {
  const [mobileTab, setMobileTab] = useState<'guide' | 'editor'>('guide');
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [runOutput, setRunOutput] = useState<PythonRunResult | null>(null);
  const [testResults, setTestResults] = useState<ChallengeTestResult[] | null>(null);
  const [passedAll, setPassedAll] = useState(false);
  const [exampleOutput, setExampleOutput] = useState<Record<number, PythonRunResult>>({});

  useEffect(() => {
    setShowHint(false);
    setShowSolution(false);
    setRunOutput(null);
    setTestResults(null);
    setPassedAll(false);
    setExampleOutput({});
  }, [lesson.id]);

  const currentIndex = ALL_LESSONS.findIndex((l) => l.id === lesson.id);
  const prevLesson = currentIndex > 0 ? ALL_LESSONS[currentIndex - 1] : null;
  const nextLesson = currentIndex >= 0 && currentIndex < ALL_LESSONS.length - 1 ? ALL_LESSONS[currentIndex + 1] : null;

  const handleRunOnly = () => {
    const res = runPython(code);
    setRunOutput(res);
    setTestResults(null);
    onRecordRun(lesson.id, false);
  };

  const handleCheckSolution = () => {
    const check = runChallengeTests(code, lesson.challenge.tests);
    setRunOutput(check.baseRun);
    setTestResults(check.results);
    setPassedAll(check.passedAll);
    onRecordRun(lesson.id, check.passedAll);
  };

  const handleReset = () => {
    onCodeChange(lesson.id, lesson.challenge.starterCode);
    setRunOutput(null);
    setTestResults(null);
    setPassedAll(false);
  };

  const handleLoadSolution = () => {
    onCodeChange(lesson.id, lesson.challenge.solutionCode);
    setShowSolution(false);
  };

  const handleRunExample = (idx: number, snippet: string) => {
    const res = runPython(snippet);
    setExampleOutput((prev) => ({ ...prev, [idx]: res }));
  };

  return (
    <div className="space-y-5">
      {/* Lesson Subheader */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToCurriculum}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Back to curriculum"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>Lesson {String(currentIndex + 1).padStart(2, '0')}</span>
              <span aria-hidden="true">·</span>
              <span>{lesson.xp} XP</span>
              <span aria-hidden="true">·</span>
              <span>{lesson.difficulty}</span>
              {isCompleted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed
                  </span>
                </>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
              {lesson.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {prevLesson && (
            <button
              type="button"
              onClick={() => onSelectLesson(prevLesson)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
          )}
          {nextLesson && (
            <button
              type="button"
              onClick={() => onSelectLesson(nextLesson)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px] whitespace-nowrap"
            >
              <span>Next</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Segmented Tab Switch (hidden on lg+) */}
      <div className="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setMobileTab('guide')}
          className={`py-2.5 text-xs font-semibold rounded-lg transition-colors min-h-[44px] ${
            mobileTab === 'guide'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Lesson & Challenge
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('editor')}
          className={`py-2.5 text-xs font-semibold rounded-lg transition-colors min-h-[44px] ${
            mobileTab === 'editor'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Code Editor & Tests
        </button>
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Concept Guide & Challenge Brief */}
        <div
          className={`lg:col-span-5 space-y-5 ${
            mobileTab === 'guide' ? 'block' : 'hidden lg:block'
          }`}
        >
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Concept Guide
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {lesson.summary}
              </p>
            </div>

            <div className="space-y-5 divide-y divide-slate-100 dark:divide-slate-800">
              {lesson.concepts.map((concept, idx) => (
                <div key={concept.heading} className={idx > 0 ? 'pt-5' : ''}>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {concept.heading}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {concept.body}
                  </p>
                  {concept.codeExample && (
                    <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden">
                      <pre className="p-3.5 text-xs font-mono text-slate-100 overflow-x-auto leading-relaxed">
                        {concept.codeExample}
                      </pre>
                      <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900 px-3 py-2">
                        <span className="text-[11px] font-mono text-slate-400">Example snippet</span>
                        <button
                          type="button"
                          onClick={() => handleRunExample(idx, concept.codeExample!)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-slate-700 min-h-[36px]"
                        >
                          <Play className="h-3 w-3" />
                          <span>Run Example</span>
                        </button>
                      </div>
                      {exampleOutput[idx] && (
                        <div className="border-t border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-xs font-mono text-emerald-300 whitespace-pre-wrap">
                          {exampleOutput[idx].error
                            ? `${exampleOutput[idx].error!.type}: ${exampleOutput[idx].error!.message}`
                            : exampleOutput[idx].stdout || '(no output)'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Challenge Brief */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Challenge: {lesson.challenge.title}
              </h2>
              <span className="text-xs font-semibold text-blue-700 dark:text-sky-400 tabular-nums">
                +{lesson.xp} XP
              </span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {lesson.challenge.prompt}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSolution((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[44px]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{showSolution ? 'Hide Solution' : 'Reveal Solution'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('editor')}
                className="lg:hidden ml-auto inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white min-h-[44px]"
              >
                <span>Open Editor</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {showHint && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
                <strong className="font-semibold">Hint: </strong>
                {lesson.challenge.hint}
              </div>
            )}

            {showSolution && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden">
                <pre className="p-3.5 text-xs font-mono text-slate-100 overflow-x-auto leading-relaxed">
                  {lesson.challenge.solutionCode}
                </pre>
                <div className="border-t border-slate-800 bg-slate-900 px-3 py-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleLoadSolution}
                    className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 min-h-[36px]"
                  >
                    Copy into Editor
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Zone: Code Editor, Controls, Output & Tests */}
        <div
          className={`lg:col-span-7 space-y-4 ${
            mobileTab === 'editor' ? 'block' : 'hidden lg:block'
          }`}
        >
          <PythonCodeEditor
            value={code}
            onChange={(next) => onCodeChange(lesson.id, next)}
            onRun={handleCheckSolution}
            label={`Python editor for ${lesson.title}`}
          />

          {/* Primary Action Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCheckSolution}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 active:scale-[0.98] transition-all min-h-[48px] whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Run & Verify Tests</span>
            </button>

            <button
              type="button"
              onClick={handleRunOnly}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[48px] whitespace-nowrap"
            >
              <Play className="h-4 w-4 shrink-0" />
              <span>Run Script</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[48px] whitespace-nowrap ml-auto"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset</span>
            </button>
          </div>

          {/* Output Console */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Terminal className="h-4 w-4 text-slate-500" />
                <span>Console Output</span>
              </div>
              {runOutput && (
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {runOutput.executionTimeMs} ms
                </span>
              )}
            </div>

            <div className="p-4 font-mono text-xs sm:text-sm min-h-[84px] bg-slate-50 dark:bg-slate-950/60">
              {!runOutput ? (
                <p className="text-slate-400 dark:text-slate-500">
                  Tap "Run & Verify Tests" to execute your Python code offline.
                </p>
              ) : runOutput.error ? (
                <div className="space-y-1.5 text-rose-700 dark:text-rose-400">
                  <div className="font-semibold">
                    {runOutput.error.line ? `Line ${runOutput.error.line} · ` : ''}
                    {runOutput.error.type}: {runOutput.error.message}
                  </div>
                  {runOutput.error.hint && (
                    <div className="text-xs text-slate-600 dark:text-slate-400 font-sans">
                      {runOutput.error.hint}
                    </div>
                  )}
                </div>
              ) : (
                <pre className="whitespace-pre-wrap text-slate-900 dark:text-slate-100">
                  {runOutput.stdout ? runOutput.stdout : '(program finished with no stdout)'}
                </pre>
              )}
            </div>
          </section>

          {/* Automated Test Matrix */}
          {testResults && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {passedAll ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                  )}
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {passedAll
                      ? `All ${testResults.length} tests passed — Progress saved offline`
                      : `${testResults.filter((t) => t.passed).length} of ${testResults.length} tests passed`}
                  </h3>
                </div>

                {passedAll && nextLesson && (
                  <button
                    type="button"
                    onClick={() => onSelectLesson(nextLesson)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[40px]"
                  >
                    <span>Next: {nextLesson.title}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {testResults.map((tr) => (
                  <div key={tr.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {tr.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          tr.passed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {tr.passed ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Passed</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Failed</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{tr.description}</p>
                    {!tr.passed && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs font-mono">
                        <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2 border border-slate-200 dark:border-slate-800">
                          <span className="block text-[10px] font-sans text-slate-400 mb-0.5">
                            Expected
                          </span>
                          <span className="whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                            {tr.expected}
                          </span>
                        </div>
                        <div className="rounded-lg bg-rose-50/70 dark:bg-rose-950/30 p-2 border border-rose-200 dark:border-rose-900">
                          <span className="block text-[10px] font-sans text-rose-500 mb-0.5">
                            Actual
                          </span>
                          <span className="whitespace-pre-wrap text-rose-800 dark:text-rose-300">
                            {tr.errorMessage || tr.actual}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
