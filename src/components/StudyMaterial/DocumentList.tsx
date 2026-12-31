import React, { useState } from 'react';
import { ArrowLeft, Clock, Sparkles, ChevronRight, Plus, FileText, Video, Image as ImageIcon, UploadCloud, Pencil, Trash2 } from 'lucide-react';
import { StudySubfolder, StudyDocument } from '../../types';
import { api } from '../../services/api';

interface DocumentListProps {
  subfolder: StudySubfolder;
  documents: StudyDocument[];
  isTeacher?: boolean;
  canManageDownloads?: boolean;
  onBack: () => void;
  onSelectDocument: (doc: StudyDocument) => void;
  onCreateDocument: (
    subfolderId: string,
    payload: { title: string; subtitle?: string; sectionTitle?: string; intro?: string; points?: string; allowDownload?: boolean }
  ) => Promise<void>;
  onUploadNoteFile: (subfolderId: string, file: File, title?: string, allowDownload?: boolean) => Promise<{ success?: boolean; error?: string }>;
  onUpdateDocument?: (
    documentId: string,
    payload: { title?: string; subtitle?: string; sectionTitle?: string; intro?: string; points?: string; allowDownload?: boolean }
  ) => Promise<void>;
  onDeleteDocument?: (documentId: string) => Promise<void>;
}

const MAX_DOC_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB for PDF & Image
const MAX_VIDEO_SIZE_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB for Video

