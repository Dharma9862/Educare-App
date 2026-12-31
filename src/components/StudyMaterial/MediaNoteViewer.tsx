import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Download,
  Bookmark,
  FileText,
  Loader2,
  Play,
  Pause,
  ChevronsLeft,
  ChevronsRight,
  Lock,
  Unlock,
  Maximize,
  Minimize,
  RotateCw,
  Volume2,
  VolumeX
} from 'lucide-react';
import { StudyDocument } from '../../types';
import { api } from '../../services/api';

interface MediaNoteViewerProps {
  document: StudyDocument;
  isTeacher?: boolean;
  canManageDownloads?: boolean;
  onBack: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const MediaNoteViewer: React.FC<MediaNoteViewerProps> = ({
  document,
  isTeacher = false,
  canManageDownloads = false,
  onBack
}) => {
  const isStreamable = document.mediaType === 'video' || document.mediaType === 'pdf';
  const directUrl = document.fileId ? api.getDirectMediaUrl(document.fileId) : null;

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(!isStreamable);
  const [error, setError] = useState<string | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(document.isBookmarked || false);
  const [allowDownload, setAllowDownload] = useState(Boolean(document.allowDownload));
  const canDownload = isTeacher || allowDownload;

  // Reference-Matched Fullscreen Video Player State
  const videoContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);
  const skipBadgeTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [skipFeedback, setSkipFeedback] = useState<{ side: 'left' | 'right'; seconds: number } | null>(null);

  useEffect(() => {
    if (isStreamable) {
      setLoading(false);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;

    async function load() {
      if (!document.fileId) {
        setError('File unavailable.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const url = await api.fetchMediaBlobUrl(document.fileId);
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      } catch {
        if (active) setError('Unable to load this study file.');
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [document.fileId, isStreamable]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(window.document.fullscreenElement));
    };
    window.document.addEventListener('fullscreenchange', onFsChange);
    return () => window.document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const scheduleAutoHide = () => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 3500);
  };

  const revealControls = () => {
    setShowControls(true);
    scheduleAutoHide();
  };

  useEffect(() => {
    if (isPlaying && showControls) {
      scheduleAutoHide();
    }
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, showControls]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      if (skipBadgeTimerRef.current) window.clearTimeout(skipBadgeTimerRef.current);
    };
  }, []);

