import React, { useState, useEffect } from 'react';
import { ArrowLeft, Volume2, VolumeX, Download, Bookmark, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Pencil, X } from 'lucide-react';
import { StudyDocument, DocumentContent } from '../../types';
import { api } from '../../services/api';

interface NotebookReaderProps {
  document: StudyDocument;
  content: DocumentContent;
  isTeacher?: boolean;
  onBack: () => void;
  onContentUpdated?: (updatedContent: DocumentContent) => void;
}

export const NotebookReader: React.FC<NotebookReaderProps> = ({
  document,
  content,
  isTeacher = false,
  onBack,
  onContentUpdated
}) => {
  const canDownload = isTeacher || Boolean(document.allowDownload);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(document.isBookmarked || false);
  const [page, setPage] = useState<number>(content.pageNumber || 1);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(content.title);
  const [editSubtitle, setEditSubtitle] = useState(content.subtitle || '');
  const [editSectionTitle, setEditSectionTitle] = useState(content.sections?.[0]?.title || '1. Key Notes');
  const [editIntro, setEditIntro] = useState(content.sections?.[0]?.intro || '');
  const [editPoints, setEditPoints] = useState((content.sections?.[0]?.items || []).map((i) => i.text).join('\n'));
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleBookmark = async () => {
    const next = !isBookmarked;
    setIsBookmarked(next);
    try {
      const res = await api.toggleBookmark(document.id);
      if (res.success !== undefined) {
        setIsBookmarked(res.isBookmarked);
      }
    } catch {
      // revert on error
      setIsBookmarked(!next);
    }
  };

  // Text to speech function
  const handleToggleSpeech = () => {
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported on this browser.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const fullText = `${content.title}. ${content.subtitle}. ${content.sections.map(s => 
      `${s.title}. ${s.intro || ''}. ${s.items.map(i => i.text).join('. ')}`
    ).join('. ')}`;

    const utterance = new SpeechSynthesisUtterance(fullText);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };

  const handleDownload = () => {
    window.print();
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#E5E9F0]">
      {/* Reader Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-3 sm:px-4 py-2.5 border-b border-slate-200 flex items-center justify-between shadow-xs print:hidden">
        <div className="flex items-center gap-2">
          <button
            onClick={onBack}
            aria-label="Go back"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <div className="flex flex-col truncate max-w-[160px] sm:max-w-xs">
            <span className="font-bold text-slate-900 text-sm truncate">
              {content.title}
            </span>
            <span className="text-[11px] text-slate-500 truncate">
              Teachback Smart Notes · Page {page} of {content.totalPages}
            </span>
          </div>
        </div>

        {/* Action Tools */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleToggleSpeech}
            title={isSpeaking ? 'Stop reading' : 'Read notes aloud (Text-to-Speech)'}
            className={`p-2 rounded-xl transition-all ${
              isSpeaking
                ? 'bg-rose-100 text-rose-600 animate-pulse'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={handleToggleBookmark}
            title="Bookmark note"
            className={`p-2 rounded-xl transition-all ${
              isBookmarked
                ? 'bg-purple-100 text-purple-600'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-purple-600' : ''}`} />
          </button>

          <div className="hidden sm:flex items-center gap-1 border-l border-slate-200 pl-1.5 ml-1">
            <button
              onClick={() => setZoomLevel(Math.max(85, zoomLevel - 10))}
              title="Zoom out"
              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-slate-500 w-9 text-center">
              {zoomLevel}%
            </span>
            <button
              onClick={() => setZoomLevel(Math.min(130, zoomLevel + 10))}
              title="Zoom in"
              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {isTeacher && (
            <button
              onClick={() => setIsEditing(!isEditing)}
              title="Customize Note Content"
              className={`p-2 rounded-xl transition-all ${
                isEditing ? 'bg-amber-100 text-amber-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {isEditing ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
            </button>
          )}

          {canDownload && (
            <button
              onClick={handleDownload}
              title="Download PDF or Print"
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-all"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {isEditing && isTeacher && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editTitle.trim()) return;
            setSavingEdit(true);
            try {
              const res = await api.updateDocument(document.id, {
                title: editTitle.trim(),
                subtitle: editSubtitle.trim(),
                sectionTitle: editSectionTitle.trim(),
                intro: editIntro.trim(),
                points: editPoints.trim()
              });
              if (res.content && onContentUpdated) {
                onContentUpdated(res.content);
              }
              setIsEditing(false);
            } finally {
              setSavingEdit(false);
            }
          }}
          className="max-w-2xl w-full mx-auto mt-3 p-4 bg-white rounded-2xl border border-amber-300 shadow-md flex flex-col gap-2.5 print:hidden"
        >
          <h3 className="text-sm font-bold text-slate-800">Customize Note Content</h3>
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Title *"
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
            required
          />
          <input
            type="text"
            value={editSubtitle}
            onChange={(e) => setEditSubtitle(e.target.value)}
            placeholder="Subtitle"
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <input
            type="text"
            value={editSectionTitle}
            onChange={(e) => setEditSectionTitle(e.target.value)}
            placeholder="Section Heading"
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <textarea
            value={editIntro}
            onChange={(e) => setEditIntro(e.target.value)}
            placeholder="Introductory paragraph"
            rows={2}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <textarea
            value={editPoints}
            onChange={(e) => setEditPoints(e.target.value)}
            placeholder="Bullet points (one per line)"
            rows={5}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIsEditing(false)} className="px-3 py-1.5 text-xs font-semibold text-slate-500">Cancel</button>
            <button type="submit" disabled={savingEdit} className="px-4 py-1.5 bg-amber-600 text-white text-xs font-bold rounded-xl">
              {savingEdit ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </form>
      )}

      {/* Main Ruled Notebook Sheet (Matching Image 6 Exactly) */}
      <main className="flex-1 p-2 sm:p-5 flex justify-center overflow-auto">
        <div
          style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
          className="w-full max-w-2xl bg-white shadow-xl rounded-sm transition-transform duration-200 my-2"
        >
          {/* Authentic Notebook Paper Container */}
          <div className="notebook-paper relative min-h-[950px] p-4 sm:p-8 pt-8 text-slate-800 font-kalam">
            {/* Red left margin guide line (visible over ruled lines) */}
            <div className="absolute top-0 bottom-0 left-[3.2rem] w-[1.5px] bg-red-400/70 pointer-events-none"></div>

            {/* Note Header (Image 6) */}
            <div className="mb-6 pl-8 sm:pl-10">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#C82A2A] font-kalam tracking-wide leading-tight wavy-underline">
                {content.title}
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-500 italic mt-2.5 font-hand tracking-wider">
                {content.subtitle}
              </p>
            </div>

            {/* Section 1: Meaning of Moral Education (Image 6) */}
            {content.sections?.[0] && (
              <div className="mb-8 pl-8 sm:pl-10">
                {/* Heading with Green Arrow */}
                <h2 className="text-lg sm:text-xl font-bold text-[#C82A2A] flex items-center gap-2 mb-1.5 font-kalam">
                  <span className="text-emerald-700 text-base">➤</span>
                  {content.sections[0].title}
                </h2>

                {/* Definition paragraph with highlighter */}
                {content.sections[0].intro && (
                  <p className="text-[15px] sm:text-[16px] text-[#1E3A8A] font-semibold leading-[2.2rem] mb-2 font-hand text-justify pr-2">
                    Moral Education: Education developing{' '}
                    <span className="highlighter-yellow text-slate-900 font-bold">
                      {content.sections[0].introHighlight || 'ethical judgement'}
                    </span>
                    , responsible conduct and concern for others.
                  </p>
                )}

                {/* Bullet items with yellow highlighter on keywords (Image 6) */}
                <ul className="flex flex-col text-[14.5px] sm:text-[15.5px] text-slate-700 leading-[2.2rem] list-none pr-2">
                  {content.sections[0].items.map((item) => {
                    const text = item.text;
                    const keyword = item.highlightedWord;

                    if (!keyword || !text.includes(keyword)) {
                      return (
                        <li key={item.id} className="flex items-baseline gap-2 text-justify">
                          <span className="text-amber-500 font-bold shrink-0">•</span>
                          <span className="flex-1 text-justify">{text}</span>
                        </li>
                      );
                    }

                    const parts = text.split(keyword);
                    return (
                      <li key={item.id} className="flex items-baseline gap-2 text-justify">
                        <span className="text-amber-500 font-bold shrink-0">•</span>
                        <span className="flex-1 text-justify">
                          {parts[0]}
                          <span className="highlighter-yellow font-bold text-slate-900">
                            {keyword}
                          </span>
                          {parts[1]}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Footer stamp matching Image 6 ("Made with Teachback · 1/8") */}
            <div className="flex justify-end my-4 pr-4">
              <span className="text-xs sm:text-[13px] text-slate-400 font-medium italic font-hand">
                {content.footerNote || `Made with Teachback · ${page}/${content.totalPages}`}
              </span>
            </div>

            {/* Section 2: Aims and Importance (Image 6) */}
            {content.sections?.[1] && (
              <div className="mt-6 mb-8 pl-8 sm:pl-10">
                {/* Heading with Green Arrow */}
                <h2 className="text-lg sm:text-xl font-bold text-[#C82A2A] flex items-center gap-2 mb-1.5 font-kalam">
                  <span className="text-emerald-700 text-base">➤</span>
                  {content.sections[1].title}
                </h2>

                {/* Bullet items with yellow highlighter on keywords (Image 6) */}
                <ul className="flex flex-col text-[14.5px] sm:text-[15.5px] text-slate-700 leading-[2.2rem] list-none pr-2">
                  {content.sections[1].items.map((item) => {
                    const text = item.text;
                    const keyword = item.highlightedWord;

                    if (!keyword || !text.includes(keyword)) {
                      return (
                        <li key={item.id} className="flex items-baseline gap-2 text-justify">
                          <span className="text-amber-500 font-bold shrink-0">•</span>
                          <span className="flex-1 text-justify">{text}</span>
                        </li>
                      );
                    }

                    const parts = text.split(keyword);
                    return (
                      <li key={item.id} className="flex items-baseline gap-2 text-justify">
                        <span className="text-amber-500 font-bold shrink-0">•</span>
                        <span className="flex-1 text-justify">
                          {parts[0]}
                          <span className="highlighter-yellow font-bold text-slate-900">
                            {keyword}
                          </span>
                          {parts[1]}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Sticky Page Navigator */}
      <footer className="sticky bottom-0 z-30 bg-white/95 backdrop-blur-md px-4 py-2 border-t border-slate-200 flex items-center justify-between print:hidden">
        <button
          onClick={() => setPage(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold text-slate-700 transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>

        <span className="text-xs font-bold text-slate-600">
          Page {page} of {content.totalPages}
        </span>

        <button
          onClick={() => setPage(Math.min(content.totalPages, page + 1))}
          disabled={page >= content.totalPages}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-xs font-bold text-white transition-all shadow-xs"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
};