export const DocumentList: React.FC<DocumentListProps> = ({
  subfolder,
  documents,
  isTeacher = false,
  canManageDownloads = false,
  onBack,
  onSelectDocument,
  onCreateDocument,
  onUploadNoteFile,
  onUpdateDocument,
  onDeleteDocument
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [noteFormat, setNoteFormat] = useState<'file' | 'notebook'>('file');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [sectionTitle, setSectionTitle] = useState('1. Key Concepts');
  const [intro, setIntro] = useState('');
  const [points, setPoints] = useState('');
  const [allowDownload, setAllowDownload] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Teacher Edit Document State
  const [editingDoc, setEditingDoc] = useState<StudyDocument | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editSectionTitle, setEditSectionTitle] = useState('');
  const [editIntro, setEditIntro] = useState('');
  const [editPoints, setEditPoints] = useState('');
  const [editAllowDownload, setEditAllowDownload] = useState(false);

  const openEditDoc = async (doc: StudyDocument) => {
    setEditingDoc(doc);
    setEditTitle(doc.title);
    setEditAllowDownload(Boolean(doc.allowDownload));
    setEditSubtitle('');
    setEditSectionTitle('1. Key Notes');
    setEditIntro('');
    setEditPoints('');
    if (!doc.mediaType || doc.mediaType === 'notebook') {
      try {
        const res = await api.getDocumentContent(doc.id);
        const nb = res.document;
        if (nb) {
          setEditSubtitle(nb.subtitle || '');
          const sec = nb.sections?.[0];
          if (sec) {
            setEditSectionTitle(sec.title || '1. Key Notes');
            setEditIntro(sec.intro || '');
            setEditPoints((sec.items || []).map((i) => i.text).join('\n'));
          }
        }
      } catch {
        // fallback to basic metadata edit
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const isVideo = file.type.startsWith('video/');
    const maxBytes = isVideo ? MAX_VIDEO_SIZE_BYTES : MAX_DOC_IMAGE_SIZE_BYTES;
    if (file.size > maxBytes) {
      setUploadError(
        isVideo
          ? 'Video file exceeds the 10 GB maximum limit.'
          : 'PDF and Image files are limited to 10 MB max (Videos up to 10 GB).'
      );
      setSelectedFile(null);
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (noteFormat === 'file') {
      if (!selectedFile) {
        setUploadError('Please select a PDF, Video, or Image file (max 10 MB).');
        return;
      }
      setSaving(true);
      try {
        const res = await onUploadNoteFile(subfolder.id, selectedFile, title.trim(), allowDownload);
        if (!res.success) {
          setUploadError(res.error || 'Upload failed.');
          return;
        }
        setTitle('');
        setSelectedFile(null);
        setAllowDownload(false);
        setShowAdd(false);
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreateDocument(subfolder.id, {
        title: title.trim(),
        subtitle: subtitle.trim(),
        sectionTitle: sectionTitle.trim(),
        intro: intro.trim(),
        points: points.trim(),
        allowDownload
      });
      setTitle('');
      setSubtitle('');
      setIntro('');
      setPoints('');
      setAllowDownload(false);
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>

          <div className="flex flex-col min-w-0">
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight leading-snug truncate">
              {subfolder.name}
            </h1>
            <span className="text-xs text-slate-400 font-medium">
              Study Material
            </span>
          </div>
        </div>

        {isTeacher && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Note
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-3.5 max-w-lg mx-auto w-full pb-20">
        {showAdd && (
          <form onSubmit={handleCreate} className="p-4 rounded-3xl bg-purple-50/50 border border-purple-200 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">Add Study Note</h3>
              <div className="flex bg-white rounded-xl p-0.5 border border-purple-200 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => { setNoteFormat('file'); setUploadError(null); }}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    noteFormat === 'file' ? 'bg-purple-600 text-white' : 'text-slate-600'
                  }`}
                >
                  PDF / Video / Image
                </button>
                <button
                  type="button"
                  onClick={() => { setNoteFormat('notebook'); setUploadError(null); }}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    noteFormat === 'notebook' ? 'bg-purple-600 text-white' : 'text-slate-600'
                  }`}
                >
                  Smart Note
                </button>
              </div>
            </div>

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {uploadError}
              </div>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={noteFormat === 'file' ? 'Note Title (optional, defaults to filename)' : 'Document Title *'}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              required={noteFormat === 'notebook'}
            />

            {noteFormat === 'file' ? (
              <label className="p-4 rounded-2xl bg-white border-2 border-dashed border-purple-300 hover:border-purple-500 cursor-pointer flex flex-col items-center text-center gap-1.5 transition-colors">
                <UploadCloud className="w-7 h-7 text-purple-600" />
                <span className="text-xs font-bold text-slate-700">
                  {selectedFile ? selectedFile.name : 'Choose PDF, Video, or Image'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {selectedFile
                    ? selectedFile.size >= 1024 * 1024 * 1024
                      ? `${(selectedFile.size / (1024 * 1024 * 1024)).toFixed(2)} GB`
                      : `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                    : 'PDF & Image: Max 10 MB · Video (.mp4, .webm): Max 10 GB'}
                </span>
                <input
                  type="file"
                  accept=".pdf,application/pdf,video/*,image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Subtitle (e.g. Chapter 1)"
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
                <input
                  type="text"
                  value={sectionTitle}
                  onChange={(e) => setSectionTitle(e.target.value)}
                  placeholder="Section Heading"
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
                <textarea
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  placeholder="Introductory summary (optional)"
                  rows={2}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
                <textarea
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                  placeholder="Bullet points (one per line)"
                  rows={4}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
                />
              </>
            )}

            {canManageDownloads && (
              <label className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200 cursor-pointer text-xs font-semibold text-slate-700">
                <span>Allow students to download this note</span>
                <input
                  type="checkbox"
                  checked={allowDownload}
                  onChange={(e) => setAllowDownload(e.target.checked)}
                  className="w-4 h-4 accent-purple-600"
                />
              </label>
            )}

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
                disabled={saving}
                className="px-4 py-1.5 bg-purple-600 text-white text-xs font-bold rounded-xl hover:bg-purple-700 disabled:opacity-50"
              >
                {saving ? 'Uploading...' : noteFormat === 'file' ? 'Upload File' : 'Save Note'}
              </button>
            </div>
          </form>
        )}

        {editingDoc && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editTitle.trim() || !onUpdateDocument) return;
              setSaving(true);
              try {
                await onUpdateDocument(editingDoc.id, {
                  title: editTitle.trim(),
                  allowDownload: editAllowDownload,
                  ...((!editingDoc.mediaType || editingDoc.mediaType === 'notebook') && {
                    subtitle: editSubtitle.trim(),
                    sectionTitle: editSectionTitle.trim(),
                    intro: editIntro.trim(),
                    points: editPoints.trim()
                  })
                });
                setEditingDoc(null);
              } finally {
                setSaving(false);
              }
            }}
            className="p-4 rounded-3xl bg-amber-50/70 border border-amber-200 flex flex-col gap-2.5"
          >
            <h3 className="text-sm font-bold text-slate-800">Edit / Customize Content</h3>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Note Title *"
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              required
            />
            {(!editingDoc.mediaType || editingDoc.mediaType === 'notebook') && (
              <>
                <input
                  type="text"
                  value={editSubtitle}
                  onChange={(e) => setEditSubtitle(e.target.value)}
                  placeholder="Subtitle"
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                />
                <input
                  type="text"
                  value={editSectionTitle}
                  onChange={(e) => setEditSectionTitle(e.target.value)}
                  placeholder="Section Heading"
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                />
                <textarea
                  value={editIntro}
                  onChange={(e) => setEditIntro(e.target.value)}
                  placeholder="Introductory paragraph"
                  rows={2}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                />
                <textarea
                  value={editPoints}
                  onChange={(e) => setEditPoints(e.target.value)}
                  placeholder="Bullet points (one per line)"
                  rows={4}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm"
                />
              </>
            )}
            {canManageDownloads && (
              <label className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200 cursor-pointer text-xs font-semibold text-slate-700">
                <span>Allow students to download this note</span>
                <input
                  type="checkbox"
                  checked={editAllowDownload}
                  onChange={(e) => setEditAllowDownload(e.target.checked)}
                  className="w-4 h-4 accent-amber-600"
                />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !editTitle.trim()}
                className="px-4 py-1.5 bg-amber-600 text-white text-xs font-bold rounded-xl hover:bg-amber-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {documents.length === 0 ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <FileText className="w-9 h-9 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No documents yet</p>
            <p className="text-xs text-slate-400">
              {isTeacher ? 'Tap "Add Note" above to upload PDF, Video, Image, or Smart Notes.' : 'No study notes uploaded in this topic yet.'}
            </p>
          </div>
        ) : (
          documents.map((doc) => (
            <div
              key={doc.id}
              onClick={() => onSelectDocument(doc)}
              className="bg-white rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-purple-300 transition-all cursor-pointer overflow-hidden group active:scale-[0.99]"
            >
              <div className="p-4 flex items-center gap-3.5">
                <div className="relative w-13 h-13 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  {doc.mediaType === 'video' ? (
                    <Video className="w-7 h-7 text-rose-600" />
                  ) : doc.mediaType === 'image' ? (
                    <ImageIcon className="w-7 h-7 text-emerald-600" />
                  ) : doc.mediaType === 'pdf' ? (
                    <FileText className="w-7 h-7 text-indigo-600" />
                  ) : (
                    <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none">
                      <rect x="6" y="4" width="20" height="24" rx="3" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
                      <line x1="10" y1="10" x2="22" y2="10" stroke="#E2E8F0" strokeWidth="1.5" strokeLinecap="round" />
                      <line x1="10" y1="15" x2="22" y2="15" stroke="#E2E8F0" strokeWidth="1.5" strokeLinecap="round" />
                      <line x1="10" y1="20" x2="18" y2="20" stroke="#E2E8F0" strokeWidth="1.5" strokeLinecap="round" />
                      <circle cx="9" cy="8" r="1" fill="#EF4444" />
                      <circle cx="9" cy="14" r="1" fill="#3B82F6" />
                      <circle cx="9" cy="20" r="1" fill="#10B981" />
                    </svg>
                  )}

                  <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-xs">
                    <Sparkles className="w-2.5 h-2.5 fill-white" />
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-slate-800 text-[15.5px] leading-snug group-hover:text-purple-700 transition-colors">
                    {doc.title}
                  </h3>
                  <span className="text-xs text-slate-400 font-medium mt-0.5 block">
                    {doc.type}
                  </span>
                </div>

                {isTeacher && (onUpdateDocument || onDeleteDocument) && (
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {onUpdateDocument && (
                      <button
                        type="button"
                        onClick={() => openEditDoc(doc)}
                        title="Edit content"
                        className="p-2 rounded-xl text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {onDeleteDocument && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${doc.title}"?`)) {
                            onDeleteDocument(doc.id);
                          }
                        }}
                        title="Delete note"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}

                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-purple-500 transition-colors shrink-0" />
              </div>

              <div className="px-4 py-2 bg-slate-50/60 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500 font-medium">
                <Clock className="w-3.5 h-3.5 text-slate-400 stroke-[2]" />
                <span>{doc.date}</span>
                {doc.rawSizeBytes && doc.compressedSize && doc.rawSizeBytes > doc.compressedSize && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                    -{Math.round(((doc.rawSizeBytes - doc.compressedSize) / doc.rawSizeBytes) * 100)}%
                  </span>
                )}
                <span className="ml-auto text-[11px] px-2 py-0.5 rounded-full bg-slate-200/50 text-slate-600 font-semibold">
                  {doc.size || `${doc.pageCount} pages`}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
