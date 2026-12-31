import React, { useState } from 'react';
import { X, Plus, Check, School, KeyRound, Copy, Mail, MessageCircle } from 'lucide-react';
import { Classroom } from '../types';

interface ClassroomModalProps {
  isOpen: boolean;
  isTeacher?: boolean;
  onClose: () => void;
  classrooms: Classroom[];
  activeClassroom: Classroom | null;
  onSelectClassroom: (classroom: Classroom) => void;
  onJoinCode: (code: string) => Promise<{ success: boolean; message: string }>;
  onCreateClassroom: (payload: {
    name: string;
    role?: string;
    subject?: string;
    teacherName?: string;
  }) => Promise<any>;
}

export const ClassroomModal: React.FC<ClassroomModalProps> = ({
  isOpen,
  isTeacher = false,
  onClose,
  classrooms,
  activeClassroom,
  onSelectClassroom,
  onJoinCode,
  onCreateClassroom
}) => {
  const [mode, setMode] = useState<'list' | 'join' | 'create'>('list');
  const [code, setCode] = useState('');
  const [className, setClassName] = useState('');
  const [role, setRole] = useState('');
  const [subject, setSubject] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [newlyCreated, setNewlyCreated] = useState<Classroom | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const getShareText = (cls: Classroom) =>
    `Join my "${cls.name}" classroom on Educare!\n10-digit Class ID: ${cls.code}`;

  const handleCopyCode = (cls: Classroom) => {
    navigator.clipboard?.writeText(cls.code).catch(() => {});
    setCopiedId(cls.id);
    setTimeout(() => setCopiedId((prev) => (prev === cls.id ? null : prev)), 1800);
  };

  const handleShareWhatsApp = (cls: Classroom) => {
    const url = `https://wa.me/?text=${encodeURIComponent(getShareText(cls))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleShareEmail = (cls: Classroom) => {
    const subjectLine = `Join ${cls.name} on Educare (Class ID: ${cls.code})`;
    const url = `mailto:?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(getShareText(cls))}`;
    window.location.href = url;
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setIsSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await onJoinCode(code.trim());
      if (res.success) {
        setFeedbackMsg({ text: res.message, error: false });
        setCode('');
        setTimeout(() => {
          setMode('list');
          setFeedbackMsg(null);
        }, 1200);
      } else {
        setFeedbackMsg({ text: res.message || 'Failed to join', error: true });
      }
    } catch {
      setFeedbackMsg({ text: 'Error joining classroom', error: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await onCreateClassroom({
        name: className.trim(),
        role: role.trim() || 'Teacher',
        subject: subject.trim() || 'General',
        teacherName: teacherName.trim() || 'Instructor'
      });
      setClassName('');
      setRole('');
      setSubject('');
      setTeacherName('');
      setMode('list');
      if (res?.classroom?.code) {
        setNewlyCreated(res.classroom);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      <div 
        className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            My Classrooms
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'list' && (
          <div className="flex gap-2">
            {!isTeacher ? (
              <button
                onClick={() => setMode('join')}
                className="w-full py-3.5 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-500 font-bold text-sm flex items-center justify-center gap-1.5 border border-rose-100/80 active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                Join Classroom by Code
              </button>
            ) : (
              <button
                onClick={() => setMode('create')}
                className="w-full py-3.5 px-4 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-sm flex items-center justify-center gap-1.5 border border-indigo-100/80 active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                Create New Classroom
              </button>
            )}
          </div>
        )}

        {mode === 'join' && (
          <form onSubmit={handleJoinSubmit} className="flex flex-col gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-rose-500" />
                Enter Classroom Code
              </span>
              <button 
                type="button" 
                onClick={() => setMode('list')}
                className="text-slate-400 hover:text-slate-600"
              >
                Cancel
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter 10-digit Class ID"
                maxLength={10}
                inputMode="numeric"
                className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-rose-400"
                autoFocus
              />
              <button
                type="submit"
                disabled={isSubmitting || !code.trim()}
                className="px-4 py-2 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm"
              >
                {isSubmitting ? '...' : 'Join'}
              </button>
            </div>
            {feedbackMsg && (
              <p className={`text-xs mt-1 ${feedbackMsg.error ? 'text-red-500' : 'text-emerald-600 font-medium'}`}>
                {feedbackMsg.text}
              </p>
            )}
          </form>
        )}

        {mode === 'create' && (
          <form onSubmit={handleCreateSubmit} className="flex flex-col gap-2.5 p-3 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Create New Classroom</span>
              <button type="button" onClick={() => setMode('list')} className="text-slate-400 hover:text-slate-600">
                Cancel
              </button>
            </div>
            <input
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Classroom Name *"
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
              autoFocus
              required
            />
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role (e.g. Student, Teacher)"
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <input
              type="text"
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              placeholder="Instructor Name"
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <button
              type="submit"
              disabled={isSubmitting || !className.trim()}
              className="py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors"
            >
              {isSubmitting ? 'Creating...' : 'Save Classroom'}
            </button>
          </form>
        )}

        {/* Newly Created Classroom Share Banner */}
        {newlyCreated && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-emerald-800">Classroom Created! Share Class ID</p>
                <p className="text-[11px] text-emerald-700">{newlyCreated.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setNewlyCreated(null)}
                className="text-emerald-600 hover:text-emerald-800 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white border border-emerald-200 font-mono text-lg font-black tracking-widest text-slate-900 text-center">
              {newlyCreated.code}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleCopyCode(newlyCreated)}
                className="flex items-center justify-center gap-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                {copiedId === newlyCreated.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === newlyCreated.id ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => handleShareWhatsApp(newlyCreated)}
                className="flex items-center justify-center gap-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => handleShareEmail(newlyCreated)}
                className="flex items-center justify-center gap-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                <Mail className="w-3.5 h-3.5" />
                Email
              </button>
            </div>
          </div>
        )}

        {/* Classroom List */}
        <div className="flex flex-col gap-3 max-h-64 overflow-y-auto pr-1">
          {classrooms.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              No classrooms added yet. Join with a code or create your first classroom above.
            </div>
          ) : (
            classrooms.map((cls) => {
              const isSelected = activeClassroom?.id === cls.id;
              return (
                <div
                  key={cls.id}
                  onClick={() => {
                    onSelectClassroom(cls);
                    onClose();
                  }}
                  className={`group relative flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-purple-50/70 border-purple-300/80 ring-2 ring-purple-400/20 shadow-xs'
                      : 'bg-white hover:bg-slate-50 border-slate-100 hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-purple-200/60 text-purple-700' : 'bg-slate-100 text-slate-500'
                    }`}>
                      <School className="w-5 h-5 stroke-[1.8]" />
                    </div>
                    <div className="flex flex-col min-w-0 truncate">
                      <span className="font-bold text-[15px] text-slate-900 truncate">
                        {cls.name}
                      </span>
                      <span className="text-xs text-slate-500 truncate">
                        {cls.role} · ID: {cls.code}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 pl-2">
                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-xs mr-0.5">
                        <Check className="w-3 h-3 stroke-[2.8]" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyCode(cls);
                      }}
                      title="Copy Class ID"
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      {copiedId === cls.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShareWhatsApp(cls);
                      }}
                      title="Share on WhatsApp"
                      className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShareEmail(cls);
                      }}
                      title="Share via Email"
                      className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
