import React, { useState, useEffect } from 'react';
import { X, IndianRupee, Plus, Trash2, Copy, Check, MessageCircle, TrendingUp } from 'lucide-react';
import { Classroom } from '../../types';
import { api } from '../../services/api';

interface SellCourseModalProps {
  isOpen: boolean;
  classroom: Classroom | null;
  onClose: () => void;
  onStatsUpdated?: (stats: { totalEarned: number; totalSales: number }) => void;
}

export const SellCourseModal: React.FC<SellCourseModalProps> = ({
  isOpen,
  classroom,
  onClose,
  onStatsUpdated
}) => {
  const [courses, setCourses] = useState<any[]>([]);
  const [totalEarned, setTotalEarned] = useState(0);
  const [totalSales, setTotalSales] = useState(0);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(classroom?.subject || '');
  const [priceINR, setPriceINR] = useState(499);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadCourses = async () => {
    const res = await api.getCourses();
    setCourses(res.courses || []);
    setTotalEarned(Number(res.totalEarned || 0));
    setTotalSales(Number(res.totalSales || 0));
    onStatsUpdated?.({
      totalEarned: Number(res.totalEarned || 0),
      totalSales: Number(res.totalSales || 0)
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    loadCourses().catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await api.createCourse({
        title: title.trim(),
        subject: subject.trim() || 'General',
        priceINR,
        description: description.trim(),
        classroomId: classroom?.id
      });
      if (res.success) {
        setTitle('');
        setDescription('');
        setPriceINR(499);
        await loadCourses();
      }
    } finally {
      setSaving(false);
    }
  };

  const getShareMsg = (c: any) =>
    `Enroll in my course "${c.title}" (${c.subject}) on Educare for just ₹${c.priceINR}!${
      classroom?.code ? `\nClass ID: ${classroom.code}` : ''
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Sell Your Courses</h2>
              <p className="text-xs text-slate-500">Create paid courses &amp; track earnings</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Earnings Summary */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] font-bold text-emerald-700 uppercase flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Total Earned
            </span>
            <p className="text-xl font-black text-emerald-900 mt-0.5">₹{totalEarned.toLocaleString()}</p>
          </div>
          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
            <span className="text-[10px] font-bold text-indigo-700 uppercase">Courses Sold</span>
            <p className="text-xl font-black text-indigo-900 mt-0.5">{totalSales}</p>
          </div>
        </div>

        {/* Create Paid Course Form */}
        <form onSubmit={handleCreate} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col gap-2.5">
          <h3 className="text-xs font-extrabold text-slate-800">Publish New Paid Course</h3>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Course Title (e.g. Complete Physics Crash Course) *"
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
            />
            <input
              type="number"
              min={0}
              value={priceINR}
              onChange={(e) => setPriceINR(Math.max(0, Number(e.target.value) || 0))}
              placeholder="Price (₹)"
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
              required
            />
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short course description (what students will learn)"
            rows={2}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
          />
          <button
            type="submit"
            disabled={saving || !title.trim()}
            className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Publishing...' : 'Publish Course for Sale'}
          </button>
        </form>

        {/* Published Courses List */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            My Courses ({courses.length})
          </span>
          {courses.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-3">
              Publish your first course above to start earning!
            </p>
          ) : (
            courses.map((c) => (
              <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex flex-col gap-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{c.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {c.subject} · <strong className="text-emerald-700">₹{c.priceINR}</strong> · {c.salesCount || 0} sold (₹{c.totalEarned || 0})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteCourse(c.id);
                      await loadCourses();
                    }}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                    title="Delete course"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(getShareMsg(c)).catch(() => {});
                      setCopiedId(c.id);
                      setTimeout(() => setCopiedId(null), 1600);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                  >
                    {copiedId === c.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedId === c.id ? 'Copied' : 'Copy Promo'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      window.open(`https://wa.me/?text=${encodeURIComponent(getShareMsg(c))}`, '_blank', 'noopener,noreferrer')
                    }
                    className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                  >
                    <MessageCircle className="w-3 h-3" />
                    Share on WhatsApp
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
