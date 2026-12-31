import React, { useState } from 'react';
import { GraduationCap, User, ArrowRight, CheckCircle2, LogOut } from 'lucide-react';
import { AuthUser } from '../../types';

interface GoogleOnboardingViewProps {
  user: AuthUser;
  onComplete: (payload: {
    name: string;
    role: 'Student' | 'Teacher';
    rollNo?: string;
    targetExam?: string;
  }) => Promise<{ success?: boolean; error?: string }>;
  onLogout: () => void;
}

export const GoogleOnboardingView: React.FC<GoogleOnboardingViewProps> = ({
  user,
  onComplete,
  onLogout
}) => {
  const [name, setName] = useState(user.name || '');
  const [role, setRole] = useState<'Student' | 'Teacher'>(
    user.role === 'Teacher' ? 'Teacher' : 'Student'
  );
  const [rollNo, setRollNo] = useState(user.rollNo || '');
  const [targetExam, setTargetExam] = useState(user.targetExam || '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await onComplete({
        name: name.trim(),
        role,
        rollNo: rollNo.trim(),
        targetExam: targetExam.trim()
      });
      if (!res.success) {
        setError(res.error || 'Failed to save your details.');
      }
    } catch {
      setError('Unable to save details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EDE9FE]/70 via-slate-50 to-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col gap-5">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#7C65F8] to-indigo-600 text-white flex items-center justify-center shadow-lg">
            <GraduationCap className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Complete Your Profile
          </h1>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Signed in with Google ({user.email})</span>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-100 flex flex-col gap-4">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Full Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                I am a *
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Student', 'Teacher'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      role === r
                        ? 'bg-purple-50 border-purple-400 text-purple-700 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Roll No / ID
                </label>
                <input
                  type="text"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Course / Exam
                </label>
                <input
                  type="text"
                  value={targetExam}
                  onChange={(e) => setTargetExam(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !name.trim()}
              className="mt-2 w-full py-3 rounded-2xl bg-[#7C65F8] hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
            >
              <span>{loading ? 'Saving...' : `Continue as ${role}`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={onLogout}
            className="pt-2 border-t border-slate-100 text-xs font-semibold text-slate-500 hover:text-rose-600 flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Use a different account</span>
          </button>
        </div>
      </div>
    </div>
  );
};
