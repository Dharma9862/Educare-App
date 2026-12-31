import React, { useState } from 'react';
import { Video, Users, Clock, Calendar, ArrowRight, Plus } from 'lucide-react';
import { LiveClass } from '../types';

interface LiveClassesSectionProps {
  liveClasses: LiveClass[];
  isTeacher?: boolean;
  onOpenDoubtModal: () => void;
  onJoinLiveClass: (cls: LiveClass) => void;
  onCreateLiveClass: (payload: {
    title: string;
    teacher?: string;
    subject?: string;
    time?: string;
    duration?: string;
    scheduledStartAt?: number;
    durationMinutes?: number;
  }) => Promise<void>;
}

export const LiveClassesSection: React.FC<LiveClassesSectionProps> = ({
  liveClasses,
  isTeacher = false,
  onOpenDoubtModal,
  onJoinLiveClass,
  onCreateLiveClass
}) => {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [teacher, setTeacher] = useState('');
  const [subject, setSubject] = useState('');
  const [scheduleDate, setScheduleDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [scheduleTime, setScheduleTime] = useState('');
  const [duration, setDuration] = useState('60 mins');
  const [saving, setSaving] = useState(false);

  const formatScheduledLabel = (dateStr: string, timeStr: string) => {
    if (!dateStr && !timeStr) return 'Live Now';
    try {
      const dt = new Date(`${dateStr || new Date().toISOString().split('T')[0]}T${timeStr || '00:00'}`);
      const dLabel = dateStr
        ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : '';
      const tLabel = timeStr
        ? dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
        : '';
      return [dLabel, tLabel].filter(Boolean).join(' · ') || 'Live Now';
    } catch {
      return [dateStr, timeStr].filter(Boolean).join(' · ') || 'Live Now';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const formattedTime = formatScheduledLabel(scheduleDate, scheduleTime);
      const parsedDurationMinutes = parseInt(duration, 10) || 60;
      const scheduledStart = new Date(`${scheduleDate || new Date().toISOString().split('T')[0]}T${scheduleTime || '00:00'}`).getTime();
      await onCreateLiveClass({
        title: title.trim(),
        teacher: teacher.trim() || 'Instructor',
        subject: subject.trim() || 'General',
        time: formattedTime,
        duration,
        scheduledStartAt: Number.isFinite(scheduledStart) ? scheduledStart : undefined,
        durationMinutes: parsedDurationMinutes
      });
      setTitle('');
      setTeacher('');
      setSubject('');
      setScheduleDate(new Date().toISOString().split('T')[0]);
      setScheduleTime('');
      setDuration('60 mins');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 my-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Live Classes
        </h2>

        <div className="flex items-center gap-2">
          {isTeacher && (
            <button
              onClick={() => setShowForm(!showForm)}
              className="flex items-center gap-1 px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule Class</span>
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="p-4 rounded-3xl bg-white border border-purple-200 shadow-xs flex flex-col gap-2.5">
          <h3 className="text-sm font-bold text-slate-800">Schedule Live Class</h3>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Session Title *"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <input
              type="text"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
              placeholder="Instructor"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-purple-600" />
                Date
              </span>
              <input
                type="date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                <Clock className="w-3 h-3 text-purple-600" />
                Time
              </span>
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-bold text-slate-600">Duration</span>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400 font-semibold"
              >
                <option value="30 mins">30 mins</option>
                <option value="45 mins">45 mins</option>
                <option value="60 mins">60 mins</option>
                <option value="90 mins">90 mins</option>
                <option value="120 mins">120 mins</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="px-4 py-1.5 text-xs font-bold bg-purple-600 text-white rounded-xl hover:bg-purple-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Create Class'}
            </button>
          </div>
        </form>
      )}

      {liveClasses.length === 0 ? (
        <div className="p-6 rounded-3xl bg-white border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
          <Video className="w-8 h-8 text-slate-300" />
          <p className="text-sm font-semibold text-slate-600">No live classes scheduled</p>
          <p className="text-xs text-slate-400">
            {isTeacher
              ? 'Tap "Schedule Class" above to host a live session.'
              : 'Your teacher has not scheduled a live session yet.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {liveClasses.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-3xl bg-white border border-slate-100 shadow-xs hover:shadow-md transition-all flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                        item.status === 'live'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.status === 'live' && <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping"></span>}
                      {item.status === 'live' ? 'Live Now' : item.status === 'completed' ? (item.autoEnded ? 'Ended (Time Over)' : 'Ended') : item.status}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      {item.subject}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1 line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Instructor: <span className="text-slate-700 font-semibold">{item.teacher}</span>
                  </p>
                </div>

                <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5 stroke-[2]" />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-50">
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1 font-medium">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {item.time}
                  </span>
                  <span className="flex items-center gap-1 font-medium">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {item.viewerCount} students
                  </span>
                </div>

                <button
                  onClick={() => onJoinLiveClass(item)}
                  disabled={!isTeacher && item.status === 'completed'}
                  className={`flex items-center gap-1 px-3.5 py-1.5 rounded-xl active:scale-95 text-white text-xs font-bold transition-all shadow-xs disabled:opacity-40 disabled:cursor-not-allowed ${
                    isTeacher ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-purple-600 hover:bg-purple-700'
                  }`}
                >
                  {isTeacher
                    ? item.status === 'completed'
                      ? 'Reopen Host'
                      : 'Start / Host'
                    : item.status === 'completed'
                    ? 'Class Ended'
                    : 'Join Class'}
                  <ArrowRight className="w-3 h-3 stroke-[2.5]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
