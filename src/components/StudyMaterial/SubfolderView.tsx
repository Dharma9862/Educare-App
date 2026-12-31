import React, { useState } from 'react';
import { ArrowLeft, Clock, ChevronRight, Plus, FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { StudyFolder, StudySubfolder } from '../../types';

interface SubfolderViewProps {
  folder: StudyFolder;
  subfolders: StudySubfolder[];
  isTeacher?: boolean;
  onBack: () => void;
  onSelectSubfolder: (subfolder: StudySubfolder) => void;
  onCreateSubfolder: (folderId: string, payload: { name: string }) => Promise<void>;
  onUpdateSubfolder?: (subfolderId: string, payload: { name: string }) => Promise<void>;
  onDeleteSubfolder?: (subfolderId: string) => Promise<void>;
}

export const SubfolderView: React.FC<SubfolderViewProps> = ({
  folder,
  subfolders,
  isTeacher = false,
  onBack,
  onSelectSubfolder,
  onCreateSubfolder,
  onUpdateSubfolder,
  onDeleteSubfolder
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingSub, setEditingSub] = useState<StudySubfolder | null>(null);
  const [editName, setEditName] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreateSubfolder(folder.id, { name: name.trim() });
      setName('');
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
              {folder.name}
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
            Add Topic
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-3.5 max-w-lg mx-auto w-full pb-20">
        {showAdd && (
          <form onSubmit={handleCreate} className="p-4 rounded-3xl bg-purple-50/50 border border-purple-200 flex flex-col gap-2.5">
            <h3 className="text-sm font-bold text-slate-800">Add Topic / Subfolder</h3>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Topic Name *"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              autoFocus
              required
            />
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
                disabled={saving || !name.trim()}
                className="px-4 py-1.5 bg-purple-600 text-white text-xs font-bold rounded-xl hover:bg-purple-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        )}

        {editingSub && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editName.trim() || !onUpdateSubfolder) return;
              setSaving(true);
              try {
                await onUpdateSubfolder(editingSub.id, { name: editName.trim() });
                setEditingSub(null);
              } finally {
                setSaving(false);
              }
            }}
            className="p-4 rounded-3xl bg-amber-50/70 border border-amber-200 flex flex-col gap-2.5"
          >
            <h3 className="text-sm font-bold text-slate-800">Rename Topic / Subfolder</h3>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Topic Name *"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              autoFocus
              required
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !editName.trim()}
                className="px-4 py-1.5 bg-amber-600 text-white text-xs font-bold rounded-xl hover:bg-amber-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {subfolders.length === 0 ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <FolderPlus className="w-9 h-9 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No topics inside this folder</p>
            <p className="text-xs text-slate-400">Tap "Add Topic" to create one.</p>
          </div>
        ) : (
          subfolders.map((sub) => (
            <div
              key={sub.id}
              onClick={() => onSelectSubfolder(sub)}
              className="bg-white rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-purple-300 transition-all cursor-pointer overflow-hidden group active:scale-[0.99]"
            >
              <div className="p-4 flex items-center gap-3.5">
                <div className="w-13 h-13 rounded-2xl bg-[#7C65F8] text-white flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                  <svg className="w-7 h-7 fill-white" viewBox="0 0 24 24">
                    <path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
                  </svg>
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-slate-800 text-[15.5px] leading-snug group-hover:text-purple-700 transition-colors">
                    {sub.name}
                  </h3>
                  <span className="text-xs text-slate-400 font-medium mt-0.5 block">
                    {sub.type === 'file' ? 'File' : 'Folder'}
                  </span>
                </div>

                {isTeacher && (onUpdateSubfolder || onDeleteSubfolder) && (
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {onUpdateSubfolder && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSub(sub);
                          setEditName(sub.name);
                        }}
                        title="Rename topic"
                        className="p-2 rounded-xl text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {onDeleteSubfolder && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete topic "${sub.name}" and all its notes?`)) {
                            onDeleteSubfolder(sub.id);
                          }
                        }}
                        title="Delete topic"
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
                <span>{sub.date}</span>
                <span className="ml-auto text-[11px] px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 font-bold">
                  {sub.itemCount} items
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
