import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { Sparkles, Eye, EyeOff, BellRing, X } from 'lucide-react';
import { api, setAuthToken } from './services/api';
import {
  Classroom,
  StudyFolder,
  StudySubfolder,
  StudyDocument,
  DocumentContent,
  LiveClass,
  Recording,
  TestItem,
  ChatMessage,
  HomeworkItem,
  DoubtItem,
  UserProfile,
  AuthUser,
  PlatformAnnouncement
} from './types';

// Components
import { LandingPage } from './components/Landing/LandingPage';
import { AuthView } from './components/Auth/AuthView';
import { GoogleOnboardingView } from './components/Auth/GoogleOnboardingView';
import { OwnerAuthView } from './components/Owner/OwnerAuthView';
import { OwnerDashboard } from './components/Owner/OwnerDashboard';
import { Header } from './components/Header';
import { ClassroomModal } from './components/ClassroomModal';
import { RatingCard } from './components/RatingCard';
import { FeatureGrid, ActiveModule } from './components/FeatureGrid';
import { LiveClassesSection } from './components/LiveClassesSection';
import { BottomNav } from './components/BottomNav';
import { DrawerMenu } from './components/DrawerMenu';
import { ProfileView } from './components/ProfileView';

// Study Material Views
import { FolderList } from './components/StudyMaterial/FolderList';
import { SubfolderView } from './components/StudyMaterial/SubfolderView';
import { DocumentList } from './components/StudyMaterial/DocumentList';
import { NotebookReader } from './components/StudyMaterial/NotebookReader';
import { MediaNoteViewer } from './components/StudyMaterial/MediaNoteViewer';

// Other Module Views
import { LiveClassRoom } from './components/Modules/LiveClassRoom';
import { RecordingsView } from './components/Modules/RecordingsView';
import { FeesView } from './components/Modules/FeesView';
import { TestView } from './components/Modules/TestView';
import { ChatView } from './components/Modules/ChatView';
import { HomeworkView } from './components/Modules/HomeworkView';
import { HelpView } from './components/Modules/HelpView';
import { AskDoubtModal } from './components/Modules/AskDoubtModal';
import { TeacherDoubtsView } from './components/Modules/TeacherDoubtsView';
import { SellCourseModal } from './components/Modules/SellCourseModal';
import { PaymentCheckoutModal } from './components/Modules/PaymentCheckoutModal';
import { StudentPaymentsModal } from './components/Modules/StudentPaymentsModal';
import { StudentCoursesSection, MarketplaceCourse } from './components/StudentCoursesSection';
import { PushNotificationModal } from './components/Modules/PushNotificationModal';
import { TeacherPaymentModal } from './components/Modules/TeacherPaymentModal';
import { LegalPagesView, LegalDocKey } from './components/Legal/LegalPagesView';

