import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Plus,
  FileCheck2,
  UploadCloud,
  Trash2,
  Download,
  ListPlus
} from 'lucide-react';
import { TestItem } from '../../types';
import confetti from 'canvas-confetti';

export interface DraftQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

interface TestViewProps {
  tests: TestItem[];
  isTeacher?: boolean;
  onBack: () => void;
  onSubmitTest: (testId: string, answers: Record<string, number>) => Promise<any>;
  onCreateTest: (payload: {
    title: string;
    subject?: string;
    durationMinutes?: number;
    questions: DraftQuestion[];
  }) => Promise<void>;
  onAddQuestions?: (testId: string, questions: DraftQuestion[]) => Promise<void>;
  onDeleteTest?: (testId: string) => Promise<void>;
}

function parseAnswerIndex(raw: string | number | undefined, optionCount: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(optionCount - 1, raw));
  }
  const s = String(raw || '').trim().toUpperCase();
  const letterMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
  if (s in letterMap) {
    return Math.min(optionCount - 1, letterMap[s]);
  }
  const num = Number(s);
  if (Number.isFinite(num)) {
    // Support 1-based (1..4) or 0-based (0..3)
    const idx = num >= 1 && num <= optionCount ? num - 1 : num;
    return Math.max(0, Math.min(optionCount - 1, idx));
  }
  return 0;
}

function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseBulkQuestions(rawText: string): { questions: DraftQuestion[]; error?: string } {
  const trimmed = rawText.trim();
  if (!trimmed) return { questions: [] };

  // 1. Try JSON array or { questions: [...] }
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.questions) ? parsed.questions : [];
      const valid: DraftQuestion[] = list
        .map((q: any) => {
          const opts = Array.isArray(q.options) ? q.options.map((o: any) => String(o).trim()).filter(Boolean) : [];
          return {
            question: String(q.question || '').trim(),
            options: opts,
            correctAnswer: parseAnswerIndex(q.correctAnswer ?? q.answer, opts.length),
            explanation: String(q.explanation || '').trim()
          };
        })
        .filter((q: DraftQuestion) => q.question && q.options.length >= 2);
      if (valid.length === 0) {
        return { questions: [], error: 'JSON parsed, but no valid questions with 2+ options were found.' };
      }
      return { questions: valid };
    } catch {
      return { questions: [], error: 'Invalid JSON format. Check brackets and quotes.' };
    }
  }

  // 2. Try Block Text format (Q: ... / A) ... / B) ... / Ans: A)
  if (/^(Q\d*[:.]|Question\s*\d*[:.])/im.test(trimmed)) {
    const blocks = trimmed.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
    const parsedBlocks: DraftQuestion[] = [];
    for (const block of blocks) {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      const qLine = lines[0].replace(/^(Q\d*[:.]|Question\s*\d*[:.])\s*/i, '').trim();
      const opts: string[] = [];
      let ansRaw = 'A';
      let explanation = '';
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        const optMatch = line.match(/^[A-Da-d][).:\-]\s*(.+)$/);
        const ansMatch = line.match(/^(Ans(?:wer)?|Correct)\s*[:\-]\s*(.+)$/i);
        const expMatch = line.match(/^(Exp(?:lanation)?)\s*[:\-]\s*(.+)$/i);
        if (ansMatch) {
          ansRaw = ansMatch[2].trim();
        } else if (expMatch) {
          explanation = expMatch[2].trim();
        } else if (optMatch) {
          opts.push(optMatch[1].trim());
        }
      }
      if (qLine && opts.length >= 2) {
        parsedBlocks.push({
          question: qLine,
          options: opts,
          correctAnswer: parseAnswerIndex(ansRaw, opts.length),
          explanation
        });
      }
    }
    if (parsedBlocks.length > 0) {
      return { questions: parsedBlocks };
    }
  }

  // 3. CSV format: question,optionA,optionB,optionC,optionD,correctAnswer,explanation
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const csvQuestions: DraftQuestion[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = parseCsvRow(lines[i]);
    if (i === 0 && cols[0].toLowerCase() === 'question') continue; // skip header row
    if (cols.length < 3) continue;
    const question = cols[0];
    const has4Opts = cols.length >= 6;
    const rawOpts = has4Opts ? [cols[1], cols[2], cols[3], cols[4]] : cols.slice(1, cols.length - 1);
    const options = rawOpts.map((o) => o.trim()).filter(Boolean);
    const ansCol = has4Opts ? cols[5] : cols[cols.length - 1];
    const explanation = has4Opts && cols[6] ? cols[6] : '';
    if (question && options.length >= 2) {
      csvQuestions.push({
        question,
        options,
        correctAnswer: parseAnswerIndex(ansCol, options.length),
        explanation
      });
    }
  }

  if (csvQuestions.length === 0) {
    return {
      questions: [],
      error: 'Could not parse questions. Use CSV (question,optA,optB,optC,optD,A), JSON, or Q:/A)/Ans: format.'
    };
  }
  return { questions: csvQuestions };
}

