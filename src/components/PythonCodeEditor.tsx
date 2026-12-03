import React, { useRef, useState } from 'react';
import { CornerDownLeft, RotateCcw } from 'lucide-react';

interface PythonCodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  onRun?: () => void;
  minHeightClass?: string;
  label?: string;
}

const QUICK_KEYS: { label: string; insert: string; cursorOffset?: number }[] = [
  { label: 'Tab', insert: '    ' },
  { label: ':', insert: ':' },
  { label: '( )', insert: '()', cursorOffset: -1 },
  { label: '[ ]', insert: '[]', cursorOffset: -1 },
  { label: '" "', insert: '""', cursorOffset: -1 },
  { label: '=', insert: ' = ' },
  { label: '+', insert: ' + ' },
  { label: '#', insert: '# ' },
  { label: '_', insert: '_' },
];

export const PythonCodeEditor: React.FC<PythonCodeEditorProps> = ({
  value,
  onChange,
  onRun,
  minHeightClass = 'min-h-[240px] sm:min-h-[300px]',
  label = 'Python code editor',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  const lineCount = Math.max(1, value.split('\n').length);

  const pushHistory = (prev: string) => {
    setHistory((h) => [...h.slice(-24), prev]);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    onChange(last);
  };

  const insertText = (snippet: string, cursorOffset = 0) => {
    const el = textareaRef.current;
    if (!el) {
      pushHistory(value);
      onChange(value + snippet);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    pushHistory(value);
    const next = value.slice(0, start) + snippet + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length + cursorOffset;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && onRun) {
      e.preventDefault();
      onRun();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      insertText('    ');
      return;
    }

    if (e.key === 'Enter') {
      const start = el.selectionStart;
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const currentLine = value.slice(lineStart, start);
      const indentMatch = currentLine.match(/^(\s*)/);
      let indent = indentMatch ? indentMatch[1] : '';
      if (currentLine.trimEnd().endsWith(':')) {
        indent += '    ';
      }
      if (indent.length > 0) {
        e.preventDefault();
        insertText('\n' + indent);
      }
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
      {/* Mobile-friendly quick Python symbol bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-800 bg-slate-900 px-2.5 py-2">
        {QUICK_KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => insertText(k.insert, k.cursorOffset ?? 0)}
            className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-slate-800 text-xs font-mono font-medium text-slate-200 hover:bg-slate-700 active:scale-95 transition-transform whitespace-nowrap shrink-0"
          >
            {k.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            const el = textareaRef.current;
            if (!el) return;
            const start = el.selectionStart;
            const lineStart = value.lastIndexOf('\n', start - 1) + 1;
            const currentLine = value.slice(lineStart, start);
            const indentMatch = currentLine.match(/^(\s*)/);
            let indent = indentMatch ? indentMatch[1] : '';
            if (currentLine.trimEnd().endsWith(':')) indent += '    ';
            insertText('\n' + indent);
          }}
          aria-label="Insert indented newline"
          className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-slate-800 text-xs font-mono text-slate-200 hover:bg-slate-700 active:scale-95 transition-transform inline-flex items-center justify-center shrink-0"
        >
          <CornerDownLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0}
          aria-label="Undo edit"
          className="ml-auto min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-slate-800 text-xs text-slate-300 hover:bg-slate-700 disabled:opacity-40 inline-flex items-center justify-center shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Line-numbered editor area */}
      <div className={`relative flex ${minHeightClass}`}>
        <div
          aria-hidden="true"
          className="select-none border-r border-slate-800/80 bg-slate-900/50 py-3.5 px-2.5 text-right font-mono text-xs leading-6 text-slate-500 tabular-nums"
        >
          {Array.from({ length: lineCount }, (_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        <textarea
          ref={textareaRef}
          aria-label={label}
          value={value}
          onChange={(e) => {
            pushHistory(value);
            onChange(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          className="code-input w-full flex-1 resize-y bg-transparent p-3.5 font-mono text-[13px] sm:text-sm leading-6 text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
      </div>
    </div>
  );
};