export const App: React.FC = () => {
  // Navigation & View State
  const [currentModule, setCurrentModule] = useState<ActiveModule>('home');
  const [bottomNavTab, setBottomNavTab] = useState<'home' | 'study' | 'chat' | 'profile'>('home');

  // Study Material Breadcrumb Navigation
  const [selectedFolder, setSelectedFolder] = useState<StudyFolder | null>(null);
  const [folderSubfolders, setFolderSubfolders] = useState<StudySubfolder[]>([]);
  const [selectedSubfolder, setSelectedSubfolder] = useState<StudySubfolder | null>(null);
  const [subfolderDocuments, setSubfolderDocuments] = useState<StudyDocument[]>([]);
  const [selectedDocument, setSelectedDocument] = useState<StudyDocument | null>(null);
  const [documentContent, setDocumentContent] = useState<DocumentContent | null>(null);

  // Modals & Drawers
  const [isClassroomModalOpen, setIsClassroomModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDoubtModalOpen, setIsDoubtModalOpen] = useState(false);
  const [isSellCourseOpen, setIsSellCourseOpen] = useState(false);
  const [isPushModalOpen, setIsPushModalOpen] = useState(false);
  const [isTeacherPaymentOpen, setIsTeacherPaymentOpen] = useState(false);
  const [pendingPaymentsCount, setPendingPaymentsCount] = useState(0);
  const [isStudentPaymentsOpen, setIsStudentPaymentsOpen] = useState(false);
  const [selectedCourseCheckout, setSelectedCourseCheckout] = useState<MarketplaceCourse | null>(null);
  const [coursesRefreshKey, setCoursesRefreshKey] = useState(0);
  const [liveToast, setLiveToast] = useState<{ id: string; title: string; message: string; senderName: string; senderRole: string } | null>(null);
  const [courseStats, setCourseStats] = useState<{ totalEarned: number; totalSales: number }>({
    totalEarned: 0,
    totalSales: 0
  });
  const [viewAsStudent, setViewAsStudent] = useState(false);

  // Auth State
  const isNativeApp = Capacitor.isNativePlatform();
  const [showAppLauncher, setShowAppLauncher] = useState(isNativeApp);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [guestScreen, setGuestScreen] = useState<'landing' | 'login' | 'signup' | 'owner'>(() => {
    const path = window.location.pathname.toLowerCase();
    const portal = new URLSearchParams(window.location.search).get('portal')?.toLowerCase();
    if (path === '/owner' || path === '/admin' || portal === 'owner' || portal === 'admin') {
      return 'owner';
    }
    return isNativeApp ? 'login' : 'landing';
  });

  useEffect(() => {
    if (!isNativeApp) return;
    const t = window.setTimeout(() => setShowAppLauncher(false), 1400);
    return () => window.clearTimeout(t);
  }, [isNativeApp]);
  const [guestLegalTab, setGuestLegalTab] = useState<LegalDocKey | null>(null);

  // App Data State
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [activeClassroom, setActiveClassroom] = useState<Classroom | null>(null);
  const [studyFolders, setStudyFolders] = useState<StudyFolder[]>([]);
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [activeLiveRoom, setActiveLiveRoom] = useState<LiveClass | null>(null);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [fees, setFees] = useState<any>({
    totalFee: 0,
    paidFee: 0,
    pendingFee: 0,
    currency: '₹',
    installments: []
  });
  const [tests, setTests] = useState<TestItem[]>([]);
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [classroomChatMuted, setClassroomChatMuted] = useState(false);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [doubts, setDoubts] = useState<DoubtItem[]>([]);

  const isRealTeacher = authUser?.role === 'Teacher';
  const isTeacher = isRealTeacher && !viewAsStudent;

  // Real-time Push Notification SSE listener for signed-in users
  useEffect(() => {
    if (!authUser || authUser.role === 'Owner') return;
    if (authUser.role === 'Teacher') {
      api.getTeacherPayments()
        .then((res) => setPendingPaymentsCount(Number(res?.pendingCount || 0)))
        .catch(() => {});
    }
    const es = new EventSource(api.getNotificationsStreamUrl());
    es.addEventListener('push-notification', (e: MessageEvent) => {
      try {
        const notif = JSON.parse(e.data);
        if (notif?.id) {
          setLiveToast(notif);
          if (authUser.role === 'Teacher' && String(notif.title || '').includes('Payment')) {
            api.getTeacherPayments()
              .then((res) => setPendingPaymentsCount(Number(res?.pendingCount || 0)))
              .catch(() => {});
          }
          if (authUser.role !== 'Teacher' && String(notif.title || '').includes('Payment Approved')) {
            setCoursesRefreshKey((k) => k + 1);
            api.getClassrooms().then((clsRes) => setClassrooms(clsRes || [])).catch(() => {});
            setSelectedCourseCheckout(null);
            setIsStudentPaymentsOpen(false);
            setCurrentModule('home');
            setBottomNavTab('home');
          }
          window.setTimeout(() => {
            setLiveToast((prev) => (prev?.id === notif.id ? null : prev));
          }, 6500);
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(notif.title, { body: notif.message });
          }
        }
      } catch {}
    });
    return () => es.close();
  }, [authUser?.id, authUser?.role]);

  // Check Auth Session & Load Data
  const loadAppData = async () => {
    try {
        const [
          prof,
          cls,
          folderRes,
          live,
          recs,
          feesRes,
          testsRes,
          chatRes,
          hwRes,
          doubtsRes,
          annRes
        ] = await Promise.all([
          api.getProfile(),
          api.getClassrooms(),
          api.getStudyFolders(),
          api.getLiveClasses(),
          api.getRecordings(),
          api.getFees(),
          api.getTests(),
          api.getChatState(),
          api.getHomework(),
          api.getDoubts(),
          api.getAnnouncements()
        ]);

        setProfile(prof);
        setClassrooms(cls);
        setActiveClassroom(cls.find((c) => c.isActive) || cls[0] || null);
        setStudyFolders(folderRes.folders || []);
        setLiveClasses(live);
        setRecordings(recs);
        setFees(feesRes);
        setTests(testsRes);
        setChats(chatRes.messages);
        setClassroomChatMuted(chatRes.chatMuted);
        setHomework(hwRes);
        setDoubts(doubtsRes);
        setAnnouncements(annRes);
    } catch (err) {
      console.error('Initial data fetch error:', err);
    }
  };

  useEffect(() => {
    async function init() {
      const hash = window.location.hash;
      if (hash.startsWith('#google_token=')) {
        const token = decodeURIComponent(hash.slice('#google_token='.length));
        setAuthToken(token);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } else if (hash.startsWith('#auth_error=')) {
        setAuthError(decodeURIComponent(hash.slice('#auth_error='.length)));
        setGuestScreen('login');
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }

      const [user, gEnabled] = await Promise.all([
        api.getMe(),
        api.getGoogleAuthStatus()
      ]);
      setGoogleEnabled(gEnabled);
      setAuthUser(user);
      setAuthChecked(true);
      if (user) {
        await loadAppData();
      }
    }
    init();
  }, []);

  const handleLogin = async (payload: { email: string; password: string }) => {
    const res = await api.login(payload);
    if (res.success && res.user) {
      setAuthUser(res.user);
      await loadAppData();
    }
    return res;
  };

  const handleSignup = async (payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    rollNo?: string;
    targetExam?: string;
    dob?: string;
  }) => {
    const res = await api.signup(payload);
    if (res.success && res.user) {
      setAuthUser(res.user);
      await loadAppData();
    }
    return res;
  };

  const handleLogout = async () => {
    await api.logout();
    setAuthUser(null);
    setCurrentModule('home');
    setBottomNavTab('home');
  };

  const handleDeleteAccount = async () => {
    const res = await api.deleteAccount();
    if (!res.success) {
      throw new Error(res.error || 'Could not delete account.');
    }
    setAuthUser(null);
    setProfile(null);
    setCurrentModule('home');
    setBottomNavTab('home');
  };

  // Profile
  const handleSaveProfile = async (newProfile: UserProfile) => {
    const res = await api.saveProfile(newProfile);
    if (res.success) {
      setProfile(res.profile);
    }
  };

  // Classrooms
  const handleSelectClassroom = async (cls: Classroom) => {
    const active = await api.selectClassroom(cls.id);
    setActiveClassroom(active);
    await loadAppData();
  };

  const handleJoinClassroomCode = async (code: string) => {
    const res = await api.joinClassroom(code);
    if (res.success && res.classroom) {
      await loadAppData();
    }
    return res;
  };

  const handleCreateClassroom = async (payload: {
    name: string;
    role?: string;
    subject?: string;
    teacherName?: string;
  }) => {
    const res = await api.createClassroom(payload);
    if (res.success) {
      await loadAppData();
    }
    return res;
  };

  // Study Material Navigation & Creation
  const handleCreateFolder = async (payload: { name: string; category?: string }) => {
    const res = await api.createStudyFolder({ ...payload, classroomId: activeClassroom?.id });
    if (res.success) {
      const updated = await api.getStudyFolders();
      setStudyFolders(updated.folders || []);
    }
  };

  const handleSelectFolder = async (folder: StudyFolder) => {
    setSelectedFolder(folder);
    try {
      const res = await api.getSubfolders(folder.id);
      setFolderSubfolders(res.subfolders || []);
    } catch {
      setFolderSubfolders([]);
    }
  };

  const handleCreateSubfolder = async (folderId: string, payload: { name: string }) => {
    const res = await api.createSubfolder(folderId, payload);
    if (res.success) {
      const updated = await api.getSubfolders(folderId);
      setFolderSubfolders(updated.subfolders || []);
    }
  };

  const handleSelectSubfolder = async (sub: StudySubfolder) => {
    setSelectedSubfolder(sub);
    try {
      const res = await api.getDocuments(sub.id);
      setSubfolderDocuments(res.documents || []);
    } catch {
      setSubfolderDocuments([]);
    }
  };

  const handleCreateDocument = async (
    subfolderId: string,
    payload: { title: string; subtitle?: string; sectionTitle?: string; intro?: string; points?: string; allowDownload?: boolean }
  ) => {
    const res = await api.createDocument(subfolderId, payload);
    if (res.success) {
      const updated = await api.getDocuments(subfolderId);
      setSubfolderDocuments(updated.documents || []);
    }
  };

  const handleUploadNoteFile = async (subfolderId: string, file: File, title?: string, allowDownload?: boolean) => {
    const res = await api.uploadNoteFile(subfolderId, file, title, allowDownload);
    if (res.success) {
      const [updatedDocs, updatedCls] = await Promise.all([
        api.getDocuments(subfolderId),
        api.getClassrooms()
      ]);
      setSubfolderDocuments(updatedDocs.documents || []);
      setClassrooms(updatedCls);
      setActiveClassroom(updatedCls.find((c) => c.isActive) || updatedCls[0] || null);
    }
    return res;
  };

  const handleSelectDocument = async (doc: StudyDocument) => {
    setSelectedDocument(doc);
    if (doc.fileId && doc.mediaType && doc.mediaType !== 'notebook') {
      setDocumentContent(null);
      return;
    }
    try {
      const res = await api.getDocumentContent(doc.id);
      setDocumentContent(res.document);
    } catch {
      setDocumentContent(null);
    }
  };

  // Bottom Navigation Switcher
  const handleSelectBottomTab = (tab: 'home' | 'study' | 'chat' | 'profile') => {
    setBottomNavTab(tab);
    if (tab === 'home') {
      setCurrentModule('home');
      setSelectedFolder(null);
      setSelectedSubfolder(null);
      setSelectedDocument(null);
    } else if (tab === 'study') {
      setCurrentModule('study-material');
      setSelectedFolder(null);
      setSelectedSubfolder(null);
      setSelectedDocument(null);
    } else if (tab === 'chat') {
      setCurrentModule('chat');
    } else if (tab === 'profile') {
      setCurrentModule('home');
    }
  };

  const handleRate = async (stars: number) => {
    await api.submitRating(stars);
  };

  const handleCreateLiveClass = async (payload: {
    title: string;
    teacher?: string;
    subject?: string;
    time?: string;
    duration?: string;
    scheduledStartAt?: number;
    durationMinutes?: number;
  }) => {
    const res = await api.createLiveClass(payload);
    if (res.success) {
      const updated = await api.getLiveClasses();
      setLiveClasses(updated);
    }
  };

  const handleCreateRecording = async (payload: {
    title: string;
    teacher?: string;
    subject?: string;
    duration?: string;
  }) => {
    const res = await api.createRecording(payload);
    if (res.success) {
      const updated = await api.getRecordings();
      setRecordings(updated);
    }
  };

  const handleCreateInstallment = async (payload: {
    title: string;
    month?: string;
    amount: number;
    dueDate?: string;
    registrationId?: string;
    registrationIds?: string[];
  }) => {
    const res = await api.createFeeInstallment(payload);
    if (res.success && res.fees) {
      setFees(res.fees);
    }
    return res;
  };

  const handleRefreshFees = async () => {
    const updated = await api.getFees();
    setFees(updated);
  };

  const handlePayFee = async (installmentId: string) => {
    const res = await api.payFee(installmentId);
    if (res.success) {
      const updated = await api.getFees();
      setFees(updated);
    }
    return res;
  };

  const handleCreateTest = async (payload: {
    title: string;
    subject?: string;
    durationMinutes?: number;
    questions: { question: string; options: string[]; correctAnswer: number; explanation?: string }[];
  }) => {
    const res = await api.createTest(payload);
    if (res.success) {
      const updated = await api.getTests();
      setTests(updated);
    }
  };

  const handleSubmitTest = async (testId: string, answers: Record<string, number>) => {
    return await api.submitTest(testId, answers);
  };

  const handleSendChat = async (text: string) => {
    const res = await api.sendMessage(text, profile?.name);
    if (res.success) {
      const updated = await api.getChatMessages();
      setChats(updated);
    }
    return res;
  };

  const handleCreateHomework = async (payload: {
    title: string;
    subject?: string;
    dueDate?: string;
    description?: string;
  }) => {
    const res = await api.createHomework(payload);
    if (res.success) {
      const updated = await api.getHomework();
      setHomework(updated);
    }
  };

  const handleSubmitHomework = async (id: string, notes?: string) => {
    const res = await api.submitHomework(id, notes);
    if (res.success) {
      const updated = await api.getHomework();
      setHomework(updated);
    }
    return res;
  };

  const handleAskDoubt = async (question: string, subject?: string) => {
    const res = await api.askDoubt(question, subject);
    if (res.success) {
      const updated = await api.getDoubts();
      setDoubts(updated);
    }
    return res;
  };

  const handleAnswerDoubt = async (id: string, answer: string) => {
    const res = await api.answerDoubt(id, answer);
    if (res.success) {
      const updated = await api.getDoubts();
      setDoubts(updated);
    }
  };

  const handleGradeHomework = async (id: string, grade: string, feedback?: string) => {
    const res = await api.gradeHomework(id, grade, feedback);
    if (res.success) {
      const updated = await api.getHomework();
      setHomework(updated);
    }
    return res;
  };

  if (isNativeApp && (showAppLauncher || !authChecked)) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-white via-purple-50 to-indigo-100 flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="w-28 h-28 rounded-full bg-white shadow-xl shadow-purple-200/80 flex items-center justify-center p-1.5 mb-5 animate-pulse">
          <img
            src={`${(import.meta as any).env?.BASE_URL || '/'}logo.png`}
            alt="Educare App"
            className="w-full h-full object-contain rounded-full"
          />
        </div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">
          Educare App
        </h1>
        <p className="text-xs font-semibold text-purple-700 mt-1.5 tracking-wide">
          Smart Teaching &amp; Learning
        </p>
        <div className="mt-8 w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authUser) {
    if (guestLegalTab) {
      return <LegalPagesView initialTab={guestLegalTab} onBack={() => setGuestLegalTab(null)} />;
    }
    if (guestScreen === 'owner') {
      return (
        <OwnerAuthView
          onBack={() => {
            if (window.location.pathname === '/owner' || window.location.pathname === '/admin' || window.location.search.includes('portal=')) {
              window.history.replaceState({}, '', '/');
            }
            setGuestScreen('landing');
          }}
          onSuccess={async (user) => {
            setAuthUser(user);
          }}
        />
      );
    }
    if (guestScreen === 'landing' && !isNativeApp) {
      return (
        <LandingPage
          onOpenLogin={() => setGuestScreen('login')}
          onOpenSignup={() => setGuestScreen('signup')}
          onOpenOwner={() => setGuestScreen('owner')}
          onOpenLegal={(tab) => setGuestLegalTab(tab)}
        />
      );
    }
    return (
      <AuthView
        initialMode={guestScreen === 'landing' ? 'login' : guestScreen}
        initialError={authError}
        googleEnabled={googleEnabled}
        onBackToHome={isNativeApp ? undefined : () => setGuestScreen('landing')}
        onGoogleLogin={() => {
          window.location.href = api.getGoogleAuthUrl();
        }}
        onLogin={handleLogin}
        onSignup={handleSignup}
      />
    );
  }

  if (authUser.role === 'Owner') {
    return <OwnerDashboard owner={authUser} onLogout={handleLogout} />;
  }

  if (authUser.onboardingCompleted === false) {
    return (
      <GoogleOnboardingView
        user={authUser}
        onComplete={async (payload) => {
          const res = await api.completeOnboarding(payload);
          if (res.success && res.user) {
            setAuthUser(res.user);
            await loadAppData();
          }
          return res;
        }}
        onLogout={handleLogout}
      />
    );
  }

  if (activeLiveRoom) {
    return (
      <LiveClassRoom
        liveClass={activeLiveRoom}
        isTeacher={isTeacher}
        userName={authUser.name}
        onLeave={() => {
          setActiveLiveRoom(null);
          api.getLiveClasses().then(setLiveClasses).catch(() => {});
          api.getRecordings().then(setRecordings).catch(() => {});
        }}
      />
    );
  }

  const canManageDownloads = Boolean(isTeacher && authUser.enabledFeatures?.includes('downloads'));

  if (currentModule === 'study-material') {
    if (selectedDocument && selectedDocument.fileId && selectedDocument.mediaType && selectedDocument.mediaType !== 'notebook') {
      return (
        <MediaNoteViewer
          document={selectedDocument}
          isTeacher={isTeacher}
          canManageDownloads={canManageDownloads}
          onBack={() => {
            setSelectedDocument(null);
            setDocumentContent(null);
          }}
        />
      );
    }

    if (selectedDocument && documentContent) {
      return (
        <NotebookReader
          document={selectedDocument}
          content={documentContent}
          isTeacher={isTeacher}
          onBack={() => {
            setSelectedDocument(null);
            setDocumentContent(null);
          }}
          onContentUpdated={(updated) => {
            setDocumentContent(updated);
            if (selectedSubfolder) {
              api.getDocuments(selectedSubfolder.id).then((d) => setSubfolderDocuments(d.documents || [])).catch(() => {});
            }
          }}
        />
      );
    }

    if (selectedSubfolder) {
      return (
        <DocumentList
          subfolder={selectedSubfolder}
          documents={subfolderDocuments}
          isTeacher={isTeacher}
          canManageDownloads={canManageDownloads}
          onBack={() => setSelectedSubfolder(null)}
          onSelectDocument={handleSelectDocument}
          onCreateDocument={handleCreateDocument}
          onUploadNoteFile={handleUploadNoteFile}
          onUpdateDocument={async (documentId, payload) => {
            await api.updateDocument(documentId, payload);
            const res = await api.getDocuments(selectedSubfolder.id);
            setSubfolderDocuments(res.documents || []);
          }}
          onDeleteDocument={async (documentId) => {
            await api.deleteDocument(documentId);
            const res = await api.getDocuments(selectedSubfolder.id);
            setSubfolderDocuments(res.documents || []);
            const updatedFolders = await api.getStudyFolders();
            setStudyFolders(updatedFolders.folders || []);
          }}
        />
      );
    }

    if (selectedFolder) {
      return (
        <SubfolderView
          folder={selectedFolder}
          subfolders={folderSubfolders}
          isTeacher={isTeacher}
          onBack={() => setSelectedFolder(null)}
          onSelectSubfolder={handleSelectSubfolder}
          onCreateSubfolder={handleCreateSubfolder}
          onUpdateSubfolder={async (subfolderId, payload) => {
            await api.updateSubfolder(subfolderId, payload);
            const res = await api.getSubfolders(selectedFolder.id);
            setFolderSubfolders(res.subfolders || []);
          }}
          onDeleteSubfolder={async (subfolderId) => {
            await api.deleteSubfolder(subfolderId);
            const res = await api.getSubfolders(selectedFolder.id);
            setFolderSubfolders(res.subfolders || []);
            const updatedFolders = await api.getStudyFolders();
            setStudyFolders(updatedFolders.folders || []);
          }}
        />
      );
    }

    return (
      <FolderList
        folders={studyFolders}
        isTeacher={isTeacher}
        storageUsedBytes={activeClassroom?.storageUsedBytes}
        storageLimitBytes={activeClassroom?.storageLimitBytes}
        onBack={() => {
          setCurrentModule('home');
          setBottomNavTab('home');
        }}
        onSelectFolder={handleSelectFolder}
        onCreateFolder={handleCreateFolder}
        onUpdateFolder={async (folderId, payload) => {
          await api.updateStudyFolder(folderId, payload);
          const updated = await api.getStudyFolders();
          setStudyFolders(updated.folders || []);
        }}
        onDeleteFolder={async (folderId) => {
          await api.deleteStudyFolder(folderId);
          const updated = await api.getStudyFolders();
          setStudyFolders(updated.folders || []);
        }}
        onOptimizeStorage={async () => {
          const res = await api.optimizeClassroomStorage();
          const clsList = await api.getClassrooms();
          setClassrooms(clsList || []);
          return res;
        }}
      />
    );
  }

  if (currentModule === 'recording') {
    return (
      <RecordingsView
        recordings={recordings}
        isTeacher={isTeacher}
        onBack={() => setCurrentModule('home')}
        onCreateRecording={handleCreateRecording}
        onRefreshRecordings={async () => {
          const updated = await api.getRecordings();
          setRecordings(updated);
        }}
      />
    );
  }

  if (currentModule === 'fees') {
    return (
      <FeesView
        fees={fees}
        isTeacher={isTeacher}
        onBack={() => setCurrentModule('home')}
        onPayFee={handlePayFee}
        onCreateInstallment={handleCreateInstallment}
        onRefreshFees={handleRefreshFees}
      />
    );
  }

  if (currentModule === 'test') {
    return (
      <TestView
        tests={tests}
        isTeacher={isTeacher}
        onBack={() => setCurrentModule('home')}
        onSubmitTest={handleSubmitTest}
        onCreateTest={handleCreateTest}
        onAddQuestions={async (testId, questions) => {
          await api.addTestQuestions(testId, questions);
          const updated = await api.getTests();
          setTests(updated);
        }}
        onDeleteTest={async (testId) => {
          await api.deleteTest(testId);
          const updated = await api.getTests();
          setTests(updated);
        }}
      />
    );
  }

  if (currentModule === 'chat') {
    return (
      <ChatView
        messages={chats}
        classroomName={activeClassroom?.name}
        isTeacher={isTeacher}
        chatMuted={classroomChatMuted}
        onBack={() => {
          setCurrentModule('home');
          setBottomNavTab('home');
        }}
        onSendMessage={handleSendChat}
        onToggleChatMute={async (muted) => {
          const res = await api.setClassroomChatMuted(muted);
          if (res.success) {
            setClassroomChatMuted(Boolean(res.chatMuted));
          }
        }}
      />
    );
  }

  if (currentModule === 'homework') {
    return (
      <HomeworkView
        homework={homework}
        isTeacher={isTeacher}
        onBack={() => setCurrentModule('home')}
        onSubmitHomework={handleSubmitHomework}
        onGradeHomework={handleGradeHomework}
        onCreateHomework={handleCreateHomework}
      />
    );
  }

  if (currentModule === 'teacher-doubts') {
    return (
      <TeacherDoubtsView
        doubts={doubts}
        onBack={() => setCurrentModule('home')}
        onAnswerDoubt={handleAnswerDoubt}
      />
    );
  }

  if (currentModule === 'help') {
    return (
      <HelpView
        onBack={() => setCurrentModule('home')}
      />
    );
  }

  if (currentModule === 'legal') {
    return (
      <LegalPagesView
        onBack={() => setCurrentModule('home')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased">
      <Header
        currentClassroom={activeClassroom}
        isTeacher={isTeacher}
        onOpenClassrooms={() => setIsClassroomModalOpen(true)}
        onOpenMenu={() => setIsDrawerOpen(true)}
        onJoinClassroom={() => setIsClassroomModalOpen(true)}
      />

      {/* Viewing as Student Banner */}
      {isRealTeacher && viewAsStudent && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-extrabold flex items-center justify-center gap-3 shadow-xs">
          <Eye className="w-4 h-4" />
          <span>Viewing Portal as Student</span>
          <button
            type="button"
            onClick={() => setViewAsStudent(false)}
            className="px-2.5 py-1 rounded-lg bg-slate-950 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-slate-800"
          >
            <EyeOff className="w-3 h-3" />
            Exit Student View
          </button>
        </div>
      )}

      {bottomNavTab === 'profile' ? (
        <ProfileView
          classroom={activeClassroom}
          profile={profile}
          testsCount={tests.length}
          onSaveProfile={handleSaveProfile}
          onOpenClassrooms={() => setIsClassroomModalOpen(true)}
          onOpenLegal={() => setCurrentModule('legal')}
          onLogout={handleLogout}
          onDeleteAccount={handleDeleteAccount}
        />
      ) : (
        <main className="flex-1 p-4 max-w-md mx-auto w-full flex flex-col gap-4 pb-32">
          {announcements.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-amber-950 flex flex-col gap-1 shadow-xs">
              <span className="font-extrabold text-amber-800 uppercase tracking-wider text-[10px]">
                Platform Notice · {announcements[0].title}
              </span>
              <p className="leading-snug">{announcements[0].message}</p>
            </div>
          )}
          {isTeacher ? (
            <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-5 text-white shadow-md flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                    Educare Faculty · {(authUser.planId || 'pro').toUpperCase()} ({Math.round((authUser.storageLimitBytes || 10 * 1024 ** 3) / (1024 ** 3))} GB/class)
                  </span>
                  <h2 className="text-lg font-extrabold leading-tight mt-0.5">
                    Welcome, {authUser.name}
                  </h2>
                </div>
                {activeClassroom && (
                  <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                    Code: {activeClassroom.code}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-center">
                <div>
                  <span className="text-base font-black block">{studyFolders.length}</span>
                  <span className="text-[10px] text-indigo-100">Folders</span>
                </div>
                <div>
                  <span className="text-base font-black block">
                    {doubts.filter((d) => d.status === 'pending').length}
                  </span>
                  <span className="text-[10px] text-indigo-100">Open Doubts</span>
                </div>
                <div>
                  <span className="text-base font-black block">
                    {homework.filter((h) => h.status === 'submitted').length}
                  </span>
                  <span className="text-[10px] text-indigo-100">To Grade</span>
                </div>
              </div>
            </div>
          ) : (
            <RatingCard onRate={handleRate} />
          )}

          <FeatureGrid
            isTeacher={isTeacher}
            enabledFeatures={authUser.enabledFeatures}
            onSelectModule={(mod) => {
              if (mod === 'live-class') {
                if (liveClasses.length > 0) {
                  setActiveLiveRoom(liveClasses[0]);
                } else {
                  alert(
                    isTeacher
                      ? 'No live classes scheduled yet. Tap "Schedule Class" below to create one.'
                      : 'No live classes active right now.'
                  );
                }
              } else {
                setCurrentModule(mod);
              }
            }}
          />

          {!isTeacher && (
            <StudentCoursesSection
              refreshKey={coursesRefreshKey}
              onOpenEnrolled={async (course) => {
                if (course.classroomId) {
                  const targetCls = classrooms.find((c) => c.id === course.classroomId);
                  if (targetCls) {
                    await handleSelectClassroom(targetCls);
                  }
                }
                setCurrentModule('home');
                setBottomNavTab('home');
              }}
              onSelectCourse={async (course) => {
                if (!course.priceINR || Number(course.priceINR) <= 0) {
                  try {
                    const res = await api.buyCourse(course.id);
                    if (res?.success) {
                      const idMsg = res.enrollmentId ? `\nStudent Course ID: ${res.enrollmentId}` : '';
                      alert(`Enrolled in "${course.title}" successfully!${idMsg}`);
                      const clsRes = await api.getClassrooms();
                      setClassrooms(clsRes || []);
                      setCoursesRefreshKey((k) => k + 1);
                      setCurrentModule('home');
                      setBottomNavTab('home');
                    } else {
                      alert(res?.error || 'Could not enroll in course.');
                    }
                  } catch {
                    alert('Could not enroll in course.');
                  }
                  return;
                }
                setSelectedCourseCheckout(course);
              }}
            />
          )}

          <LiveClassesSection
            liveClasses={liveClasses}
            isTeacher={isTeacher}
            onOpenDoubtModal={() => setIsDoubtModalOpen(true)}
            onJoinLiveClass={(cls) => setActiveLiveRoom(cls)}
            onCreateLiveClass={handleCreateLiveClass}
          />
        </main>
      )}

      <BottomNav
        currentTab={bottomNavTab}
        onSelectTab={handleSelectBottomTab}
      />

      <ClassroomModal
        isOpen={isClassroomModalOpen}
        isTeacher={isTeacher}
        onClose={() => setIsClassroomModalOpen(false)}
        classrooms={classrooms}
        activeClassroom={activeClassroom}
        onSelectClassroom={handleSelectClassroom}
        onJoinCode={handleJoinClassroomCode}
        onCreateClassroom={handleCreateClassroom}
      />

      <DrawerMenu
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        activeClassroom={activeClassroom}
        profile={profile}
        isTeacher={isTeacher}
        isRealTeacher={isRealTeacher}
        viewAsStudent={viewAsStudent}
        courseStats={courseStats}
        onOpenClassrooms={() => setIsClassroomModalOpen(true)}
        onOpenProfile={() => handleSelectBottomTab('profile')}
        onOpenLegal={() => setCurrentModule('legal')}
        onToggleViewAsStudent={() => setViewAsStudent((prev) => !prev)}
        onOpenPushNotification={() => setIsPushModalOpen(true)}
        onOpenSellCourse={() => setIsSellCourseOpen(true)}
        onOpenPaymentQR={() => setIsTeacherPaymentOpen(true)}
        pendingPaymentsCount={pendingPaymentsCount}
        onOpenStudentPayments={() => setIsStudentPaymentsOpen(true)}
        onLogout={handleLogout}
      />

      {/* Floating Right-Side AI Ask Doubt Button */}
      {!isTeacher && (
        <button
          type="button"
          onClick={() => setIsDoubtModalOpen(true)}
          aria-label="Ask AI Doubt"
          className="fixed right-4 bottom-24 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 active:scale-95 text-white font-bold text-xs shadow-xl shadow-purple-500/30 border border-white/20 transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4 fill-white" />
          <span>Ask Doubt</span>
        </button>
      )}

      <AskDoubtModal
        isOpen={isDoubtModalOpen}
        onClose={() => setIsDoubtModalOpen(false)}
        onAskDoubt={handleAskDoubt}
      />

      {/* Real-Time Push Notification Toast */}
      {liveToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[92%] max-w-md bg-slate-950 text-white p-4 rounded-2xl shadow-2xl border border-purple-500/40 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                {liveToast.senderRole} · {liveToast.senderName}
              </p>
              <p className="text-sm font-extrabold truncate">{liveToast.title}</p>
              <p className="text-xs text-slate-300 mt-0.5">{liveToast.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="text-slate-400 hover:text-white p-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <SellCourseModal
        isOpen={isSellCourseOpen}
        classroom={activeClassroom}
        onClose={() => setIsSellCourseOpen(false)}
        onStatsUpdated={setCourseStats}
      />

      <PushNotificationModal
        isOpen={isPushModalOpen}
        targetLabel={activeClassroom ? `${activeClassroom.name} Students` : 'Classroom Students'}
        classroomId={activeClassroom?.id}
        onClose={() => setIsPushModalOpen(false)}
      />

      <TeacherPaymentModal
        isOpen={isTeacherPaymentOpen}
        onClose={() => {
          setIsTeacherPaymentOpen(false);
          if (authUser?.role === 'Teacher') {
            api.getTeacherPayments()
              .then((res) => setPendingPaymentsCount(Number(res?.pendingCount || 0)))
              .catch(() => {});
          }
        }}
      />

      <StudentPaymentsModal
        isOpen={isStudentPaymentsOpen}
        onClose={() => setIsStudentPaymentsOpen(false)}
      />

      <PaymentCheckoutModal
        isOpen={Boolean(selectedCourseCheckout)}
        itemType="course"
        itemId={selectedCourseCheckout?.id || ''}
        itemTitle={selectedCourseCheckout?.title || ''}
        amountINR={Number(selectedCourseCheckout?.priceINR || 0)}
        onClose={() => setSelectedCourseCheckout(null)}
        onSuccess={async (msg) => {
          const enrolledClassroomId = selectedCourseCheckout?.classroomId;
          setCoursesRefreshKey((k) => k + 1);
          const clsRes = await api.getClassrooms();
          const list = clsRes || [];
          setClassrooms(list);
          if (enrolledClassroomId) {
            const matched = list.find((c: Classroom) => c.id === enrolledClassroomId);
            if (matched) setActiveClassroom(matched);
          }
          window.setTimeout(() => {
            setSelectedCourseCheckout(null);
            setIsStudentPaymentsOpen(false);
            setCurrentModule('home');
            setBottomNavTab('home');
          }, 1200);
          console.info(msg);
        }}
      />
    </div>
  );
};
