import React, { useState } from 'react';
import { ArrowLeft, Calendar, Search, ChevronRight, Plus, FolderPlus, Pencil, Trash2, Zap } from 'lucide-react';
import { StudyFolder } from '../../types';

interface FolderListProps {
  folders: StudyFolder[];
  isTeacher?: boolean;
  storageUsedBytes?: number;
  storageLimitBytes?: number;
  onBack: () => void;
  onSelectFolder: (folder: StudyFolder) => void;
  onCreateFolder: (payload: { name: string; category?: string }) => Promise<void>;
  onUpdateFolder?: (folderId: string, payload: { name: string; category?: string }) => Promise<void>;
  onDeleteFolder?: (folderId: string) => Promise<void>;
  onOptimizeStorage?: () => Promise<{ optimizedCount?: number; bytesSaved?: number } | void>;
}

export const FolderList: React.FC<FolderListProps> = ({
  folders,
  isTeacher = false,
  storageUsedBytes = 0,
  storageLimitBytes = 10 * 1024 * 1024 * 1024,
  onBack,
  onSelectFolder,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onOptimizeStorage
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [category, setCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingFolder, setEditingFolder] = useState<StudyFolder | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeMsg, setOptimizeMsg] = useState<string | null>(null);

  const filteredFolders = folders.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    setSaving(true);
    try {
      await onCreateFolder({ name: folderName.trim(), category: category.trim() || 'General' });
      setFolderName('');
      setCategory('');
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
              Study Material
            </h1>
            <span className="text-xs text-slate-400 font-medium">
              {folders.length} {folders.length === 1 ? 'Folder' : 'Folders'}
            </span>
          </div>
        </div>

        {isTeacher && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            New Folder
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-3.5 max-w-lg mx-auto w-full pb-20">
        {showAdd && (
          <form onSubmit={handleCreate} className="p-4 rounded-3xl bg-purple-50/50 border border-purple-200 flex flex-col gap-2.5">
            <h3 className="text-sm font-bold text-slate-800">Create Study Folder</h3>
            <input
              type="text"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Folder Name *"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              autoFocus
              required
            />
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category (optional)"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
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
                disabled={saving || !folderName.trim()}
                className="px-4 py-1.5 bg-purple-600 text-white text-xs font-bold rounded-xl hover:bg-purple-700 disabled:opacity-50"
              >
                {saving ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search study folders..."
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white transition-all"
          />
        </div>

        {/* Classroom Storage Quota & High-Power Compressor (Teacher Only) */}
        {isTeacher && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col gap-2 text-xs text-slate-600">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Class Storage (H.264 / WebP / Brotli-11)</span>
              <span className="font-bold text-purple-700">
                {(storageUsedBytes / (1024 * 1024)).toFixed(2)} MB / {Math.round(storageLimitBytes / (1024 * 1024 * 1024))} GB
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-purple-600 rounded-full transition-all"
                style={{ width: `${Math.min(100, Math.max(1, (storageUsedBytes / Math.max(1, storageLimitBytes)) * 100))}%` }}
              />
            </div>
            {onOptimizeStorage && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-500">
                  {optimizeMsg || 'Auto-compresses videos, images & PDFs'}
                </span>
                <button
                  type="button"
                  disabled={optimizing}
                  onClick={async () => {
                    setOptimizing(true);
                    setOptimizeMsg(null);
                    try {
                      const res = await onOptimizeStorage();
                      if (res && typeof res.optimizedCount === 'number') {
                        const savedMB = ((res.bytesSaved || 0) / (1024 * 1024)).toFixed(2);
                        setOptimizeMsg(
                          res.optimizedCount > 0
                            ? `Compressed ${res.optimizedCount} file(s) · Saved ${savedMB} MB`
                            : 'All files already at maximum compression!'
                        );
                      }
                    } finally {
                      setOptimizing(false);
                    }
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-[11px] font-bold shrink-0"
                >
                  <Zap className="w-3 h-3" />
                  {optimizing ? 'Compressing...' : 'Compress All'}
                </button>
              </div>
            )}
          </div>
        )}

        {editingFolder && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editName.trim() || !onUpdateFolder) return;
              setSaving(true);
              try {
                await onUpdateFolder(editingFolder.id, {
                  name: editName.trim(),
                  category: editCategory.trim() || 'General'
                });
                setEditingFolder(null);
              } finally {
                setSaving(false);
              }
            }}
            className="p-4 rounded-3xl bg-amber-50/70 border border-amber-200 flex flex-col gap-2.5"
          >
            <h3 className="text-sm font-bold text-slate-800">Edit Study Folder</h3>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Folder Name *"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              autoFocus
              required
            />
            <input
              type="text"
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              placeholder="Category"
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFolder(null)}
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

        {filteredFolders.length === 0 ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2 mt-2">
            <FolderPlus className="w-9 h-9 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No study folders yet</p>
            <p className="text-xs text-slate-400">Tap "New Folder" above to organize your study materials.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredFolders.map((folder) => (
              <div
                key={folder.id}
                onClick={() => onSelectFolder(folder)}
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
                      {folder.name}
                    </h3>
                  </div>

                  {isTeacher && (onUpdateFolder || onDeleteFolder) && (
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {onUpdateFolder && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFolder(folder);
                            setEditName(folder.name);
                            setEditCategory(folder.category || '');
                          }}
                          title="Edit folder"
                          className="p-2 rounded-xl text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      {onDeleteFolder && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete folder "${folder.name}" and all its contents?`)) {
                              onDeleteFolder(folder.id);
                            }
                          }}
                          title="Delete folder"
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
                  <Calendar className="w-3.5 h-3.5 text-slate-400 stroke-[2]" />
                  <span>{folder.date}</span>
                  <span className="ml-auto text-[11px] px-2 py-0.5 rounded-full bg-slate-200/60 text-slate-600 font-semibold">
                    {folder.fileCount} files
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
