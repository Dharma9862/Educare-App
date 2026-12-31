import React, { useState, useEffect } from 'react';
import { Shield, Lock, Mail, User, ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api } from '../../services/api';
import { AuthUser } from '../../types';

interface OwnerAuthViewProps {
  onBack: () => void;
  onSuccess: (user: AuthUser) => Promise<void>;
}

export const OwnerAuthView: React.FC<OwnerAuthViewProps> = ({ onBack, onSuccess }) => {
  const [hasOwner, setHasOwner] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.getOwnerSetupStatus().then(setHasOwner);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (hasOwner === false) {
        const res = await api.setupOwner({ name: name.trim(), email: email.trim(), password });
        if (res.success && res.user) {
          await onSuccess(res.user);
        } else {
          setError(res.error || 'Owner setup failed.');
        }
      } else {
        const res = await api.login({ email: email.trim(), password });
        if (res.success && res.user) {
          if (res.user.role !== 'Owner') {
            await api.logout();
            setError('This portal is restricted to the Platform Owner account.');
          } else {
            await onSuccess(res.user);
          }
        } else {
          setError(res.error || 'Invalid owner credentials.');
        }
      }
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col gap-5">
        <button
          type="button"
          onClick={onBack}
          className="self-start flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>

        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-lg">
            <Shield className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Platform Owner Portal
          </h1>
          <p className="text-xs text-slate-400">
            {hasOwner === false
              ? 'First-time setup: Create the primary Platform Owner account.'
              : 'Restricted administration access for Educare Owner.'}
          </p>
        </div>

        <div className="bg-slate-900 rounded-3xl p-6 border border-slate-800 shadow-2xl flex flex-col gap-4">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-950/70 border border-rose-700/60 text-rose-200 text-xs font-semibold">
              {error}
            </div>
          )}

          {hasOwner === null ? (
            <div className="py-8 flex justify-center">
              <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              {hasOwner === false && (
                <div>
                  <label className="text-xs font-bold text-slate-300 mb-1 block">
                    Owner Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Platform Owner Name"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700 rounded-2xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 block">
                  Owner Email *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@educare.org"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-700 rounded-2xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 block">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-950 border border-slate-700 rounded-2xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition-all"
              >
                <span>
                  {loading
                    ? 'Authenticating...'
                    : hasOwner === false
                    ? 'Initialize Owner Account'
                    : 'Sign In as Owner'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