  const activeMediaUrl = isStreamable ? directUrl : blobUrl;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.playbackRate = playbackRate;
      v.play().catch(() => {});
    } else {
      v.pause();
    }
    revealControls();
  };

  const triggerSkipFeedback = (side: 'left' | 'right', deltaAbs: number) => {
    setSkipFeedback((prev) => ({
      side,
      seconds: prev && prev.side === side ? prev.seconds + deltaAbs : deltaAbs
    }));
    if (skipBadgeTimerRef.current) {
      window.clearTimeout(skipBadgeTimerRef.current);
    }
    skipBadgeTimerRef.current = window.setTimeout(() => {
      setSkipFeedback(null);
    }, 750);
  };

  const skipSeconds = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    const maxDur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : Number.MAX_SAFE_INTEGER;
    const target = Math.max(0, Math.min(maxDur, v.currentTime + delta));
    v.currentTime = target;
    setCurrentTime(target);
    triggerSkipFeedback(delta < 0 ? 'left' : 'right', Math.abs(delta));
    revealControls();
  };

  const handleVideoSurfaceTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isLocked) {
      revealControls();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const side: 'left' | 'right' = clickX < rect.width / 2 ? 'left' : 'right';
    const now = Date.now();
    const last = lastTapRef.current;

    if (last && last.side === side && now - last.time <= 280) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: now, side };
      skipSeconds(side === 'left' ? -10 : 10);
      return;
    }

    lastTapRef.current = { time: now, side };
    if (singleTapTimerRef.current) {
      window.clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = window.setTimeout(() => {
      togglePlay();
      singleTapTimerRef.current = null;
    }, 230);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    setCurrentTime(next);
    if (videoRef.current && Number.isFinite(next)) {
      videoRef.current.currentTime = next;
    }
    revealControls();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !isMuted;
    v.muted = next;
    setIsMuted(next);
    revealControls();
  };

  const cycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2, 0.75];
    const currentIndex = speeds.indexOf(playbackRate);
    const next = speeds[(currentIndex + 1) % speeds.length];
    setPlaybackRate(next);
    if (videoRef.current) {
      videoRef.current.playbackRate = next;
    }
    revealControls();
  };

  const toggleFullscreen = async () => {
    const el = videoContainerRef.current;
    if (!el) return;
    try {
      if (window.document.fullscreenElement) {
        await window.document.exitFullscreen();
        try {
          (window.screen?.orientation as any)?.unlock?.();
        } catch {}
      } else {
        await el.requestFullscreen();
        try {
          await (window.screen?.orientation as any)?.lock?.('landscape');
        } catch {}
      }
    } catch {
      // Fullscreen blocked or orientation lock unsupported
    }
    revealControls();
  };

  const handleVideoKeyDown = (e: React.KeyboardEvent) => {
    if (isLocked) return;
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      skipSeconds(-10);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      skipSeconds(10);
    } else if (e.key.toLowerCase() === 'm') {
      toggleMute();
    } else if (e.key.toLowerCase() === 'f') {
      toggleFullscreen();
    }
  };

  const handleToggleBookmark = async () => {
    const next = !isBookmarked;
    setIsBookmarked(next);
    try {
      const res = await api.toggleBookmark(document.id);
      if (res.success !== undefined) {
        setIsBookmarked(res.isBookmarked);
      }
    } catch {
      setIsBookmarked(!next);
    }
  };

  const handleToggleDownloadPermission = async () => {
    const next = !allowDownload;
    setAllowDownload(next);
    try {
      const res = await api.setDocumentDownloadPermission(document.id, next);
      if (res.success) {
        setAllowDownload(Boolean(res.allowDownload));
      } else {
        setAllowDownload(!next);
      }
    } catch {
      setAllowDownload(!next);
    }
  };

  const handleDownload = () => {
    if (!activeMediaUrl || !canDownload) return;
    const separator = activeMediaUrl.includes('?') ? '&' : '?';
    const downloadUrl = isStreamable ? `${activeMediaUrl}${separator}download=1` : activeMediaUrl;
    const a = window.document.createElement('a');
    a.href = downloadUrl;
    a.download = document.title || 'educare-note';
    window.document.body.appendChild(a);
    a.click();
    window.document.body.removeChild(a);
  };

  // Dedicated Full-Screen Overlay Video Player (matching reference screenshot)
  if (document.mediaType === 'video' && activeMediaUrl) {
    return (
      <div
        ref={videoContainerRef}
        tabIndex={0}
        onKeyDown={handleVideoKeyDown}
        onMouseMove={() => revealControls()}
        onClick={handleVideoSurfaceTap}
        onContextMenu={!canDownload ? (e) => e.preventDefault() : undefined}
        className="fixed inset-0 z-50 bg-black text-white overflow-hidden select-none flex items-center justify-center focus:outline-none"
      >
        {/* Video Element (supports both Portrait & Landscape, plus 90° manual rotation) */}
        <video
          ref={videoRef}
          src={activeMediaUrl}
          autoPlay
          preload="auto"
          playsInline
          controlsList={!canDownload ? 'nodownload' : undefined}
          onPlay={() => {
            setIsPlaying(true);
            if (videoRef.current) videoRef.current.playbackRate = playbackRate;
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setShowControls(true);
          }}
          onTimeUpdate={(e) => {
            if (!isSeeking) {
              setCurrentTime(e.currentTarget.currentTime);
            }
          }}
          onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
            e.currentTarget.playbackRate = playbackRate;
          }}
          onLoadedData={(e) => {
            if (e.currentTarget.duration) {
              setDuration(e.currentTarget.duration);
            }
          }}
          style={{
            transform: `${isFlipped ? 'scaleX(-1) ' : ''}rotate(${rotationDeg}deg)`
          }}
          className={`${
            rotationDeg % 180 !== 0
              ? 'w-[100dvh] h-[100dvw] max-w-none max-h-none'
              : 'w-full h-full'
          } object-contain transition-transform duration-300 pointer-events-none`}
        />

        {/* Double-Tap Skip Feedback Overlay */}
        {skipFeedback && (
          <div
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center gap-1 px-6 py-4 rounded-full bg-black/65 backdrop-blur-sm text-white shadow-2xl animate-pulse ${
              skipFeedback.side === 'left' ? 'left-8 sm:left-16' : 'right-8 sm:right-16'
            }`}
          >
            {skipFeedback.side === 'left' ? (
              <ChevronsLeft className="w-8 h-8 stroke-[2.4]" />
            ) : (
              <ChevronsRight className="w-8 h-8 stroke-[2.4]" />
            )}
            <span className="text-xs font-extrabold tracking-wide">
              {skipFeedback.side === 'left' ? `-${skipFeedback.seconds}s` : `+${skipFeedback.seconds}s`}
            </span>
          </div>
        )}

        {/* Locked State Unlock Pill */}
        {isLocked && showControls && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsLocked(false);
              revealControls();
            }}
            className="absolute bottom-6 left-5 z-30 p-3 rounded-2xl bg-black/70 border border-white/25 text-white flex items-center gap-2 text-xs font-bold shadow-lg"
          >
            <Lock className="w-5 h-5" />
            <span>Tap to Unlock</span>
          </button>
        )}

        {/* Un-locked Full Overlay Controls */}
        {!isLocked && showControls && (
          <>
            {/* Top Bar */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-0 left-0 right-0 z-20 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-4 pt-3.5 pb-8 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBack();
                  }}
                  aria-label="Go back"
                  className="p-2 rounded-full hover:bg-white/15 active:scale-90 text-white transition-all shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-6 h-6 stroke-[2.2]" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-bold text-white truncate">
                    {document.title}
                  </h1>
                  <p className="text-xs text-slate-300 truncate">
                    {document.type} · {document.size}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {isTeacher && canManageDownloads && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleDownloadPermission();
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      allowDownload
                        ? 'bg-emerald-600/90 border-emerald-400 text-white'
                        : 'bg-black/60 border-white/30 text-slate-200'
                    }`}
                  >
                    {allowDownload ? 'DL: ON' : 'DL: OFF'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    cycleSpeed();
                  }}
                  title="Playback Speed"
                  className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 active:scale-95 text-xs font-extrabold text-white cursor-pointer"
                >
                  {playbackRate}x
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleBookmark();
                  }}
                  title="Bookmark"
                  className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer"
                >
                  <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsFlipped((prev) => !prev);
                    revealControls();
                  }}
                  className={`px-3 py-1 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
                    isFlipped
                      ? 'bg-white text-black border-white'
                      : 'bg-black/40 text-white border-white/70 hover:bg-white/15'
                  }`}
                >
                  Flip
                </button>
              </div>
            </div>

            {/* Center Rewind / Play-Pause / Forward Controls */}
            <div
              className="absolute inset-0 z-10 flex items-center justify-center gap-12 sm:gap-20 pointer-events-none"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  skipSeconds(-10);
                }}
                aria-label="Rewind 10 seconds"
                className="pointer-events-auto p-3 rounded-full bg-black/40 hover:bg-black/65 text-white transition-transform active:scale-90 cursor-pointer"
              >
                <ChevronsLeft className="w-8 h-8 stroke-[2.4]" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="pointer-events-auto w-16 h-16 rounded-full bg-white hover:bg-slate-100 text-slate-900 flex items-center justify-center shadow-2xl transition-transform active:scale-95 cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-7 h-7 fill-slate-900" />
                ) : (
                  <Play className="w-7 h-7 fill-slate-900 ml-1" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  skipSeconds(10);
                }}
                aria-label="Forward 10 seconds"
                className="pointer-events-auto p-3 rounded-full bg-black/40 hover:bg-black/65 text-white transition-transform active:scale-90 cursor-pointer"
              >
                <ChevronsRight className="w-8 h-8 stroke-[2.4]" />
              </button>
            </div>

            {/* Bottom Bar */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pt-8 pb-4 flex flex-col gap-2"
            >
              {/* Timestamp & Rotate Icon */}
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span className="font-mono tracking-wide">
                  {formatTime(currentTime)} - {formatTime(duration)}
                </span>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="p-1 text-white/90 hover:text-white"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRotationDeg((prev) => (prev + 90) % 360);
                      revealControls();
                    }}
                    title="Rotate video"
                    className="p-1 text-white/90 hover:text-white cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* White Seek Slider / Timeline */}
              {(() => {
                const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
                const progressPct = safeDuration > 0 ? Math.min(100, Math.max(0, (currentTime / safeDuration) * 100)) : 0;
                return (
                  <input
                    type="range"
                    min={0}
                    max={safeDuration > 0 ? safeDuration : 100}
                    step={0.1}
                    value={safeDuration > 0 ? Math.min(currentTime, safeDuration) : 0}
                    onPointerDown={() => setIsSeeking(true)}
                    onPointerUp={() => setIsSeeking(false)}
                    onTouchStart={() => setIsSeeking(true)}
                    onTouchEnd={() => setIsSeeking(false)}
                    onMouseDown={() => setIsSeeking(true)}
                    onMouseUp={() => setIsSeeking(false)}
                    onChange={handleSeek}
                    aria-label="Seek video"
                    style={{
                      background: `linear-gradient(to right, #ffffff ${progressPct}%, rgba(255,255,255,0.28) ${progressPct}%)`
                    }}
                    className="w-full h-1.5 rounded-full appearance-none accent-white cursor-pointer"
                  />
                );
              })()}

              {/* Bottom Left Lock & Fullscreen Icons (plus Download only if allowed) */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setIsLocked(true)}
                    title="Lock screen controls"
                    className="p-1 text-white/90 hover:text-white"
                  >
                    <Unlock className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    className="p-1 text-white/90 hover:text-white"
                  >
                    {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                  </button>
                </div>

                {canDownload && (
                  <button
                    type="button"
                    onClick={handleDownload}
                    title="Download video"
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // Standard Viewer for PDF and Image Notes
  return (
    <div className="flex flex-col min-h-screen bg-slate-900 text-white">
      <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-md px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            aria-label="Go back"
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-white truncate">
              {document.title}
            </h1>
            <span className="text-[11px] text-slate-400">
              {document.type} · {document.size}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isTeacher && canManageDownloads && (
            <button
              onClick={handleToggleDownloadPermission}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                allowDownload
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {allowDownload ? 'Student Download: ON' : 'Student Download: OFF'}
            </button>
          )}
          <button
            onClick={handleToggleBookmark}
            title="Bookmark note"
            className={`p-2 rounded-xl transition-colors ${
              isBookmarked ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-white' : ''}`} />
          </button>
          {activeMediaUrl && canDownload && (
            <button
              onClick={handleDownload}
              title="Download file"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Download</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-3 sm:p-6">
        {loading ? (
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
            <span className="text-xs font-semibold">Loading {document.type}...</span>
          </div>
        ) : error || !activeMediaUrl ? (
          <div className="p-6 rounded-3xl bg-slate-800 border border-slate-700 text-center text-sm text-rose-300">
            {error || 'File unavailable.'}
          </div>
        ) : document.mediaType === 'pdf' ? (
          <div className="w-full max-w-4xl h-[82vh] bg-white rounded-2xl overflow-hidden shadow-2xl">
            <iframe
              src={canDownload ? activeMediaUrl : `${activeMediaUrl}#toolbar=0&navpanes=0`}
              title={document.title}
              className="w-full h-full border-0"
            />
          </div>
        ) : document.mediaType === 'image' ? (
          <div className="max-w-4xl w-full flex flex-col items-center justify-center">
            <img
              src={activeMediaUrl}
              alt={document.title}
              className="max-h-[82vh] max-w-full object-contain rounded-2xl shadow-2xl border border-slate-800"
            />
          </div>
        ) : (
          <div className="p-6 rounded-3xl bg-slate-800 text-slate-300 text-sm flex items-center gap-2">
            <FileText className="w-5 h-5" />
            <span>Tap Download to open this file.</span>
          </div>
        )}
      </main>
    </div>
  );
};
