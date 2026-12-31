import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Send, HelpCircle } from 'lucide-react';
import { DoubtItem } from '../../types';

interface TeacherDoubtsViewProps {
  doubts: DoubtItem[];
  onBack: () => void;
  onAnswerDoubt: (id: string, answer: string) => Promise<void>;
}

export const TeacherDoubtsView: React.FC<TeacherDoubtsViewProps> = ({
  doubts,
  onBack,
  onAnswerDoubt
}) => {
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAnswer = async (id: string) => {
    if (!answerText.trim()) return;
    setSaving(true);
    try {
      await onAnswerDoubt(id, answerText.trim());
      setAnsweringId(null);
      setAnswerText('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-slate-100 flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Go back"
          className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>

        <div className="flex flex-col">
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Student Doubts
          </h1>
          <span className="text-xs text-slate-400 font-medium">
            Faculty Q&A Resolution Queue
          </span>
        </div>
      </header>

      <div className="p-4 flex flex-col gap-3.5 max-w-lg mx-auto w-full pb-20">
        {doubts.length === 0 ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <HelpCircle className="w-9 h-9 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No student doubts yet</p>
            <p className="text-xs text-slate-400">Questions submitted by students will appear here.</p>
          </div>
        ) : (
          doubts.map((dbt) => (
            <div
              key={dbt.id}
              className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                  {dbt.subject}
                </span>
                {dbt.status === 'resolved' ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Resolved
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                    <Clock className="w-3.5 h-3.5" />
                    Pending
                  </span>
                )}
              </div>

              <p className="text-sm font-bold text-slate-900 leading-snug">
                {dbt.question}
              </p>
              <span className="text-[11px] text-slate-400">Asked: {dbt.askedAt}</span>

              {dbt.answer ? (
                <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200/70 text-xs text-emerald-950">
                  <strong className="block text-emerald-700 mb-0.5">
                    Answer by {dbt.answeredBy || 'Faculty'}:
                  </strong>
                  {dbt.answer}
                </div>
              ) : answeringId === dbt.id ? (
                <div className="flex flex-col gap-2 pt-1">
                  <textarea
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="Write official faculty explanation..."
                    rows={3}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => {
                        setAnsweringId(null);
                        setAnswerText('');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-500"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleAnswer(dbt.id)}
                      disabled={saving || !answerText.trim()}
                      className="flex items-center gap-1 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {saving ? 'Posting...' : 'Post Answer'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setAnsweringId(dbt.id)}
                  className="self-start px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                >
                  Answer Doubt
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
