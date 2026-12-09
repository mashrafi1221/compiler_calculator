import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {AlertCircle, Check, CheckCircle2, Copy, Delete, Download, Play, RotateCcw} from 'lucide-react';
import {evaluateExpression, type EvaluationResult} from './compiler/calculator';
import {
  CALC_L_SOURCE,
  CALC_Y_SOURCE,
  COMPILE_COMMANDS,
  SAMPLE_CASES,
} from './compiler/specifications';
import {ParseTreeSvg} from './components/ParseTreeSvg';

interface HistoryItem {
  id: string;
  input: string;
  output: string;
  isError: boolean;
}

const HISTORY_STORAGE_KEY = 'lex-yacc-calc-history-v1';

const KEYPAD_ROWS: Array<Array<{label: string; value: string; kind: 'digit' | 'op' | 'action'}>> = [
  [
    {label: '7', value: '7', kind: 'digit'},
    {label: '8', value: '8', kind: 'digit'},
    {label: '9', value: '9', kind: 'digit'},
    {label: '÷', value: '/', kind: 'op'},
  ],
  [
    {label: '4', value: '4', kind: 'digit'},
    {label: '5', value: '5', kind: 'digit'},
    {label: '6', value: '6', kind: 'digit'},
    {label: '×', value: '*', kind: 'op'},
  ],
  [
    {label: '1', value: '1', kind: 'digit'},
    {label: '2', value: '2', kind: 'digit'},
    {label: '3', value: '3', kind: 'digit'},
    {label: '−', value: '-', kind: 'op'},
  ],
  [
    {label: '0', value: '0', kind: 'digit'},
    {label: '(', value: '(', kind: 'op'},
    {label: ')', value: ')', kind: 'op'},
    {label: '+', value: '+', kind: 'op'},
  ],
];

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [expression, setExpression] = useState('3+4*2');
  const [submittedExpr, setSubmittedExpr] = useState('3+4*2');
  const [yaccView, setYaccView] = useState<'tree' | 'steps'>('tree');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as HistoryItem[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [
      {id: 'init-1', input: '3+4*2', output: '11', isError: false},
      {id: 'init-2', input: '(2+3)*4', output: '20', isError: false},
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage write errors
    }
  }, [history]);

  const evaluation: EvaluationResult = useMemo(
    () => evaluateExpression(submittedExpr),
    [submittedExpr],
  );

  function recordAndEvaluate(nextExpr: string) {
    setExpression(nextExpr);
    setSubmittedExpr(nextExpr);
    const res = evaluateExpression(nextExpr);
    const trimmed = nextExpr.trim();
    if (!trimmed) return;

    const output = res.ok ? String(res.result) : res.message;
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.input !== trimmed);
      return [
        {
          id: `${Date.now()}`,
          input: trimmed,
          output,
          isError: !res.ok,
        },
        ...filtered,
      ].slice(0, 8);
    });
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    recordAndEvaluate(expression);
  }

  function handleKeypadAppend(char: string) {
    setExpression((prev) => prev + char);
  }

  function handleBackspace() {
    setExpression((prev) => prev.slice(0, -1));
  }

  function handleClear() {
    setExpression('');
  }

  function handleCopy(id: string, text: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    });
  }

  function handleDownloadSources() {
    downloadTextFile('calc.l', CALC_L_SOURCE);
    window.setTimeout(() => downloadTextFile('calc.y', CALC_Y_SOURCE), 180);
  }

  const phaseLabel = !evaluation.ok
    ? evaluation.phase === 'lex'
      ? 'Lex Error (calc.l)'
      : evaluation.phase === 'semantic'
        ? 'Semantic Error (calc.y)'
        : 'Yacc Syntax Error (calc.y)'
    : 'Evaluated';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar: Strict 3-zone contract */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#calculator"
            className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            Lex &amp; Yacc Calculator
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]">
            <a
              href="#calculator"
              className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Calculator
            </a>
            <a
              href="#pipeline"
              className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pipeline
            </a>
            <a
              href="#source"
              className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Source Files
            </a>
            <a
              href="#samples"
              className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Samples
            </a>
          </nav>

          <button
            type="button"
            onClick={handleDownloadSources}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E293B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download Source
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-6 py-8 md:py-10 space-y-12">
        {/* Title & Quiet Context Line */}
        <section id="calculator" className="space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B]">
              <span>CSE 3527 Compiler Design</span>
              <span aria-hidden="true">·</span>
              <span>Lex (calc.l)</span>
              <span aria-hidden="true">·</span>
              <span>Yacc (calc.y)</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0F172A] text-balance">
              Arithmetic Expression Calculator
            </h1>
            <p className="max-w-2xl text-sm md:text-[15px] leading-relaxed text-[#475569]">
              Type an integer expression or use the keypad to inspect how{' '}
              <code className="font-mono text-[#0F172A]">yylex()</code> tokenizes input and{' '}
              <code className="font-mono text-[#0F172A]">yyparse()</code> evaluates it with operator precedence.
            </p>
          </div>

          {/* Two-Zone Sandbox Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Zone (~60%): Expression Bar + Output + Compiler Pipeline */}
            <div className="lg:col-span-7 space-y-6">
              {/* Input & Output Surface */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 md:p-6 space-y-5">
                <form onSubmit={handleFormSubmit} className="space-y-3">
                  <label
                    htmlFor="expr-input"
                    className="block text-xs font-semibold text-[#475569]"
                  >
                    Expression Input
                  </label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      id="expr-input"
                      type="text"
                      value={expression}
                      onChange={(e) => setExpression(e.target.value)}
                      placeholder="e.g. 3+4*2"
                      spellCheck={false}
                      autoComplete="off"
                      className="flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 font-mono text-lg font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Evaluate
                    </button>
                  </div>
                </form>

                {/* Sample Quick Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-[#64748B] mr-1">Try sample:</span>
                  {SAMPLE_CASES.map((sample) => {
                    const active = submittedExpr === sample.input;
                    return (
                      <button
                        key={sample.input}
                        type="button"
                        onClick={() => recordAndEvaluate(sample.input)}
                        className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'border-[#0284C7] bg-[#F0F9FF] text-[#0369A1] font-semibold'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#CBD5E1] hover:bg-white'
                        }`}
                      >
                        {sample.input}
                      </button>
                    );
                  })}
                </div>

                <hr className="border-[#E2E8F0]" />

                {/* Evaluation Output */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      {evaluation.ok ? (
                        <span className="inline-flex items-center gap-1.5 text-[#059669]">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{phaseLabel}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[#DC2626]">
                          <AlertCircle className="h-4 w-4" aria-hidden="true" />
                          <span>{phaseLabel}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {evaluation.ok
                        ? `Evaluated "${evaluation.input.trim()}" using ${evaluation.tokens.length} tokens and ${evaluation.steps.length} reductions.`
                        : evaluation.detail}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <div className="text-xs text-[#64748B]">Output</div>
                    <div
                      className={`font-mono text-2xl md:text-3xl font-semibold tabular-nums ${
                        evaluation.ok ? 'text-[#0F172A]' : 'text-[#DC2626] text-lg md:text-xl'
                      }`}
                    >
                      {evaluation.ok ? evaluation.result : evaluation.message}
                    </div>
                  </div>
                </div>
              </div>

              {/* Compiler Pipeline Stage */}
              <div id="pipeline" className="rounded-xl border border-[#E2E8F0] bg-white p-5 md:p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F172A]">
                      Compiler Pipeline Trace
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Input → Lex (calc.l) → Tokens → Yacc (calc.y) → Output
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
                    <button
                      type="button"
                      onClick={() => setYaccView('tree')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        yaccView === 'tree'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Parse Tree
                    </button>
                    <button
                      type="button"
                      onClick={() => setYaccView('steps')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        yaccView === 'steps'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Semantic Steps
                    </button>
                  </div>
                </div>

                {/* Phase 1: Lex Tokens */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#334155]">
                      1. Lex Tokens from yylex()
                    </span>
                    <span className="font-mono text-[#64748B]">
                      {evaluation.tokens.length} token{evaluation.tokens.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {evaluation.tokens.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                          <tr>
                            <th className="px-3 py-2 font-medium">#</th>
                            <th className="px-3 py-2 font-medium">Lexeme</th>
                            <th className="px-3 py-2 font-medium">Token</th>
                            <th className="px-3 py-2 font-medium">yylval</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] font-mono">
                          {evaluation.tokens.map((tok) => (
                            <tr key={tok.index} className="text-[#0F172A]">
                              <td className="px-3 py-2 text-[#64748B]">{tok.index + 1}</td>
                              <td className="px-3 py-2 font-semibold">{tok.lexeme}</td>
                              <td className="px-3 py-2 text-[#0284C7]">
                                {tok.kind === 'NUMBER' ? 'NUMBER' : `'${tok.kind}'`}
                              </td>
                              <td className="px-3 py-2 text-[#475569]">
                                {tok.yylval !== null ? tok.yylval : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B] py-2">No tokens recognized.</p>
                  )}
                </div>

                <hr className="border-[#E2E8F0]" />

                {/* Phase 2: Yacc Parse Tree or Semantic Steps */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#334155]">
                      2. Yacc Evaluation in yyparse()
                    </span>
                    <span className="font-mono text-[#64748B]">
                      {evaluation.ok ? `${evaluation.steps.length} reductions` : 'Halted on error'}
                    </span>
                  </div>

                  {evaluation.ok ? (
                    yaccView === 'tree' ? (
                      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                        <ParseTreeSvg ast={evaluation.ast} />
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                            <tr>
                              <th className="px-3 py-2 font-medium">Step</th>
                              <th className="px-3 py-2 font-medium">Grammar Rule</th>
                              <th className="px-3 py-2 font-medium">Semantic Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0] font-mono">
                            {evaluation.steps.map((step) => (
                              <tr key={step.step} className="text-[#0F172A]">
                                <td className="px-3 py-2 text-[#64748B]">{step.step}</td>
                                <td className="px-3 py-2 text-[#0284C7]">{step.rule}</td>
                                <td className="px-3 py-2 text-[#334155]">{step.semanticAction}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )
                  ) : (
                    <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] space-y-1">
                      <div className="font-semibold font-mono">{evaluation.message}</div>
                      <div>{evaluation.detail}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Zone (~40%): Tactile Keypad & History */}
            <div className="lg:col-span-5 space-y-6">
              {/* Keypad */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 md:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[#0F172A]">Keypad</h2>
                  <span className="text-xs text-[#64748B]">Integer arithmetic</span>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {KEYPAD_ROWS.flat().map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => handleKeypadAppend(btn.value)}
                      className={`h-12 rounded-lg border font-mono text-base font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] ${
                        btn.kind === 'op'
                          ? 'border-[#E2E8F0] bg-[#F1F5F9] text-[#0284C7] hover:bg-[#E2E8F0]'
                          : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handleClear}
                    className="h-12 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleBackspace}
                    aria-label="Backspace"
                    className="h-12 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    <Delete className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => recordAndEvaluate(expression)}
                    className="col-span-2 h-12 rounded-lg bg-[#0F172A] font-mono text-base font-semibold text-white hover:bg-[#1E293B] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
                  >
                    = Evaluate
                  </button>
                </div>

                <div className="pt-1 text-xs text-[#64748B] space-y-1">
                  <div className="font-medium text-[#475569]">Precedence &amp; Associativity</div>
                  <div className="font-mono text-[11px] leading-relaxed">
                    1. %right UMINUS &nbsp;·&nbsp; 2. %left &apos;*&apos; &apos;/&apos; &nbsp;·&nbsp; 3. %left &apos;+&apos; &apos;-&apos;
                  </div>
                </div>
              </div>

              {/* Recent History */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 md:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[#0F172A]">Recent Evaluations</h2>
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistory([])}
                      className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Clear
                    </button>
                  )}
                </div>

                {history.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-2">
                    Evaluate an expression to save it here.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E2E8F0]">
                    {history.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setExpression(item.input);
                            setSubmittedExpr(item.input);
                          }}
                          className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[#F8FAFC] px-2 -mx-2 rounded-md transition-colors cursor-pointer"
                        >
                          <span className="font-mono text-xs font-medium text-[#0F172A] truncate">
                            {item.input}
                          </span>
                          <span
                            className={`font-mono text-xs tabular-nums shrink-0 ${
                              item.isError ? 'text-[#DC2626]' : 'text-[#0284C7] font-semibold'
                            }`}
                          >
                            {item.output}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Source Specifications & Build Commands */}
        <section id="source" className="space-y-6 pt-2">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
              Lex &amp; Yacc Source Specifications
            </h2>
            <p className="text-sm text-[#475569]">
              Reference C specifications for the scanner (<code className="font-mono">calc.l</code>),
              parser (<code className="font-mono">calc.y</code>), and GCC build steps.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* calc.l */}
            <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                <div className="text-xs font-semibold text-[#0F172A]">
                  calc.l <span className="font-normal text-[#64748B]">· Lex Scanner</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('calc.l', CALC_L_SOURCE)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedId === 'calc.l' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="flex-1 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#1E293B]">
                <code>{CALC_L_SOURCE}</code>
              </pre>
            </div>

            {/* calc.y */}
            <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                <div className="text-xs font-semibold text-[#0F172A]">
                  calc.y <span className="font-normal text-[#64748B]">· Yacc Parser</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('calc.y', CALC_Y_SOURCE)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedId === 'calc.y' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="flex-1 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#1E293B]">
                <code>{CALC_Y_SOURCE}</code>
              </pre>
            </div>
          </div>

          {/* Compilation & Execution */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <span className="text-xs font-semibold text-[#0F172A]">
                Compilation &amp; Execution (Linux / GCC)
              </span>
              <button
                type="button"
                onClick={() => handleCopy('compile', COMPILE_COMMANDS)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedId === 'compile' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#1E293B]">
              <code>{COMPILE_COMMANDS}</code>
            </pre>
          </div>
        </section>

        {/* Sample Input / Output Verification Table */}
        <section id="samples" className="space-y-4 pb-8">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
              Sample Input &amp; Output Cases
            </h2>
            <p className="text-sm text-[#475569]">
              Click any case to load and run it through the calculator above.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                <tr>
                  <th className="px-4 py-3">Input</th>
                  <th className="px-4 py-3">Expected Output</th>
                  <th className="px-4 py-3">Behavior Tested</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {SAMPLE_CASES.map((row) => (
                  <tr key={row.input} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0F172A]">
                      {row.input}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#334155]">
                      {row.expected}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{row.note}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          recordAndEvaluate(row.input);
                          window.scrollTo({top: 0, behavior: 'smooth'});
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#0284C7] hover:text-[#0284C7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3 w-3" aria-hidden="true" />
                        Run
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
