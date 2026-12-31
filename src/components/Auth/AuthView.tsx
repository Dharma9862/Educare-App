import React, { useState } from 'react';
import { Eye, EyeOff, GraduationCap, Lock, Mail, User, ArrowRight, ArrowLeft, Sparkles, BookOpen } from 'lucide-react';
import { AuthUser } from '../../types';
import { LegalPagesView, LegalDocKey } from '../Legal/LegalPagesView';

interface AuthViewProps {
  initialMode?: 'login' | 'signup';
  initialError?: string | null;
  googleEnabled?: boolean;
  onBackToHome?: () => void;
  onGoogleLogin: () => void;
  onLogin: (payload: { email: string; password: string }) => Promise<{ success?: boolean; user?: AuthUser; error?: string }>;
  onSignup: (payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    rollNo?: string;
    targetExam?: string;
    dob?: string;
  }) => Promise<{ success?: boolean; user?: AuthUser; error?: string }>;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode = 'login',
  initialError,
  googleEnabled = false,
  onBackToHome,
  onGoogleLogin,
  onLogin,
  onSignup
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'Student' | 'Teacher'>('Student');
  const [rollNo, setRollNo] = useState('');
  const [targetExam, setTargetExam] = useState('');
  const [dob, setDob] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError || null);
  const [loading, setLoading] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalDocKey | null>(null);

  if (legalTab) {
    return <LegalPagesView initialTab={legalTab} onBack={() => setLegalTab(null)} />;
  }

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await onLogin({ email: email.trim(), password });
        if (!res.success) {
          setError(res.error || 'Login failed. Please check your credentials.');
        }
      } else {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        if (role === 'Student' && !dob) {
          setError('Please enter your Date of Birth.');
          setLoading(false);
          return;
        }
        const res = await onSignup({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          rollNo: role === 'Student' ? rollNo.trim() : undefined,
          targetExam: role === 'Student' ? targetExam.trim() : undefined,
          dob: role === 'Student' ? dob : undefined
        });
        if (!res.success) {
          setError(res.error || 'Signup failed. Please try again.');
        }
      }
    } catch {
      setError('Unable to connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EDE9FE]/70 via-slate-50 to-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col gap-5">
        {onBackToHome && (
          <button
            type="button"
            onClick={onBackToHome}
            className="self-start flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-purple-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
        )}
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#7C65F8] to-indigo-600 text-white flex items-center justify-center shadow-lg">
            <GraduationCap className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Educare
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            {mode === 'login'
              ? 'Welcome back! Sign in to continue learning.'
              : 'Create your Educare account to get started.'}
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-100 flex flex-col gap-4">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'login'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'signup'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {mode === 'signup' && (
              <>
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
                    I am a
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Student', 'Teacher'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                          role === r
                            ? 'bg-purple-50 border-purple-400 text-purple-700'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 mb-1 block">
                Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && role === 'Student' && (
              <div className="flex flex-col gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
                    required
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    You can update your Date of Birth anytime from Settings.
                  </p>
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
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full py-3 rounded-2xl bg-[#7C65F8] hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
            >
              <span>
                {loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative flex items-center justify-center my-1">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider shrink-0">
              or
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!googleEnabled) {
                setError('Google Sign-In is currently unavailable. Please use email and password.');
                return;
              }
              onGoogleLogin();
            }}
            className="w-full py-2.5 px-4 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm border border-slate-200 shadow-xs flex items-center justify-center gap-2.5 active:scale-[0.99] transition-all"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="pt-2 border-t border-slate-100 text-center text-xs text-slate-500">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-bold text-purple-700 hover:underline"
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold text-purple-700 hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 text-[11px] text-slate-400 font-medium">
          <span className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-purple-500" />
            Smart Notes
          </span>
          <span className="flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5 text-purple-500" />
            Live Classes & Tests
          </span>
        </div>

        <div className="flex items-center justify-center flex-wrap gap-3 text-[11px] text-slate-500">
          <button type="button" onClick={() => setLegalTab('privacy')} className="hover:text-purple-700 hover:underline">
            Privacy Policy
          </button>
          <span>•</span>
          <button type="button" onClick={() => setLegalTab('terms')} className="hover:text-purple-700 hover:underline">
            Terms of Service
          </button>
          <span>•</span>
          <button type="button" onClick={() => setLegalTab('refund')} className="hover:text-purple-700 hover:underline">
            Refund Policy
          </button>
        </div>
      </div>
    </div>
  );
};
