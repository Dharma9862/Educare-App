import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Users,
  Hand,
  MessageSquare,
  Send,
  Sparkles,
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  PenTool,
  Radio,
  VolumeX,
  Volume2,
  BarChart3,
  Power,
  Check,
  X,
  Eraser,
  Maximize,
  Minimize,
  FileUp,
  Highlighter,
  Undo2,
  FileText,
  Minus,
  Square,
  Circle,
  ArrowUpRight,
  Brush,
  Download,
  SlidersHorizontal,
  Clock
} from 'lucide-react';
import { LiveClass } from '../../types';
import { api } from '../../services/api';

interface LiveClassRoomProps {
  liveClass: LiveClass;
  isTeacher?: boolean;
  userName?: string;
  onLeave: () => void;
}

interface LiveComment {
  id: string;
  user: string;
  role: 'Teacher' | 'Student';
  text: string;
  time: string;
}

interface RaisedHand {
  id: string;
  peerId: string;
  name: string;
  allowed: boolean;
}

interface LivePoll {
  id: string;
  question: string;
  votes: Record<string, number>;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

export const LiveClassRoom: React.FC<LiveClassRoomProps> = ({
  liveClass,
  isTeacher = false,
  userName = 'You',
  onLeave
}) => {
  const peerIdRef = useRef<string>(`${isTeacher ? 'host' : 'stu'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const roomContainerRef = useRef<HTMLDivElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const hostPeerIdRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const [viewerCount, setViewerCount] = useState<number>(liveClass.viewerCount || 0);
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [inputVal, setInputVal] = useState('');

  // Stream & Media Status
  const [mediaStatus, setMediaStatus] = useState<string>(isTeacher ? 'Starting camera & mic...' : 'Connecting to live stream...');
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [needsAudioTap, setNeedsAudioTap] = useState(false);
  const [classEndedByHost, setClassEndedByHost] = useState(false);
  const [classEndedReason, setClassEndedReason] = useState('The teacher has ended this live session.');
  const [autoEnded, setAutoEnded] = useState(false);
  const [endsAt, setEndsAt] = useState<number | null>(
    typeof liveClass.endsAt === 'number' && Number.isFinite(liveClass.endsAt) ? liveClass.endsAt : null
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(() => {
    if (typeof liveClass.endsAt === 'number' && Number.isFinite(liveClass.endsAt)) {
      return Math.max(0, Math.floor((liveClass.endsAt - Date.now()) / 1000));
    }
    return null;
  });

  // Synchronized Room State
  const [isBroadcasting, setIsBroadcasting] = useState(true);
  const [stageMode, setStageMode] = useState<'stream' | 'whiteboard' | 'screen'>('stream');
  const [chatMuted, setChatMuted] = useState(false);
  const [studentsMuted, setStudentsMuted] = useState(true);
  const [raisedHandsList, setRaisedHandsList] = useState<RaisedHand[]>([]);
  const [activePoll, setActivePoll] = useState<LivePoll | null>(null);

  // Teacher-only state
  const [isRecording, setIsRecording] = useState(false);
  const [teacherTab, setTeacherTab] = useState<'chat' | 'hands' | 'poll'>('chat');
  const [pollQuestion, setPollQuestion] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  // Student-only state
  const [handRaised, setHandRaised] = useState(false);
  const [studentAudioMuted, setStudentAudioMuted] = useState(false);
  const [studentMicOn, setStudentMicOn] = useState(false);
  const [studentVoted, setStudentVoted] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isAllowedToSpeak =
    !studentsMuted ||
    raisedHandsList.some((h) => h.peerId === peerIdRef.current && h.allowed);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    if (!roomContainerRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await roomContainerRef.current.requestFullscreen();
      }
    } catch {
      // ignore if fullscreen blocked
    }
  };

  // Whiteboard Canvas & Presentation State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const activeStrokeIdRef = useRef<string | null>(null);
  const [penColor, setPenColor] = useState('#7c3aed');
  const [penSize, setPenSize] = useState(4);
  const [penOpacity, setPenOpacity] = useState(100);
  const [penTool, setPenTool] = useState<
    'pen' | 'marker' | 'highlighter' | 'line' | 'rect' | 'circle' | 'arrow' | 'eraser'
  >('pen');
  const [showPenPanel, setShowPenPanel] = useState(true);
  const [showAudioAdjust, setShowAudioAdjust] = useState(false);
  const [micVolume, setMicVolume] = useState(100);
  const [speakerVolume, setSpeakerVolume] = useState(100);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const shapeSnapshotRef = useRef<ImageData | null>(null);
  const [presentation, setPresentation] = useState<{
    kind: 'pdf' | 'image' | 'doc';
    title: string;
    fileUrl?: string;
    textContent?: string;
  } | null>(null);
  const [importingPres, setImportingPres] = useState(false);
  const [annotatePdfMode, setAnnotatePdfMode] = useState(true);

  const sendSignal = useCallback(
    (type: string, payload?: any, targetPeerId?: string) => {
      return api
        .sendLiveClassSignal(liveClass.id, {
          type,
          peerId: peerIdRef.current,
          targetPeerId,
          payload
        })
        .catch(() => {});
    },
    [liveClass.id]
  );

  // Helper: Draw segment on canvas (supports Pen, Highlighter, and Eraser)
  const drawSegment = useCallback(
    (x1: number, y1: number, x2: number, y2: number, color = '#7c3aed', size = 4, isEraser = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = size;
      if (isEraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = color;
      }
      ctx.beginPath();
      ctx.moveTo(x1 * canvas.width, y1 * canvas.height);
      ctx.lineTo(x2 * canvas.width, y2 * canvas.height);
      ctx.stroke();
      ctx.restore();
    },
    []
  );

  const replayStrokes = useCallback(
    (strokes: any[]) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      (strokes || []).forEach((s) => {
        drawSegment(s.x1, s.y1, s.x2, s.y2, s.color, s.size, s.isEraser);
      });
    },
    [drawSegment]
  );

  // Teacher: Create WebRTC Offer for a joining student
  const createOfferForStudent = useCallback(
    async (studentPeerId: string) => {
      const existing = peerConnectionsRef.current.get(studentPeerId);
      if (existing) {
        existing.close();
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);
      peerConnectionsRef.current.set(studentPeerId, pc);

      const stream = screenStreamRef.current || localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendSignal('webrtc-ice', e.candidate.toJSON(), studentPeerId);
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendSignal('webrtc-offer', offer, studentPeerId);
    },
    [sendSignal]
  );

  // Teacher: Start real camera + mic stream on mount
  useEffect(() => {
    if (!isTeacher) return;
    let active = true;

    async function initTeacherMedia() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaStatus('Camera/Mic unavailable in this browser — Whiteboard & Live Chat active');
        setCamOn(false);
        setMicOn(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setMediaStatus('Live Camera & Mic Active');
      } catch {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
          if (!active) {
            audioOnly.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = audioOnly;
          setCamOn(false);
          setMediaStatus('Audio Live (Camera unavailable/denied)');
        } catch {
          setCamOn(false);
          setMicOn(false);
          setMediaStatus('Camera/Mic permission denied — Whiteboard & Live Chat active');
        }
      }
    }

    initTeacherMedia();

    return () => {
      active = false;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      peerConnectionsRef.current.forEach((pc) => pc.close());
      peerConnectionsRef.current.clear();
    };
  }, [isTeacher]);

  // Attach local stream when switching back to 'stream' or 'screen' mode
  useEffect(() => {
    if (isTeacher && localVideoRef.current) {
      const activeStream = stageMode === 'screen' ? screenStreamRef.current : localStreamRef.current;
      if (activeStream && localVideoRef.current.srcObject !== activeStream) {
        localVideoRef.current.srcObject = activeStream;
        localVideoRef.current.play().catch(() => {});
      }
    }
  }, [isTeacher, stageMode]);

  // Attach remote stream to video element whenever stageMode switches back from whiteboard
  useEffect(() => {
    if (!isTeacher && remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      remoteVideoRef.current.play().catch(() => {});
    }
  }, [isTeacher, stageMode, hasRemoteStream]);

  // Real-time SSE + WebRTC Signaling Effect (Both Teacher & Student)
  useEffect(() => {
    const url = api.getLiveClassEventsUrl(liveClass.id, peerIdRef.current);
    const es = new EventSource(url);

    es.addEventListener('room-state', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      setIsBroadcasting(Boolean(data.isBroadcasting));
      setStageMode(data.stageMode || 'stream');
      setChatMuted(Boolean(data.chatMuted));
      setStudentsMuted(Boolean(data.studentsMuted));
      setComments(data.comments || []);
      setRaisedHandsList(data.raisedHands || []);
      setActivePoll(data.activePoll || null);
      setPresentation(data.presentation || null);
      setViewerCount(Number(data.viewerCount || 0));
      if (typeof data.endsAt === 'number' && Number.isFinite(data.endsAt)) {
        setEndsAt(data.endsAt);
        setRemainingSeconds(Math.max(0, Math.floor((data.endsAt - Date.now()) / 1000)));
      }
      if (Array.isArray(data.strokes) && data.strokes.length > 0) {
        setTimeout(() => replayStrokes(data.strokes), 80);
      }
      if (!isTeacher) {
        hostPeerIdRef.current = data.hostPeerId || null;
        setMediaStatus(data.hostPeerId ? 'Connecting to Teacher stream...' : 'Waiting for Teacher to start stream...');
      }
    });

    es.addEventListener('peer-join', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      setViewerCount(Number(data.viewerCount || 0));
      if (isTeacher && data.peerId) {
        createOfferForStudent(data.peerId);
      }
    });

    es.addEventListener('host-ready', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      setViewerCount(Number(data.viewerCount || 0));
      if (!isTeacher) {
        hostPeerIdRef.current = data.hostPeerId || null;
        setMediaStatus('Teacher joined — connecting stream...');
      }
    });

    es.addEventListener('peer-leave', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      setViewerCount(Number(data.viewerCount || 0));
      if (data.peerId) {
        const pc = peerConnectionsRef.current.get(data.peerId);
        pc?.close();
        peerConnectionsRef.current.delete(data.peerId);
      }
    });

    es.addEventListener('webrtc-offer', async (e: MessageEvent) => {
      const { fromPeerId, payload } = JSON.parse(e.data);
      if (!fromPeerId || !payload) return;

      let pc = peerConnectionsRef.current.get(fromPeerId);
      if (!pc) {
        pc = new RTCPeerConnection(RTC_CONFIG);
        peerConnectionsRef.current.set(fromPeerId, pc);

        pc.ontrack = (ev) => {
          const incomingStream = ev.streams?.[0] || null;
          if (!isTeacher) {
            if (!remoteStreamRef.current) {
              remoteStreamRef.current = new MediaStream();
            }
            if (incomingStream) {
              // Keep latest video/audio tracks synced cleanly
              remoteStreamRef.current = incomingStream;
            } else {
              const existingTracks = remoteStreamRef.current.getTracks();
              if (!existingTracks.some((t) => t.id === ev.track.id)) {
                remoteStreamRef.current.addTrack(ev.track);
              }
            }
            if (remoteAudioRef.current) {
              remoteAudioRef.current.srcObject = remoteStreamRef.current;
              remoteAudioRef.current.muted = studentAudioMuted;
              remoteAudioRef.current.volume = speakerVolume / 100;
              remoteAudioRef.current.play().catch(() => {
                setNeedsAudioTap(true);
              });
            }
            if (ev.track.kind === 'video' || remoteStreamRef.current.getVideoTracks().length > 0) {
              setHasRemoteStream(true);
              setMediaStatus('Live Stream Connected');
            }
            if (remoteVideoRef.current) {
              remoteVideoRef.current.srcObject = remoteStreamRef.current;
              remoteVideoRef.current.play().catch(() => {});
            }
          } else if (remoteAudioRef.current && ev.track.kind === 'audio') {
            remoteAudioRef.current.srcObject = incomingStream || new MediaStream([ev.track]);
            remoteAudioRef.current.muted = false;
            remoteAudioRef.current.volume = speakerVolume / 100;
            remoteAudioRef.current.play().catch(() => {});
          }
        };

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            sendSignal('webrtc-ice', ev.candidate.toJSON(), fromPeerId);
          }
        };
      }

      if (!isTeacher) {
        hostPeerIdRef.current = fromPeerId;
      }

      await pc.setRemoteDescription(new RTCSessionDescription(payload));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal('webrtc-answer', answer, fromPeerId);
    });

    es.addEventListener('webrtc-answer', async (e: MessageEvent) => {
      const { fromPeerId, payload } = JSON.parse(e.data);
      const pc = peerConnectionsRef.current.get(fromPeerId);
      if (pc && pc.signalingState !== 'stable') {
        await pc.setRemoteDescription(new RTCSessionDescription(payload)).catch(() => {});
      }
    });

    es.addEventListener('webrtc-ice', async (e: MessageEvent) => {
      const { fromPeerId, payload } = JSON.parse(e.data);
      const pc = peerConnectionsRef.current.get(fromPeerId);
      if (pc && payload) {
        await pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
      }
    });

    es.addEventListener('chat-message', (e: MessageEvent) => {
      const msg: LiveComment = JSON.parse(e.data);
      setComments((prev) => (prev.some((c) => c.id === msg.id) ? prev : [...prev, msg]));
    });

    es.addEventListener('hands-updated', (e: MessageEvent) => {
      const { raisedHands } = JSON.parse(e.data);
      setRaisedHandsList(raisedHands || []);
      if (!isTeacher) {
        const stillRaised = (raisedHands || []).some((h: RaisedHand) => h.peerId === peerIdRef.current);
        setHandRaised(stillRaised);
      }
    });

    es.addEventListener('poll-updated', (e: MessageEvent) => {
      const { activePoll: nextPoll } = JSON.parse(e.data);
      setActivePoll(nextPoll || null);
      if (!nextPoll) setStudentVoted(null);
    });

    es.addEventListener('state-updated', (e: MessageEvent) => {
      const data = JSON.parse(e.data);
      setIsBroadcasting(Boolean(data.isBroadcasting));
      setStageMode(data.stageMode || 'stream');
      setChatMuted(Boolean(data.chatMuted));
      setStudentsMuted(Boolean(data.studentsMuted));
    });

    es.addEventListener('whiteboard-draw', (e: MessageEvent) => {
      const { x1, y1, x2, y2, color, size, isEraser } = JSON.parse(e.data);
      drawSegment(x1, y1, x2, y2, color, size, isEraser);
    });

    es.addEventListener('whiteboard-clear', () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    });

    es.addEventListener('whiteboard-sync', (e: MessageEvent) => {
      const { strokes } = JSON.parse(e.data);
      replayStrokes(strokes || []);
    });

    es.addEventListener('presentation-updated', (e: MessageEvent) => {
      const { presentation: nextPres, stageMode: nextMode } = JSON.parse(e.data);
      setPresentation(nextPres || null);
      if (nextMode) setStageMode(nextMode);
    });

    es.addEventListener('class-ended', (e: MessageEvent) => {
      let data: { reason?: string; autoEnded?: boolean } = {};
      try {
        data = JSON.parse(e.data || '{}');
      } catch {
        data = {};
      }
      setClassEndedByHost(true);
      setIsBroadcasting(false);
      if (data.autoEnded) {
        setAutoEnded(true);
      }
      if (data.reason) {
        setClassEndedReason(data.reason);
      } else if (data.autoEnded) {
        setClassEndedReason('Time is over. This live class has ended automatically.');
      }
      if (isTeacher && mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
        setIsRecording(false);
      }
    });

    return () => {
      es.close();
      if (!isTeacher) {
        peerConnectionsRef.current.forEach((pc) => pc.close());
        peerConnectionsRef.current.clear();
      }
    };
  }, [liveClass.id, isTeacher, createOfferForStudent, sendSignal, drawSegment]);

  // Teacher Mic & Camera Track Toggles (with automatic retry/re-acquire if initially denied)
  const toggleTeacherMic = async () => {
    const next = !micOn;
    const existingAudio = localStreamRef.current?.getAudioTracks() || [];
    if (next && existingAudio.length === 0 && navigator.mediaDevices?.getUserMedia) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        const audioTrack = audioStream.getAudioTracks()[0];
        if (audioTrack) {
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream([audioTrack]);
          } else {
            localStreamRef.current.addTrack(audioTrack);
          }
          for (const [peerId, pc] of peerConnectionsRef.current.entries()) {
            pc.addTrack(audioTrack, localStreamRef.current);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await sendSignal('webrtc-offer', offer, peerId);
          }
          setMicOn(true);
          setMediaStatus(camOn ? 'Live Camera & Mic Active' : 'Live Mic Active');
          return;
        }
      } catch {
        setMediaStatus('Microphone permission denied — allow mic in browser settings');
        setMicOn(false);
        return;
      }
    }
    setMicOn(next);
    existingAudio.forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleTeacherCam = async () => {
    const next = !camOn;
    const existingVideo = localStreamRef.current?.getVideoTracks() || [];
    if (next && existingVideo.length === 0 && navigator.mediaDevices?.getUserMedia) {
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        const videoTrack = videoStream.getVideoTracks()[0];
        if (videoTrack) {
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream([videoTrack]);
          } else {
            localStreamRef.current.addTrack(videoTrack);
          }
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
          for (const [peerId, pc] of peerConnectionsRef.current.entries()) {
            pc.addTrack(videoTrack, localStreamRef.current);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await sendSignal('webrtc-offer', offer, peerId);
          }
          setCamOn(true);
          setMediaStatus(micOn ? 'Live Camera & Mic Active' : 'Live Camera Active');
          return;
        }
      } catch {
        setMediaStatus('Camera permission denied — allow camera in browser settings');
        setCamOn(false);
        return;
      }
    }
    setCamOn(next);
    existingVideo.forEach((t) => {
      t.enabled = next;
    });
  };

  // Student Mic Toggle (when host allows speaking)
  const toggleStudentMic = async () => {
    if (!isAllowedToSpeak) return;
    const next = !studentMicOn;
    const existingAudio = localStreamRef.current?.getAudioTracks() || [];
    if (next && existingAudio.length === 0 && navigator.mediaDevices?.getUserMedia) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        const audioTrack = micStream.getAudioTracks()[0];
        if (audioTrack) {
          localStreamRef.current = micStream;
          const hostId = hostPeerIdRef.current;
          if (hostId) {
            const pc = peerConnectionsRef.current.get(hostId);
            if (pc) {
              pc.addTrack(audioTrack, micStream);
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              await sendSignal('webrtc-offer', offer, hostId);
            }
          }
          setStudentMicOn(true);
          return;
        }
      } catch {
        setMediaStatus('Microphone permission denied');
        setStudentMicOn(false);
        return;
      }
    }
    setStudentMicOn(next);
    existingAudio.forEach((t) => {
      t.enabled = next;
    });
  };

  // Helper to cleanly stop screen share and restore camera track
  const stopScreenShare = useCallback(async () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    for (const [, pc] of peerConnectionsRef.current.entries()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(camTrack).catch(() => {});
      }
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.play().catch(() => {});
    }
    setStageMode('stream');
    setMediaStatus(camOn ? 'Live Camera & Mic Active' : 'Screen Share Stopped');
    sendSignal('host-state', { stageMode: 'stream' });
  }, [camOn, sendSignal]);

  // Teacher Screen Share Toggle (with audio fallback & WebRTC renegotiation)
  const toggleScreenShare = async () => {
    if (!isTeacher) return;
    if (stageMode === 'screen') {
      await stopScreenShare();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaStatus('Screen sharing requires HTTPS or localhost in a supported desktop browser.');
      return;
    }

    let screenStream: MediaStream;
    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 60 } },
        audio: true
      });
    } catch {
      try {
        screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      } catch (err: any) {
        const msg = err?.name === 'NotAllowedError'
          ? 'Screen share cancelled or permission denied.'
          : 'Screen sharing could not be started on this device.';
        setMediaStatus(msg);
        return;
      }
    }

    screenStreamRef.current = screenStream;
    const screenTrack = screenStream.getVideoTracks()[0];
    if (!screenTrack) {
      setMediaStatus('No screen video track available.');
      return;
    }

    for (const [peerId, pc] of peerConnectionsRef.current.entries()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(screenTrack).catch(() => {});
      } else {
        pc.addTrack(screenTrack, screenStream);
      }
      // Always renegotiate cleanly so student browser immediately binds the new screen track
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendSignal('webrtc-offer', offer, peerId);
      } catch {
        // ignore renegotiation error
      }
    }

    setStageMode('screen');
    setMediaStatus('Sharing Screen Live');
    sendSignal('host-state', { stageMode: 'screen' });

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = screenStream;
      localVideoRef.current.play().catch(() => {});
    }

    screenTrack.onended = () => {
      void stopScreenShare();
    };
  };

  const recordingStartRef = useRef<number>(0);

  // Teacher Live Recording Toggle (saves automatically to Class Recordings folder!)
  const toggleRecording = () => {
    if (!isTeacher) return;
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const activeMediaStream =
      screenStreamRef.current ||
      localStreamRef.current ||
      (canvasRef.current && 'captureStream' in canvasRef.current
        ? (canvasRef.current as any).captureStream(30)
        : null);

    if (!activeMediaStream || typeof MediaRecorder === 'undefined') {
      setMediaStatus('Start camera, share screen, or open whiteboard to record.');
      return;
    }

    recordedChunksRef.current = [];
    recordingStartRef.current = Date.now();
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';
    const recorder = mimeType
      ? new MediaRecorder(activeMediaStream, { mimeType })
      : new MediaRecorder(activeMediaStream);

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = async () => {
      const elapsedSec = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000));
      const mins = Math.floor(elapsedSec / 60);
      const secs = elapsedSec % 60;
      const durationStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      const fileName = `${liveClass.title.replace(/[^a-z0-9]/gi, '_')}-${Date.now()}.webm`;

      setMediaStatus('Saving recording to Class Recordings...');
      try {
        const res = await api.uploadRecording(
          blob,
          {
            title: liveClass.title,
            teacher: liveClass.teacher,
            subject: liveClass.subject,
            duration: durationStr
          },
          fileName
        );
        if (res?.success) {
          setMediaStatus('Saved to Class Recordings!');
        } else {
          setMediaStatus(res?.error || 'Could not upload recording to server.');
        }
      } catch {
        setMediaStatus('Failed to upload recording to server.');
      }
    };
    recorder.start(1000);
    mediaRecorderRef.current = recorder;
    setIsRecording(true);
    setMediaStatus('Recording Live Class...');
  };

  // Teacher Whiteboard Drawing Handlers (streamed live to students)
  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isTeacher) return;
    const pt = getNormalizedPoint(e);
    isDrawingRef.current = true;
    activeStrokeIdRef.current = `str-${Date.now()}`;
    lastPtRef.current = pt;

    if (penTool === 'line' || penTool === 'rect' || penTool === 'circle' || penTool === 'arrow') {
      shapeStartRef.current = pt;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        shapeSnapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      }
    }
  };

  const renderShape = (
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    tool: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    size: number
  ) => {
    const sx = x1 * canvas.width;
    const sy = y1 * canvas.height;
    const ex = x2 * canvas.width;
    const ey = y2 * canvas.height;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (tool === 'line') {
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
    } else if (tool === 'rect') {
      ctx.strokeRect(sx, sy, ex - sx, ey - sy);
      ctx.restore();
      return;
    } else if (tool === 'circle') {
      const rx = Math.abs(ex - sx) / 2;
      const ry = Math.abs(ey - sy) / 2;
      ctx.ellipse((sx + ex) / 2, (sy + ey) / 2, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    } else if (tool === 'arrow') {
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      const angle = Math.atan2(ey - sy, ex - sx);
      const head = Math.max(10, size * 3);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - head * Math.cos(angle - Math.PI / 6), ey - head * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - head * Math.cos(angle + Math.PI / 6), ey - head * Math.sin(angle + Math.PI / 6));
    }
    ctx.stroke();
    ctx.restore();
  };

  const getEffectiveStrokeStyle = () => {
    const isEraser = penTool === 'eraser';
    const alphaHex = Math.round((penOpacity / 100) * 255).toString(16).padStart(2, '0');
    const baseHex = penColor.startsWith('#') && penColor.length === 7 ? penColor : '#7c3aed';
    const effectiveSize =
      isEraser
        ? penSize * 2.5
        : penTool === 'highlighter'
        ? penSize * 3
        : penTool === 'marker'
        ? penSize * 1.8
        : penSize;
    const effectiveColor =
      penTool === 'highlighter'
        ? `${baseHex}55`
        : penOpacity < 100
        ? `${baseHex}${alphaHex}`
        : baseHex;
    return { isEraser, effectiveSize, effectiveColor };
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isTeacher || !isDrawingRef.current || !lastPtRef.current) return;
    const nextPt = getNormalizedPoint(e);
    const { isEraser, effectiveSize, effectiveColor } = getEffectiveStrokeStyle();

    if (
      (penTool === 'line' || penTool === 'rect' || penTool === 'circle' || penTool === 'arrow') &&
      shapeStartRef.current &&
      canvasRef.current
    ) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx && shapeSnapshotRef.current) {
        ctx.putImageData(shapeSnapshotRef.current, 0, 0);
        renderShape(
          ctx,
          canvasRef.current,
          penTool,
          shapeStartRef.current.x,
          shapeStartRef.current.y,
          nextPt.x,
          nextPt.y,
          effectiveColor,
          effectiveSize
        );
      }
      lastPtRef.current = nextPt;
      return;
    }

    drawSegment(lastPtRef.current.x, lastPtRef.current.y, nextPt.x, nextPt.y, effectiveColor, effectiveSize, isEraser);
    sendSignal('whiteboard-draw', {
      id: activeStrokeIdRef.current,
      x1: lastPtRef.current.x,
      y1: lastPtRef.current.y,
      x2: nextPt.x,
      y2: nextPt.y,
      color: effectiveColor,
      size: effectiveSize,
      isEraser
    });
    lastPtRef.current = nextPt;
  };

  const endDraw = () => {
    if (
      isTeacher &&
      shapeStartRef.current &&
      lastPtRef.current &&
      (penTool === 'line' || penTool === 'rect' || penTool === 'circle' || penTool === 'arrow')
    ) {
      const { effectiveSize, effectiveColor } = getEffectiveStrokeStyle();
      // Sync final shape line segment to peers
      sendSignal('whiteboard-draw', {
        id: activeStrokeIdRef.current,
        x1: shapeStartRef.current.x,
        y1: shapeStartRef.current.y,
        x2: lastPtRef.current.x,
        y2: lastPtRef.current.y,
        color: effectiveColor,
        size: effectiveSize,
        isEraser: false
      });
    }
    isDrawingRef.current = false;
    lastPtRef.current = null;
    shapeStartRef.current = null;
    shapeSnapshotRef.current = null;
    activeStrokeIdRef.current = null;
  };

  const downloadBoardSnapshot = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${liveClass.title.replace(/[^a-z0-9]/gi, '_')}-board.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const undoWhiteboard = () => {
    if (!isTeacher) return;
    sendSignal('whiteboard-undo', {});
  };

  const clearWhiteboard = () => {
    if (!isTeacher || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    sendSignal('whiteboard-clear', {});
  };

  const handleImportPresentation = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isTeacher) return;
    setImportingPres(true);
    setMediaStatus(`Importing ${file.name}...`);
    try {
      const res = await api.uploadLivePresentation(liveClass.id, file);
      if (res.success && res.presentation) {
        setPresentation(res.presentation);
        setStageMode('whiteboard');
        setMediaStatus(`Presenting: ${res.presentation.title}`);
      } else {
        setMediaStatus(res.error || 'Could not import presentation file.');
      }
    } catch {
      setMediaStatus('Failed to upload presentation file.');
    } finally {
      setImportingPres(false);
    }
  };

  const clearPresentation = () => {
    if (!isTeacher) return;
    setPresentation(null);
    sendSignal('presentation-update', { presentation: null });
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    if (!isTeacher && chatMuted) return;
    const text = inputVal.trim();
    setInputVal('');
    await sendSignal('chat-message', { text });
  };

  const handleStudentRaiseHand = async () => {
    const next = !handRaised;
    setHandRaised(next);
    await sendSignal('raise-hand', { raised: next });
  };

  const formatCountdown = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const rem = sec % 60;
    const mm = String(mins).padStart(2, '0');
    const ss = String(rem).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
  };

  // Automatic live class countdown and end when scheduled time expires
  useEffect(() => {
    if (!endsAt || classEndedByHost) return;
    const updateTimer = () => {
      const rem = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
      setRemainingSeconds(rem);
      if (rem <= 0) {
        setClassEndedByHost(true);
        setAutoEnded(true);
        setClassEndedReason('Time is over. This live class has ended automatically.');
        setIsBroadcasting(false);
        if (isTeacher) {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            try {
              mediaRecorderRef.current.stop();
            } catch {
              // ignore
            }
            setIsRecording(false);
          }
          sendSignal('end-class', {}).catch(() => {});
        }
      }
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [endsAt, classEndedByHost, isTeacher, sendSignal]);

  const handleEndOrLeave = async () => {
    if (isTeacher) {
      await sendSignal('end-class', {});
    }
    onLeave();
  };

  return (
    <div ref={roomContainerRef} className="fixed inset-0 z-50 flex flex-col h-[100dvh] w-screen bg-black text-white overflow-hidden">
      {/* Persistent Audio Element so speaker never cuts out during whiteboard/camera-off */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="sr-only" />
      {/* Role-Specific Header */}
      <header className="px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onLeave}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                  isTeacher
                    ? 'bg-indigo-600 text-white'
                    : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {isTeacher ? 'Teacher Studio' : 'Student Class'}
              </span>
              {isBroadcasting && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  Live
                </span>
              )}
              {isTeacher && isRecording && (
                <span className="px-2 py-0.5 rounded-md bg-rose-600/20 border border-rose-500/40 text-rose-300 text-[10px] font-extrabold">
                  REC
                </span>
              )}
              <h1 className="text-sm sm:text-base font-bold text-white truncate max-w-[180px] sm:max-w-md">
                {liveClass.title}
              </h1>
            </div>
            <p className="text-xs text-slate-400 truncate">
              {mediaStatus} · {liveClass.subject}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {remainingSeconds !== null && !classEndedByHost && (
            <span
              title="Time remaining before automatic end"
              className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-1.5 border ${
                remainingSeconds <= 60
                  ? 'bg-rose-600/30 border-rose-500 text-rose-200 animate-pulse'
                  : remainingSeconds <= 300
                  ? 'bg-amber-600/25 border-amber-500/60 text-amber-200'
                  : 'bg-slate-800 border-slate-700 text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatCountdown(remainingSeconds)}
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-slate-800 text-xs font-semibold flex items-center gap-1.5 text-slate-300">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            {viewerCount}
          </span>
          <button
            onClick={() => setShowSidebar((prev) => !prev)}
            title={showSidebar ? 'Expand Full Video' : 'Show Chat & Tools'}
            className={`p-2 rounded-xl text-xs font-bold transition-colors ${
              showSidebar ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-purple-600 text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
          <button
            onClick={handleEndOrLeave}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold transition-all shadow-sm"
          >
            {isTeacher && <Power className="w-3.5 h-3.5" />}
            {isTeacher ? 'End Class' : 'Leave'}
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Main Big Full-Screen Live Stream / Whiteboard Stage */}
        <div className="flex-1 bg-black relative flex flex-col items-center justify-center w-full h-full min-h-0 overflow-hidden">
          {classEndedByHost && (autoEnded || !isTeacher) ? (
            <div className="w-full max-w-md p-6 rounded-3xl bg-slate-900 border border-slate-700 text-center flex flex-col items-center gap-3">
              <Power className="w-10 h-10 text-rose-400" />
              <h2 className="text-lg font-extrabold text-white">
                {autoEnded ? 'Live Class Time Over' : 'Live Class Ended'}
              </h2>
              <p className="text-xs text-slate-400">{classEndedReason}</p>
              <button onClick={onLeave} className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white">
                Back to Dashboard
              </button>
            </div>
          ) : stageMode === 'whiteboard' ? (
            <div className="w-full h-full bg-white relative overflow-hidden flex flex-col">
              {/* Background Imported Presentation Layer (PDF / Doc / Image) */}
              {presentation && (
                <div className="absolute inset-0 z-0 flex items-center justify-center bg-slate-100 overflow-auto">
                  {presentation.kind === 'image' && presentation.fileUrl ? (
                    <img
                      src={api.getAuthedAssetUrl(presentation.fileUrl)}
                      alt={presentation.title}
                      className="w-full h-full object-contain pointer-events-none select-none"
                    />
                  ) : presentation.kind === 'pdf' && presentation.fileUrl ? (
                    <iframe
                      src={api.getAuthedAssetUrl(presentation.fileUrl)}
                      title={presentation.title}
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="w-full h-full overflow-y-auto p-6 sm:p-10 bg-white text-slate-800 max-w-4xl mx-auto shadow-sm">
                      <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-200">
                        <FileText className="w-5 h-5 text-indigo-600" />
                        <h3 className="font-bold text-slate-900 text-base">{presentation.title}</h3>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-justify text-slate-700">
                        {presentation.textContent}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {/* Transparent / Whiteboard Annotation Canvas */}
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                onPointerDown={startDraw}
                onPointerMove={moveDraw}
                onPointerUp={endDraw}
                onPointerLeave={endDraw}
                className={`relative z-10 w-full h-full touch-none ${
                  isTeacher && (presentation?.kind !== 'pdf' || annotatePdfMode)
                    ? 'cursor-crosshair pointer-events-auto'
                    : 'pointer-events-none'
                }`}
              />

              {/* Top-Left Status Badge */}
              <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[11px] font-bold flex items-center gap-2">
                <span>
                  {presentation
                    ? `Presenting: ${presentation.title}`
                    : isTeacher
                    ? 'Teacher Whiteboard'
                    : 'Live Whiteboard'}
                </span>
                {isTeacher && presentation && (
                  <button
                    type="button"
                    onClick={clearPresentation}
                    title="Close presentation"
                    className="p-0.5 rounded bg-white/15 hover:bg-rose-500 text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Teacher Professional Pen & Presentation Import Toolbar */}
              {isTeacher && showPenPanel && (
                <div className="absolute top-3 right-3 z-20 flex flex-wrap items-center gap-1.5 bg-slate-900/95 backdrop-blur-md text-white px-2.5 py-2 rounded-2xl border border-white/15 shadow-2xl max-w-[88%]">
                  {/* Drawing & Shape Tools */}
                  {(
                    [
                      { key: 'pen', icon: PenTool, title: 'Fine Pen' },
                      { key: 'marker', icon: Brush, title: 'Calligraphy Marker' },
                      { key: 'highlighter', icon: Highlighter, title: 'Highlighter' },
                      { key: 'line', icon: Minus, title: 'Straight Line' },
                      { key: 'rect', icon: Square, title: 'Rectangle' },
                      { key: 'circle', icon: Circle, title: 'Circle / Ellipse' },
                      { key: 'arrow', icon: ArrowUpRight, title: 'Pointer Arrow' },
                      { key: 'eraser', icon: Eraser, title: 'Eraser' }
                    ] as const
                  ).map(({ key, icon: Icon, title }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPenTool(key)}
                      title={title}
                      className={`p-1.5 rounded-lg transition-colors ${
                        penTool === key ? 'bg-purple-600 text-white shadow-xs' : 'hover:bg-white/10 text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}

                  {/* 8 Color Swatches + Custom Color Picker */}
                  <div className="flex items-center gap-1 px-1.5 border-l border-white/15">
                    {['#0f172a', '#7c3aed', '#ef4444', '#2563eb', '#16a34a', '#eab308', '#ec4899', '#ffffff'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setPenColor(c);
                          if (penTool === 'eraser') setPenTool('pen');
                        }}
                        style={{ backgroundColor: c }}
                        className={`w-4 h-4 rounded-full border transition-transform ${
                          penColor === c && penTool !== 'eraser' ? 'border-purple-300 scale-125' : 'border-white/40'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={penColor}
                      onChange={(e) => {
                        setPenColor(e.target.value);
                        if (penTool === 'eraser') setPenTool('pen');
                      }}
                      title="Custom color"
                      className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>

                  {/* Size & Opacity Sliders with Live Preview Dot */}
                  <div className="flex items-center gap-1.5 px-1.5 border-l border-white/15">
                    <span
                      className="rounded-full shrink-0 border border-white/40"
                      style={{
                        width: `${Math.min(16, Math.max(4, penSize))}px`,
                        height: `${Math.min(16, Math.max(4, penSize))}px`,
                        backgroundColor: penTool === 'eraser' ? '#f43f5e' : penColor,
                        opacity: penOpacity / 100
                      }}
                    />
                    <input
                      type="range"
                      min={1}
                      max={28}
                      value={penSize}
                      onChange={(e) => setPenSize(Number(e.target.value))}
                      title={`Thickness: ${penSize}px`}
                      className="w-16 h-1 accent-purple-400 cursor-pointer"
                    />
                    <span className="text-[10px] font-mono w-6">{penSize}px</span>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={penOpacity}
                      onChange={(e) => setPenOpacity(Number(e.target.value))}
                      title={`Opacity: ${penOpacity}%`}
                      className="w-12 h-1 accent-amber-400 cursor-pointer"
                    />
                    <span className="text-[10px] font-mono w-7">{penOpacity}%</span>
                  </div>

                  {/* PDF Scroll vs Annotate Toggle */}
                  {presentation?.kind === 'pdf' && (
                    <button
                      type="button"
                      onClick={() => setAnnotatePdfMode((prev) => !prev)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                        annotatePdfMode
                          ? 'bg-purple-600 border-purple-400 text-white'
                          : 'bg-white/10 border-white/25 text-slate-200'
                      }`}
                    >
                      {annotatePdfMode ? 'Annotating' : 'Scroll PDF'}
                    </button>
                  )}

                  {/* Import PDF / Doc / Image */}
                  <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer border-l border-white/15">
                    <FileUp className="w-3.5 h-3.5" />
                    <span>{importingPres ? 'Importing...' : 'Import PDF/Doc'}</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
                      onChange={handleImportPresentation}
                      className="hidden"
                    />
                  </label>

                  {/* Undo, Save PNG & Clear */}
                  <button
                    type="button"
                    onClick={undoWhiteboard}
                    title="Undo stroke"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={downloadBoardSnapshot}
                    title="Download board snapshot (PNG)"
                    className="p-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={clearWhiteboard}
                    title="Clear board"
                    className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-slate-950 to-purple-950 flex flex-col items-center justify-center text-center relative overflow-hidden">
              {isTeacher ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-contain ${camOn || stageMode === 'screen' ? 'block' : 'hidden'}`}
                />
              ) : (
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-contain ${hasRemoteStream && isBroadcasting ? 'block' : 'hidden'}`}
                />
              )}

              {/* Overlay fallback when video track is off or waiting */}
              {((isTeacher && !camOn && stageMode !== 'screen') || (!isTeacher && (!hasRemoteStream || !isBroadcasting))) && (
                <div className="p-6 flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-3xl bg-purple-600/30 text-purple-300 border border-purple-500/30 flex items-center justify-center mb-3">
                    <Sparkles className="w-8 h-8" />
                  </div>
                  <h2 className="text-xl font-extrabold text-white mb-1">{liveClass.title}</h2>
                  <p className="text-sm text-slate-300 max-w-md">{mediaStatus}</p>
                </div>
              )}

              {!isTeacher && needsAudioTap && (
                <button
                  onClick={() => {
                    if (remoteAudioRef.current) {
                      remoteAudioRef.current.muted = false;
                      remoteAudioRef.current.volume = 1;
                      remoteAudioRef.current.play().catch(() => {});
                    }
                    remoteVideoRef.current?.play().catch(() => {});
                    setNeedsAudioTap(false);
                    setStudentAudioMuted(false);
                  }}
                  className="absolute bottom-20 z-30 px-4 py-2 rounded-full bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white shadow-lg"
                >
                  Tap to Enable Live Audio
                </button>
              )}

              {!isTeacher && activePoll && (
                <div className="absolute bottom-3 left-3 right-3 mx-auto max-w-sm p-3 rounded-2xl bg-slate-900/95 border border-purple-500/40 text-left shadow-xl">
                  <p className="text-xs font-bold text-purple-300 mb-2">Live Poll: {activePoll.question}</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {['A', 'B', 'C', 'D'].map((opt) => (
                      <button
                        key={opt}
                        onClick={() => {
                          setStudentVoted(opt);
                          sendSignal('poll-vote', { option: opt });
                        }}
                        className={`py-1.5 rounded-lg text-xs font-bold border ${
                          studentVoted === opt
                            ? 'bg-purple-600 border-purple-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {opt} ({activePoll.votes?.[opt] || 0})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Left-Side Edge Control Panel (Both Teacher & Student) */}
          <div className="absolute left-2.5 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-2 bg-slate-950/80 backdrop-blur-md p-2 rounded-2xl border border-white/15 shadow-2xl">
            {/* Mic Toggle */}
            {isTeacher ? (
              <button
                onClick={toggleTeacherMic}
                className={`p-2.5 rounded-xl transition-all ${
                  micOn ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
                title="Mic"
              >
                {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
            ) : (
              <button
                onClick={toggleStudentMic}
                disabled={!isAllowedToSpeak}
                title={isAllowedToSpeak ? 'Mic' : 'Muted by host — Raise hand to speak'}
                className={`p-2.5 rounded-xl transition-all ${
                  !isAllowedToSpeak
                    ? 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                    : studentMicOn
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {studentMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
            )}

            {/* Speaker Toggle */}
            <button
              onClick={() => {
                const next = !studentAudioMuted;
                setStudentAudioMuted(next);
                setNeedsAudioTap(false);
                if (remoteAudioRef.current) {
                  remoteAudioRef.current.muted = next;
                  remoteAudioRef.current.volume = speakerVolume / 100;
                  if (!next) remoteAudioRef.current.play().catch(() => {});
                }
                if (remoteVideoRef.current) {
                  remoteVideoRef.current.muted = true;
                }
              }}
              title={studentAudioMuted ? 'Unmute Speaker' : 'Speaker On'}
              className={`p-2.5 rounded-xl transition-all ${
                studentAudioMuted ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {studentAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Horizontal Mic & Speaker Adjustment Popover Trigger */}
            <button
              onClick={() => setShowAudioAdjust((prev) => !prev)}
              title="Mic & Speaker Adjustments"
              className={`p-2.5 rounded-xl transition-all ${
                showAudioAdjust ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            {isTeacher ? (
              <>
                <button
                  onClick={toggleTeacherCam}
                  className={`p-2.5 rounded-xl transition-all ${
                    camOn ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                  title="Camera"
                >
                  {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>
                <button
                  onClick={toggleScreenShare}
                  title={stageMode === 'screen' ? 'Stop Screen Share' : 'Share Screen'}
                  className={`p-2.5 rounded-xl transition-all ${
                    stageMode === 'screen' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <MonitorUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const next = stageMode === 'whiteboard' ? 'stream' : 'whiteboard';
                    setStageMode(next);
                    sendSignal('host-state', { stageMode: next });
                  }}
                  title="Whiteboard"
                  className={`p-2.5 rounded-xl transition-all ${
                    stageMode === 'whiteboard' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    if (stageMode !== 'whiteboard') {
                      setStageMode('whiteboard');
                      sendSignal('host-state', { stageMode: 'whiteboard' });
                      setShowPenPanel(true);
                    } else {
                      setShowPenPanel((prev) => !prev);
                    }
                  }}
                  title="Professional Pen Tools"
                  className={`p-2.5 rounded-xl transition-all ${
                    showPenPanel && stageMode === 'whiteboard' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <PenTool className="w-4 h-4" />
                </button>
                <button
                  onClick={toggleRecording}
                  title={isRecording ? 'Stop Recording' : 'Record Class'}
                  className={`p-2.5 rounded-xl transition-all ${
                    isRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Radio className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const next = !studentsMuted;
                    setStudentsMuted(next);
                    sendSignal('host-state', { studentsMuted: next });
                  }}
                  title={studentsMuted ? 'Students Muted' : 'Mute All Students'}
                  className={`p-2.5 rounded-xl transition-all ${
                    studentsMuted ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <VolumeX className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={handleStudentRaiseHand}
                title={handRaised ? 'Lower Hand' : 'Raise Hand'}
                className={`p-2.5 rounded-xl transition-all ${
                  handRaised ? 'bg-amber-500 text-slate-900 shadow-lg scale-105' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Hand className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Horizontal Mic & Speaker Adjustment Slider Popover (Right beside left edge panel) */}
          {showAudioAdjust && (
            <div className="absolute left-16 top-1/2 -translate-y-1/2 z-30 w-56 p-3.5 rounded-2xl bg-slate-950/95 backdrop-blur-md border border-white/15 shadow-2xl flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Audio Adjustments</span>
                <button onClick={() => setShowAudioAdjust(false)} className="text-slate-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Mic Level</span>
                  <span className="font-mono">{micVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={micVolume}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setMicVolume(val);
                    localStreamRef.current?.getAudioTracks().forEach((t) => {
                      t.enabled = val > 0 && (isTeacher ? micOn : studentMicOn);
                    });
                  }}
                  className="w-full h-1.5 accent-emerald-400 cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Speaker Volume</span>
                  <span className="font-mono">{speakerVolume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={speakerVolume}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSpeakerVolume(val);
                    if (remoteAudioRef.current) {
                      remoteAudioRef.current.volume = val / 100;
                      remoteAudioRef.current.muted = val === 0 || studentAudioMuted;
                    }
                  }}
                  className="w-full h-1.5 accent-purple-400 cursor-pointer"
                />
              </label>
            </div>
          )}
        </div>

        {/* Right Sidebar: Teacher Host Tools vs Student Live Chat */}
        {showSidebar && (
        <div className="w-full md:w-80 bg-slate-900 border-t md:border-t-0 md:border-l border-slate-800 flex flex-col h-72 md:h-auto shrink-0">
          {isTeacher ? (
            <div className="p-2 border-b border-slate-800 flex items-center gap-1">
              <button
                onClick={() => setTeacherTab('chat')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                  teacherTab === 'chat' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Chat
              </button>
              <button
                onClick={() => setTeacherTab('hands')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                  teacherTab === 'hands' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                Hands ({raisedHandsList.length})
              </button>
              <button
                onClick={() => setTeacherTab('poll')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${
                  teacherTab === 'poll' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Poll
              </button>
            </div>
          ) : (
            <div className="p-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-purple-400" />
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">Live Q&A Chat</span>
              </div>
              {chatMuted && <span className="text-[10px] font-bold text-amber-400">Host Muted Chat</span>}
            </div>
          )}

          {isTeacher && teacherTab === 'hands' ? (
            <div className="flex-1 p-3 overflow-y-auto flex flex-col gap-2 text-xs">
              {raisedHandsList.length === 0 ? (
                <p className="text-slate-500 text-center my-auto">No students have raised hands.</p>
              ) : (
                raisedHandsList.map((item) => (
                  <div key={item.id} className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-between">
                    <span className="font-bold text-slate-200">
                      {item.name} {item.allowed ? '(Allowed)' : ''}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => sendSignal('hand-decision', { peerId: item.peerId, action: 'toggle-allow' })}
                        className="p-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30"
                        title="Allow to speak"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => sendSignal('hand-decision', { peerId: item.peerId, action: 'dismiss' })}
                        className="p-1.5 rounded-lg bg-rose-600/20 text-rose-400 hover:bg-rose-600/30"
                        title="Dismiss"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : isTeacher && teacherTab === 'poll' ? (
            <div className="flex-1 p-3 flex flex-col gap-3 text-xs">
              <p className="font-bold text-slate-300">Launch Live Classroom Poll</p>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Type poll question..."
                className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!pollQuestion.trim()) return;
                  sendSignal('poll-create', { question: pollQuestion.trim() });
                  setPollQuestion('');
                }}
                className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              >
                Push Poll to Students
              </button>
              {activePoll && (
                <div className="p-3 rounded-xl bg-slate-800 border border-slate-700 flex flex-col gap-2">
                  <p className="font-bold text-indigo-300">Active: {activePoll.question}</p>
                  <div className="grid grid-cols-4 gap-1 text-center text-[11px] font-bold">
                    {['A', 'B', 'C', 'D'].map((opt) => (
                      <div key={opt} className="p-1.5 rounded bg-slate-900 text-slate-200">
                        {opt}: {activePoll.votes?.[opt] || 0}
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => sendSignal('poll-close', {})}
                    className="text-[11px] text-rose-400 font-bold hover:underline self-start"
                  >
                    Close Poll
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {isTeacher && (
                <div className="px-3 py-2 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Student Chat</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !chatMuted;
                      setChatMuted(next);
                      sendSignal('host-state', { chatMuted: next });
                    }}
                    className={`px-2 py-0.5 rounded font-bold ${
                      chatMuted ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {chatMuted ? 'Unmute Chat' : 'Mute Chat'}
                  </button>
                </div>
              )}

              <div className="flex-1 p-3 overflow-y-auto flex flex-col gap-2.5 text-xs">
                {comments.length === 0 ? (
                  <p className="text-slate-500 text-center my-auto">No messages yet.</p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="flex flex-col bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/60">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className={`font-bold ${c.role === 'Teacher' ? 'text-indigo-300' : 'text-purple-300'}`}>
                          {c.user} {c.role === 'Teacher' ? '(Host)' : ''}
                        </span>
                        <span className="text-slate-400">{c.time}</span>
                      </div>
                      <p className="text-slate-200 leading-relaxed">{c.text}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendComment} className="p-3 border-t border-slate-800 flex gap-2">
                <input
                  type="text"
                  value={inputVal}
                  disabled={!isTeacher && chatMuted}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder={
                    isTeacher
                      ? 'Send announcement to class...'
                      : chatMuted
                      ? 'Chat muted by host'
                      : 'Ask a live question...'
                  }
                  className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-purple-400 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!inputVal.trim() || (!isTeacher && chatMuted)}
                  className="p-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl transition-all"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
        )}
      </div>
    </div>
  );
};
