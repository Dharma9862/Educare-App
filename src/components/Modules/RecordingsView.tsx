import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Plus, Video, UploadCloud, Trash2 } from 'lucide-react';
import { Recording } from '../../types';
import { api } from '../../services/api';

interface RecordingsViewProps {
  recordings: Recording[];
  isTeacher?: boolean;
  onBack: () => void;
  onCreateRecording: (payload: { title: string; teacher?: string; subject?: string; duration?: string }) => Promise<void>;
  onRefreshRecordings?: () => Promise<void>;
}

export const RecordingsView: React.FC<RecordingsViewProps> = ({
  recordings,
  isTeacher = false,
  onBack,
  onCreateRecording,
  onRefreshRecordings
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [selectedRec, setSelectedRec] = useState<Recording | null>(recordings[0] || null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [duration, setDuration] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selectedRec && recordings.length > 0) {
      setSelectedRec(recordings[0]);
    } else if (selectedRec && !recordings.some((r) => r.id === selectedRec.id)) {
      setSelectedRec(recordings[0] || null);
    }
  }, [recordings, selectedRec]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, selectedRec?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (videoFile) {
        const res = await api.uploadRecording(
          videoFile,
          {
            title: title.trim(),
            subject: subject.trim() || 'General',
            teacher: teacher.trim() || 'Instructor',
            duration: duration.trim() || 'Recorded'
          },
          videoFile.name
        );
        if (!res.success) {
          setUploadError(res.error || 'Upload failed.');
          return;
        }
        if (onRefreshRecordings) await onRefreshRecordings();
        if (res.recording) setSelectedRec(res.recording);
      } else {
        await onCreateRecording({
          title: title.trim(),
          subject: subject.trim() || 'General',
          teacher: teacher.trim() || 'Instructor',
          duration: duration.trim() || '30:00'
        });
      }
      setTitle('');
      setSubject('');
      setTeacher('');
      setDuration('');
      setVideoFile(null);
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec: Recording) => {
    if (!window.confirm(`Delete recording "${rec.title}"?`)) return;
    await api.deleteRecording(rec.id);
    if (onRefreshRecordings) await onRefreshRecordings();
  };

  const activeVideoUrl = selectedRec?.videoUrl
    ? api.getAuthedAssetUrl(selectedRec.videoUrl)
    : selectedRec?.fileId
    ? api.getDirectMediaUrl(selectedRec.fileId)
    : null;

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
              Class Recordings
            </h1>
            <span className="text-xs text-slate-400 font-medium">
              {recordings.length} {recordings.length === 1 ? 'Recorded Lecture' : 'Recorded Lectures'}
            </span>
          </div>
        </div>

        {isTeacher && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            Upload Video
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-4 max-w-2xl mx-auto w-full pb-20">
        {showAdd && (
          <form onSubmit={handleCreate} className="p-4 rounded-3xl bg-rose-50/50 border border-rose-200 flex flex-col gap-2.5">
            <h3 className="text-sm font-bold text-slate-800">Upload Recorded Class Video</h3>
            {uploadError && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-100 p-2 rounded-xl">{uploadError}</p>
            )}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Lecture Title *"
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
              <input
                type="text"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                placeholder="Instructor"
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>
            <label className="p-3 rounded-2xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-500 cursor-pointer flex items-center justify-center gap-2 text-xs font-bold text-slate-700">
              <UploadCloud className="w-5 h-5 text-rose-600" />
              <span>{videoFile ? videoFile.name : 'Choose Video File (.mp4, .webm)'}</span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setVideoFile(f);
                  if (f && !title.trim()) {
                    setTitle(f.name.replace(/\.[^/.]+$/, ''));
                  }
                }}
                className="hidden"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="px-4 py-1.5 bg-rose-500 text-white text-xs font-bold rounded-xl hover:bg-rose-600 disabled:opacity-50"
              >
                {saving ? 'Uploading...' : 'Save Recording'}
              </button>
            </div>
          </form>
        )}

        {recordings.length === 0 ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <Video className="w-9 h-9 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No recorded classes yet</p>
            <p className="text-xs text-slate-400">
              {isTeacher
                ? 'Live class recordings automatically save here, or tap "Upload Video".'
                : 'Recorded lectures from your teacher will appear here.'}
            </p>
          </div>
        ) : (
          <>
            {selectedRec && (
              <div className="bg-slate-950 rounded-3xl overflow-hidden shadow-xl border border-slate-800 text-white flex flex-col">
                <div className="relative aspect-video bg-black flex items-center justify-center">
                  {activeVideoUrl ? (
                    <video
                      key={activeVideoUrl}
                      ref={videoRef}
                      src={activeVideoUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={(e) => {
                        e.currentTarget.playbackRate = playbackSpeed;
                      }}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400 text-xs p-6 text-center">
                      <Video className="w-10 h-10 text-slate-600" />
                      <span>Video file not attached to this recording entry yet.</span>
                    </div>
                  )}
                </div>

                <div className="p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-rose-400 uppercase tracking-wider">
                      {selectedRec.subject}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                        <button
                          key={spd}
                          onClick={() => setPlaybackSpeed(spd)}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            playbackSpeed === spd ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <h2 className="text-base font-bold text-white leading-snug">
                    {selectedRec.title}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Instructor: {selectedRec.teacher} · {selectedRec.date}
                    {selectedRec.size ? ` · ${selectedRec.size}` : ''}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                All Recorded Videos ({recordings.length})
              </h3>
              {recordings.map((rec) => {
                const isSelected = selectedRec?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    onClick={() => setSelectedRec(rec)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-rose-50 border-rose-300 shadow-xs'
                        : 'bg-white border-slate-200/80 hover:border-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        <Video className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 truncate">{rec.title}</h4>
                        <p className="text-xs text-slate-500 truncate">
                          {rec.subject} · {rec.duration}{rec.size ? ` · ${rec.size}` : ''}
                        </p>
                      </div>
                    </div>

                    {isTeacher && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(rec);
                        }}
                        title="Delete recording"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
