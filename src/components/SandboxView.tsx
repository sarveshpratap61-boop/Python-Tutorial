import React, { useState } from 'react';
import { Play, Terminal, Trash2 } from 'lucide-react';
import { PythonRunResult, pyRepr, runPython } from '../engine/pythonInterpreter';
import { PythonCodeEditor } from './PythonCodeEditor';

interface SandboxViewProps {
  code: string;
  onChange: (nextCode: string) => void;
  onRecordRun: () => void;
}

const TEMPLATES: { label: string; code: string }[] = [
  {
    label: 'List Comprehension',
    code: '# Generate squares of even numbers\nevens = [x ** 2 for x in range(1, 15) if x % 2 == 0]\nprint("Even squares:", evens)\nprint("Sum:", sum(evens))\n',
  },
  {
    label: 'Word Counter',
    code: 'sentence = "python on android runs python fast"\ncounts = {}\nfor word in sentence.split():\n    counts[word] = counts.get(word, 0) + 1\n\nfor word, n in sorted(counts.items()):\n    print(f"{word}: {n}")\n',
  },
  {
    label: 'OOP Counter',
    code: 'class StepTracker:\n    def __init__(self, goal=8000):\n        self.goal = goal\n        self.steps = 0\n\n    def add(self, count):\n        self.steps += count\n        pct = (self.steps / self.goal) * 100\n        print(f"Steps: {self.steps}/{self.goal} ({pct:.1f}%)")\n\ntracker = StepTracker(5000)\ntracker.add(1850)\ntracker.add(2400)\n',
  },
  {
    label: 'Prime Sieve',
    code: 'def primes_up_to(limit):\n    primes = []\n    for n in range(2, limit + 1):\n        is_prime = True\n        for p in primes:\n            if p * p > n:\n                break\n            if n % p == 0:\n                is_prime = False\n                break\n        if is_prime:\n            primes.append(n)\n    return primes\n\nprint("Primes <= 40:", primes_up_to(40))\n',
  },
];

export const SandboxView: React.FC<SandboxViewProps> = ({ code, onChange, onRecordRun }) => {
  const [result, setResult] = useState<PythonRunResult | null>(null);

  const handleRun = () => {
    const res = runPython(code);
    setResult(res);
    onRecordRun();
  };

  const userVariables = result
    ? Object.entries(result.globals).filter(
        ([, val]) =>
          typeof val !== 'object' ||
          val === null ||
          Array.isArray(val) ||
          ('__type' in (val as Record<string, unknown>) &&
            !['builtin', 'module'].includes(String((val as { __type?: string }).__type)))
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Offline Python Sandbox
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Experiment freely with Python 3. Drafts are saved automatically to local device storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 active:scale-[0.98] transition-all min-h-[48px] whitespace-nowrap"
          >
            <Play className="h-4 w-4" />
            <span>Run Python</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChange('');
              setResult(null);
            }}
            aria-label="Clear sandbox"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-3 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[48px] min-w-[48px]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Starter Templates */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          Templates:
        </span>
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => {
              onChange(tpl.code);
              setResult(null);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <PythonCodeEditor
            value={code}
            onChange={onChange}
            onRun={handleRun}
            minHeightClass="min-h-[300px] sm:min-h-[380px]"
            label="Offline Python Sandbox Editor"
          />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Terminal className="h-4 w-4 text-slate-500" />
                <span>Output</span>
              </div>
              {result && (
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {result.executionTimeMs} ms
                </span>
              )}
            </div>
            <div className="p-4 font-mono text-xs sm:text-sm min-h-[160px] bg-slate-50 dark:bg-slate-950/60">
              {!result ? (
                <p className="text-slate-400 dark:text-slate-500">
                  Press "Run Python" (or Ctrl/Cmd + Enter) to see output.
                </p>
              ) : result.error ? (
                <div className="space-y-1.5 text-rose-700 dark:text-rose-400">
                  <div className="font-semibold">
                    {result.error.line ? `Line ${result.error.line} · ` : ''}
                    {result.error.type}: {result.error.message}
                  </div>
                  {result.error.hint && (
                    <div className="text-xs text-slate-600 dark:text-slate-400 font-sans">
                      {result.error.hint}
                    </div>
                  )}
                </div>
              ) : (
                <pre className="whitespace-pre-wrap text-slate-900 dark:text-slate-100">
                  {result.stdout || '(finished with no output)'}
                </pre>
              )}
            </div>
          </section>

          {userVariables.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
                Active Variables
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono">
                {userVariables.slice(0, 12).map(([name, val]) => (
                  <div key={name} className="py-2 flex items-baseline justify-between gap-3">
                    <span className="font-semibold text-blue-700 dark:text-sky-400">{name}</span>
                    <span className="text-slate-600 dark:text-slate-300 truncate max-w-[220px]">
                      {pyRepr(val as never)}
                    </span>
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