export const TestView: React.FC<TestViewProps> = ({
  tests,
  isTeacher = false,
  onBack,
  onSubmitTest,
  onCreateTest,
  onAddQuestions,
  onDeleteTest
}) => {
  const [selectedTestId, setSelectedTestId] = useState<string | null>(tests[0]?.id || null);
  const currentTest = tests.find((t) => t.id === selectedTestId) || tests[0] || null;

  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(15 * 60);
  const [result, setResult] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Teacher Create / Add Questions State
  const [composerMode, setComposerMode] = useState<'none' | 'new-test' | 'add-to-test'>('none');
  const [uploadTab, setUploadTab] = useState<'manual' | 'bulk'>('manual');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(15);

  // Manual Multi-Question Builder
  const [queuedQuestions, setQueuedQuestions] = useState<DraftQuestion[]>([]);
  const [questionText, setQuestionText] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [opt4, setOpt4] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [explanation, setExplanation] = useState('');

  // Bulk Upload State
  const [bulkText, setBulkText] = useState('');
  const [bulkFileName, setBulkFileName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (tests.length > 0 && !tests.some((t) => t.id === selectedTestId)) {
      setSelectedTestId(tests[0].id);
    }
  }, [tests, selectedTestId]);

  useEffect(() => {
    if (currentTest) {
      setTimeLeft((currentTest.durationMinutes || 15) * 60);
      setActiveQuestionIdx(0);
      setSelectedAnswers({});
      setResult(null);
    }
  }, [currentTest?.id]);

  useEffect(() => {
    if (!currentTest || result) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [currentTest?.id, result]);

  useEffect(() => {
    if (currentTest && !result && !isSubmitting && timeLeft === 0) {
      handleSubmit();
    }
  }, [timeLeft, currentTest?.id, result, isSubmitting]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleSelectOption = (qId: string, optIdx: number) => {
    if (result) return;
    setSelectedAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  };

  const handleSubmit = async () => {
    if (!currentTest || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await onSubmitTest(currentTest.id, selectedAnswers);
      setResult(res);
      if (res.percentage >= 60) {
        confetti({ particleCount: 80, spread: 80, origin: { y: 0.3 } });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setSelectedAnswers({});
    setResult(null);
    setActiveQuestionIdx(0);
    setTimeLeft((currentTest?.durationMinutes || 15) * 60);
  };

  const resetComposer = () => {
    setComposerMode('none');
    setTitle('');
    setSubject('');
    setDurationMinutes(15);
    setQueuedQuestions([]);
    setQuestionText('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setOpt4('');
    setCorrectIdx(0);
    setExplanation('');
    setBulkText('');
    setBulkFileName('');
    setFormError(null);
  };

  const buildCurrentDraftQuestion = (): DraftQuestion | null => {
    const options = [opt1.trim(), opt2.trim(), opt3.trim(), opt4.trim()].filter(Boolean);
    if (!questionText.trim() || options.length < 2) return null;
    return {
      question: questionText.trim(),
      options,
      correctAnswer: Math.min(correctIdx, options.length - 1),
      explanation: explanation.trim()
    };
  };

  const handleQueueManualQuestion = () => {
    setFormError(null);
    const draft = buildCurrentDraftQuestion();
    if (!draft) {
      setFormError('Enter the question and at least 2 options before adding.');
      return;
    }
    setQueuedQuestions((prev) => [...prev, draft]);
    setQuestionText('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setOpt4('');
    setCorrectIdx(0);
    setExplanation('');
  };

  const handleBulkFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkFileName(file.name);
    const text = await file.text();
    setBulkText(text);
  };

  const handleDownloadSampleCsv = () => {
    const sample =
      'question,optionA,optionB,optionC,optionD,correctAnswer,explanation\n' +
      '"What is the SI unit of force?","Joule","Newton","Watt","Pascal","B","Force is measured in Newtons (N)."\n' +
      '"Which planet is closest to the Sun?","Venus","Earth","Mercury","Mars","C","Mercury is the innermost planet."';
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'educare-questions-sample.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const parsedBulk = uploadTab === 'bulk' ? parseBulkQuestions(bulkText) : { questions: [] };

  const handleComposerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    let finalQuestions: DraftQuestion[] = [];
    if (uploadTab === 'manual') {
      const currentDraft = buildCurrentDraftQuestion();
      finalQuestions = currentDraft ? [...queuedQuestions, currentDraft] : [...queuedQuestions];
      if (finalQuestions.length === 0) {
        setFormError('Add at least one valid question with 2+ options.');
        return;
      }
    } else {
      if (parsedBulk.error) {
        setFormError(parsedBulk.error);
        return;
      }
      if (parsedBulk.questions.length === 0) {
        setFormError('Upload a CSV/JSON file or paste bulk questions first.');
        return;
      }
      finalQuestions = parsedBulk.questions;
    }

    setSaving(true);
    try {
      if (composerMode === 'add-to-test' && currentTest && onAddQuestions) {
        await onAddQuestions(currentTest.id, finalQuestions);
      } else {
        if (!title.trim()) {
          setFormError('Test title is required.');
          setSaving(false);
          return;
        }
        await onCreateTest({
          title: title.trim(),
          subject: subject.trim() || 'General',
          durationMinutes: Number(durationMinutes) || 15,
          questions: finalQuestions
        });
      }
      resetComposer();
    } finally {
      setSaving(false);
    }
  };

  const currentQ = currentTest?.questions?.[activeQuestionIdx];

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
              {currentTest ? currentTest.title : 'Tests & Assessments'}
            </h1>
            <span className="text-xs text-slate-400 font-medium">
              {currentTest ? `${currentTest.subject} · ${currentTest.questions?.length || 0} Qs` : 'Online Exam Portal'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!result && currentTest && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>{formatTimer(timeLeft)}</span>
            </div>
          )}
          {isTeacher && (
            <button
              onClick={() => {
                if (composerMode === 'new-test') {
                  resetComposer();
                } else {
                  setComposerMode('new-test');
                  setFormError(null);
                }
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              New Test
            </button>
          )}
        </div>
      </header>

      <div className="p-4 flex flex-col gap-4 max-w-lg mx-auto w-full pb-20">
        {/* Test Switcher & Teacher Quick Actions */}
        {tests.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {tests.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedTestId(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                  currentTest?.id === t.id
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {t.title} ({t.questions?.length || 0})
              </button>
            ))}
            {isTeacher && currentTest && onAddQuestions && (
              <button
                onClick={() => {
                  setComposerMode(composerMode === 'add-to-test' ? 'none' : 'add-to-test');
                  setFormError(null);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 flex items-center gap-1"
              >
                <ListPlus className="w-3.5 h-3.5" />
                Add Questions
              </button>
            )}
            {isTeacher && currentTest && onDeleteTest && (
              <button
                onClick={() => {
                  if (window.confirm(`Delete test "${currentTest.title}"?`)) {
                    onDeleteTest(currentTest.id);
                  }
                }}
                title="Delete test"
                className="p-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Teacher Manual + Bulk Question Uploader */}
        {composerMode !== 'none' && isTeacher && (
          <form onSubmit={handleComposerSubmit} className="p-4 rounded-3xl bg-purple-50/60 border border-purple-200 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800">
                {composerMode === 'add-to-test' ? `Add Questions to "${currentTest?.title}"` : 'Create New Test'}
              </h3>
              <div className="flex bg-white rounded-xl p-0.5 border border-purple-200 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => { setUploadTab('manual'); setFormError(null); }}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    uploadTab === 'manual' ? 'bg-purple-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => { setUploadTab('bulk'); setFormError(null); }}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    uploadTab === 'bulk' ? 'bg-purple-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Bulk Upload
                </button>
              </div>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {formError}
              </div>
            )}

            {composerMode === 'new-test' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Test Title *"
                  className="sm:col-span-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                  required
                />
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  placeholder="Mins"
                  title="Duration in minutes"
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                />
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject (e.g. Science)"
                  className="sm:col-span-3 px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                />
              </div>
            )}

            {uploadTab === 'manual' ? (
              <div className="flex flex-col gap-2">
                {queuedQuestions.length > 0 && (
                  <div className="p-2.5 rounded-2xl bg-white border border-purple-200 flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold text-purple-700">
                      Queued Questions ({queuedQuestions.length})
                    </span>
                    {queuedQuestions.map((q, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                        <span className="truncate font-medium">
                          {idx + 1}. {q.question}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQueuedQuestions((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:text-rose-700 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder={`Question ${queuedQuestions.length + 1} *`}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" value={opt1} onChange={(e) => setOpt1(e.target.value)} placeholder="Option A *" className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" />
                  <input type="text" value={opt2} onChange={(e) => setOpt2(e.target.value)} placeholder="Option B *" className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" />
                  <input type="text" value={opt3} onChange={(e) => setOpt3(e.target.value)} placeholder="Option C" className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" />
                  <input type="text" value={opt4} onChange={(e) => setOpt4(e.target.value)} placeholder="Option D" className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={correctIdx}
                    onChange={(e) => setCorrectIdx(Number(e.target.value))}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value={0}>Correct: Option A</option>
                    <option value={1}>Correct: Option B</option>
                    <option value={2}>Correct: Option C</option>
                    <option value={3}>Correct: Option D</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleQueueManualQuestion}
                    className="px-3 py-2 bg-white border border-purple-300 text-purple-700 hover:bg-purple-100 rounded-xl text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Another Question
                  </button>
                </div>
                <input
                  type="text"
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Explanation (optional)"
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Upload CSV / JSON / TXT or paste below
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    Sample CSV
                  </button>
                </div>

                <label className="p-3 rounded-2xl bg-white border-2 border-dashed border-purple-300 hover:border-purple-500 cursor-pointer flex items-center justify-center gap-2 text-xs font-bold text-slate-700">
                  <UploadCloud className="w-5 h-5 text-purple-600" />
                  <span>{bulkFileName || 'Choose .csv, .json, or .txt file'}</span>
                  <input
                    type="file"
                    accept=".csv,.json,.txt,text/csv,application/json,text/plain"
                    onChange={handleBulkFileChange}
                    className="hidden"
                  />
                </label>

                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={5}
                  placeholder={
                    'Paste CSV, JSON, or Q/A blocks:\n' +
                    'Q: What is H2O?\nA) Water\nB) Oxygen\nC) Hydrogen\nD) Salt\nAns: A'
                  }
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                />

                {bulkText.trim() && (
                  <div className={`px-3 py-2 rounded-xl text-xs font-bold ${
                    parsedBulk.error
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}>
                    {parsedBulk.error
                      ? parsedBulk.error
                      : `Ready to upload ${parsedBulk.questions.length} parsed question(s)!`}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={resetComposer} className="px-3 py-1.5 text-xs font-semibold text-slate-500">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : composerMode === 'add-to-test'
                  ? 'Upload Questions'
                  : 'Save Test'}
              </button>
            </div>
          </form>
        )}

        {!currentTest ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <FileCheck2 className="w-9 h-9 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No tests available</p>
            <p className="text-xs text-slate-400">
              {isTeacher ? 'Tap "New Test" above to upload questions manually or in bulk.' : 'No tests published yet.'}
            </p>
          </div>
        ) : result ? (
          <div className="flex flex-col gap-5 animate-in zoom-in-95 duration-200">
            <div className="p-6 rounded-3xl bg-[#DDF6E8] border border-emerald-200 text-center flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center text-2xl font-black shadow-md">
                {result.percentage}%
              </div>
              <h2 className="text-xl font-extrabold text-emerald-950 mt-1">
                {result.percentage >= 75 ? 'Outstanding Performance!' : 'Assessment Completed'}
              </h2>
              <p className="text-xs text-emerald-800 font-medium">
                You scored {result.score} out of {result.totalMarks} marks.
              </p>
              <button
                onClick={handleReset}
                className="mt-2 flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white hover:bg-slate-50 text-emerald-800 text-xs font-bold shadow-xs transition-all border border-emerald-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake Assessment
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {result.review.map((item: any, idx: number) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-3xl border flex flex-col gap-2 ${
                    item.isCorrect
                      ? 'bg-emerald-50/50 border-emerald-200'
                      : 'bg-rose-50/50 border-rose-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">
                      Q{idx + 1}. {item.question}
                    </span>
                    {item.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : currentQ ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Question {activeQuestionIdx + 1} of {currentTest.questions.length}</span>
              <span>{Math.round(((activeQuestionIdx + 1) / currentTest.questions.length) * 100)}% Completed</span>
            </div>

            <div className="p-5 rounded-3xl bg-slate-50 border border-slate-200/80 flex flex-col gap-4">
              <h3 className="font-bold text-slate-900 text-base leading-snug">
                {currentQ.question}
              </h3>

              <div className="flex flex-col gap-2.5">
                {currentQ.options.map((opt, optIdx) => {
                  const isSelected = selectedAnswers[currentQ.id] === optIdx;
                  return (
                    <label
                      key={optIdx}
                      onClick={() => handleSelectOption(currentQ.id, optIdx)}
                      className={`flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer transition-all border ${
                        isSelected
                          ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-300/40 text-purple-950 font-semibold'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name={currentQ.id}
                        checked={isSelected}
                        onChange={() => {}}
                        className="w-4 h-4 text-purple-600 focus:ring-purple-400"
                      />
                      <span className="text-sm leading-snug">{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setActiveQuestionIdx(Math.max(0, activeQuestionIdx - 1))}
                disabled={activeQuestionIdx === 0}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold text-slate-700"
              >
                Previous
              </button>

              {activeQuestionIdx < currentTest.questions.length - 1 ? (
                <button
                  onClick={() => setActiveQuestionIdx(activeQuestionIdx + 1)}
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white shadow-xs"
                >
                  Next Question
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-xs font-bold text-white shadow-xs"
                >
                  {isSubmitting ? 'Evaluating...' : 'Submit Test'}
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
