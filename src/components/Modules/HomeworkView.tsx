import React, { useState } from 'react';
import { ArrowLeft, Clock, CheckCircle2, UploadCloud, Award, Plus, ClipboardList } from 'lucide-react';
import { HomeworkItem } from '../../types';
import confetti from 'canvas-confetti';

interface HomeworkViewProps {
  homework: HomeworkItem[];
  isTeacher?: boolean;
  onBack: () => void;
  onSubmitHomework: (id: string, notes?: string) => Promise<any>;
  onGradeHomework?: (id: string, grade: string, feedback?: string) => Promise<any>;
  onCreateHomework: (payload: { title: string; subject?: string; dueDate?: string; description?: string }) => Promise<void>;
}

export const HomeworkView: React.FC<HomeworkViewProps> = ({
  homework,
  isTeacher = false,
  onBack,
  onSubmitHomework,
  onGradeHomework,
  onCreateHomework
}) => {
  const [activeSubmitModal, setActiveSubmitModal] = useState<HomeworkItem | null>(null);
  const [activeGradeModal, setActiveGradeModal] = useState<HomeworkItem | null>(null);
  const [gradeVal, setGradeVal] = useState('A+');
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [submissionNotes, setSubmissionNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleConfirmSubmit = async () => {
    if (!activeSubmitModal) return;
    setIsSubmitting(true);
    try {
      await onSubmitHomework(activeSubmitModal.id, submissionNotes);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.4 } });
      setActiveSubmitModal(null);
      setSubmissionNotes('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreateHomework({
        title: title.trim(),
        subject: subject.trim() || 'General',
        dueDate: dueDate.trim() || undefined,
        description: description.trim()
      });
      setTitle('');
      setSubject('');
      setDueDate('');
      setDescription('');
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>

          <div className="flex flex-col">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Homework & Tasks
            </h1>
            <span className="text-xs text-slate-400 font-medium">
              Assignments & Submissions
            </span>
          </div>
        </div>

        {isTeacher && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            Assign
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-4 max-w-lg mx-auto w-full pb-20">
        {showAdd && (
          <form onSubmit={handleCreate} className="p-4 rounded-3xl bg-purple-50/50 border border-purple-200 flex flex-col gap-2.5">
            <h3 className="text-sm font-bold text-slate-800">Assign New Homework</h3>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Assignment Title *"
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
              />
              <input
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                placeholder="Due Date"
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Instructions..."
              rows={3}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs font-semibold text-slate-500">Cancel</button>
              <button type="submit" disabled={saving || !title.trim()} className="px-4 py-1.5 bg-purple-600 text-white text-xs font-bold rounded-xl">
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        )}

        {homework.length === 0 ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <ClipboardList className="w-9 h-9 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No homework assigned yet</p>
            <p className="text-xs text-slate-400">Tap "Assign" above to create an assignment.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {homework.map((hw) => (
              <div
                key={hw.id}
                className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3 hover:border-purple-300 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        {hw.subject}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        Due: {hw.dueDate}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-[15px] mt-1.5 leading-snug">
                      {hw.title}
                    </h3>
                  </div>

                  {hw.status === 'graded' ? (
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-purple-100 text-purple-800 text-xs font-black shrink-0">
                      <Award className="w-4 h-4 text-purple-600" />
                      <span>Grade {hw.grade}</span>
                    </div>
                  ) : hw.status === 'submitted' ? (
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Submitted</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-700 text-xs font-bold shrink-0">
                      <Clock className="w-4 h-4 text-amber-600" />
                      <span>Pending</span>
                    </div>
                  )}
                </div>

                {hw.description && (
                  <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    {hw.description}
                  </p>
                )}

                {hw.feedback && (
                  <div className="text-xs text-purple-900 bg-purple-50/80 p-3 rounded-2xl border border-purple-200/50">
                    <strong className="block text-purple-700 font-bold mb-0.5">Submission Notes:</strong>
                    {hw.feedback}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-400">Assigned: {hw.assignedDate}</span>
                  {!isTeacher && hw.status === 'pending' && (
                    <button
                      onClick={() => setActiveSubmitModal(hw)}
                      className="flex items-center gap-1 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all shadow-xs"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      Submit Solution
                    </button>
                  )}
                  {isTeacher && hw.status === 'submitted' && onGradeHomework && (
                    <button
                      onClick={() => setActiveGradeModal(hw)}
                      className="flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-xs"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Grade Submission
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {activeSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4">
            <h3 className="font-bold text-slate-900 text-base">
              Submit Solution: {activeSubmitModal.title}
            </h3>
            <textarea
              value={submissionNotes}
              onChange={(e) => setSubmissionNotes(e.target.value)}
              placeholder="Write your solution or summary..."
              rows={4}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
            />
            <div className="flex gap-2 justify-end mt-2">
              <button
                onClick={() => setActiveSubmitModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSubmit}
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs"
              >
                {isSubmitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
      {activeGradeModal && onGradeHomework && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4">
            <h3 className="font-bold text-slate-900 text-base">
              Grade: {activeGradeModal.title}
            </h3>
            <input
              type="text"
              value={gradeVal}
              onChange={(e) => setGradeVal(e.target.value)}
              placeholder="Grade (e.g. A+, A, B+)"
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
            <textarea
              value={gradeFeedback}
              onChange={(e) => setGradeFeedback(e.target.value)}
              placeholder="Faculty feedback..."
              rows={3}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setActiveGradeModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setIsSubmitting(true);
                  try {
                    await onGradeHomework(activeGradeModal.id, gradeVal, gradeFeedback);
                    setActiveGradeModal(null);
                    setGradeFeedback('');
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                {isSubmitting ? 'Saving...' : 'Save Grade'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
