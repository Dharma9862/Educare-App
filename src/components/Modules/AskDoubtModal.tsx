import React, { useState } from 'react';
import { X, Sparkles, Send, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';

interface AskDoubtModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAskDoubt: (question: string, subject?: string) => Promise<any>;
}

export const AskDoubtModal: React.FC<AskDoubtModalProps> = ({
  isOpen,
  onClose,
  onAskDoubt
}) => {
  const [question, setQuestion] = useState('');
  const [subject, setSubject] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedDoubt, setSubmittedDoubt] = useState<any>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setIsSubmitting(true);
    setAiNotice(null);
    try {
      const res = await onAskDoubt(question.trim(), subject.trim() || 'General');
      setSubmittedDoubt(res.doubt);
      if (res.aiNotice) setAiNotice(res.aiNotice);
      if (res.doubt?.answer) {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.4 } });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setQuestion('');
    setSubmittedDoubt(null);
    setAiNotice(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs transition-opacity animate-in fade-in">
      <div
        className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 max-h-[90vh] overflow-y-auto animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4 fill-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Ask AI Doubt Solver
              </h2>
              <span className="text-xs text-slate-400 font-medium">
                Instant AI-powered academic help
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedDoubt ? (
          <div className="flex flex-col gap-3 py-1">
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-purple-700">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {submittedDoubt.answer ? 'Answered by AI' : 'Submitted to Faculty'}
                </span>
                {submittedDoubt.answeredBy && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px]">
                    {submittedDoubt.answeredBy}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-purple-100 font-semibold">
                Q: {submittedDoubt.question}
              </p>

              {submittedDoubt.answer && (
                <div className="text-xs text-slate-800 bg-white p-3.5 rounded-xl border border-emerald-200 leading-relaxed whitespace-pre-wrap text-justify">
                  {submittedDoubt.answer}
                </div>
              )}

              {aiNotice && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-medium">
                  {aiNotice}
                </p>
              )}

              <span className="text-[11px] text-slate-500">
                Subject: {submittedDoubt.subject} · Status: {submittedDoubt.status}
              </span>
            </div>

            <div className="flex gap-2 justify-end mt-1">
              <button
                onClick={handleReset}
                className="px-4 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100"
              >
                Ask Another
              </button>
              <button
                onClick={onClose}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Mathematics, Physics, Pedagogy..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Type your doubt or question *
              </label>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Describe your question clearly..."
                rows={4}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white leading-relaxed"
                autoFocus
                required
              />
            </div>

            <div className="flex gap-2 justify-end mt-1 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !question.trim()}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                {isSubmitting ? 'Thinking...' : 'Ask Doubt'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
