import {
  Classroom,
  StudyFolder,
  StudySubfolder,
  StudyDocument,
  DocumentContent,
  LiveClass,
  Recording,
  FeeItem,
  TestItem,
  ChatMessage,
  HomeworkItem,
  DoubtItem,
  UserProfile,
  AuthUser,
  PlatformAnnouncement,
  PlanId,
  FeatureKey
} from '../types';

const BASE_URL = String((import.meta as any).env?.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const TOKEN_KEY = 'educare_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (res.status === 401 && path !== '/auth/login' && path !== '/auth/signup') {
    setAuthToken(null);
  }
  return res;
}

export const api = {
  // Authentication
  async signup(payload: {
    name: string;
    email: string;
    password: string;
    role?: string;
    rollNo?: string;
    targetExam?: string;
    dob?: string;
  }): Promise<{ success?: boolean; token?: string; user?: AuthUser; error?: string }> {
    const res = await authFetch('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok && data.token) {
      setAuthToken(data.token);
    }
    return data;
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ success?: boolean; token?: string; user?: AuthUser; error?: string }> {
    const res = await authFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok && data.token) {
      setAuthToken(data.token);
    }
    return data;
  },

  async getMe(): Promise<AuthUser | null> {
    const token = getAuthToken();
    if (!token) return null;
    try {
      const res = await authFetch('/auth/me');
      if (!res.ok) {
        setAuthToken(null);
        return null;
      }
      const data = await res.json();
      return data.user || null;
    } catch {
      return null;
    }
  },

  async logout(): Promise<void> {
    if (getAuthToken()) {
      try {
        await authFetch('/auth/logout', { method: 'POST' });
      } catch {
        // ignore network error on logout
      }
    }
    setAuthToken(null);
  },

  async deleteAccount(): Promise<{ success?: boolean; error?: string }> {
    const res = await authFetch('/auth/account', { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setAuthToken(null);
      return { success: true };
    }
    return { success: false, error: data.error || 'Could not delete account.' };
  },

  async getGoogleAuthStatus(): Promise<boolean> {
    try {
      const res = await fetch(`${BASE_URL}/auth/google/config`);
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data.enabled);
    } catch {
      return false;
    }
  },

  getGoogleAuthUrl(): string {
    return `${BASE_URL}/auth/google`;
  },

  async completeOnboarding(payload: {
    name: string;
    role: string;
    rollNo?: string;
    targetExam?: string;
  }): Promise<{ success?: boolean; user?: AuthUser; error?: string }> {
    const res = await authFetch('/auth/complete-onboarding', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  // Profile
  async getProfile(): Promise<UserProfile | null> {
    const res = await authFetch('/profile');
    if (!res.ok) return null;
    const data = await res.json();
    return data.profile;
  },

  async saveProfile(profile: UserProfile): Promise<{ success: boolean; profile: UserProfile }> {
    const res = await authFetch('/profile', {
      method: 'POST',
      body: JSON.stringify(profile)
    });
    return res.json();
  },

  // Classrooms
  async getClassrooms(): Promise<Classroom[]> {
    const res = await authFetch('/classrooms');
    if (!res.ok) throw new Error('Failed to fetch classrooms');
    const data = await res.json();
    return data.classrooms || [];
  },

  async createClassroom(payload: {
    name: string;
    role?: string;
    subject?: string;
    teacherName?: string;
    code?: string;
  }): Promise<{ success: boolean; classroom: Classroom; classrooms: Classroom[] }> {
    const res = await authFetch('/classrooms', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async selectClassroom(classroomId: string): Promise<Classroom | null> {
    const res = await authFetch('/classrooms/select', {
      method: 'POST',
      body: JSON.stringify({ classroomId })
    });
    const data = await res.json();
    return data.activeClassroom;
  },

  async joinClassroom(code: string): Promise<{ success: boolean; message: string; classroom?: Classroom }> {
    const res = await authFetch('/classrooms/join', {
      method: 'POST',
      body: JSON.stringify({ code })
    });
    return res.json();
  },

  // Feedback Rating
  async submitRating(stars: number, comment?: string) {
    const res = await authFetch('/feedback', {
      method: 'POST',
      body: JSON.stringify({ stars, comment })
    });
    return res.json();
  },

  // Study Materials
  async getStudyFolders(): Promise<{ totalFolders: number; folders: StudyFolder[] }> {
    const res = await authFetch('/study-materials');
    if (!res.ok) return { totalFolders: 0, folders: [] };
    return res.json();
  },

  async createStudyFolder(payload: { name: string; category?: string; classroomId?: string }) {
    const res = await authFetch('/study-materials', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async updateStudyFolder(folderId: string, payload: { name: string; category?: string }) {
    const res = await authFetch(`/study-materials/${encodeURIComponent(folderId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async deleteStudyFolder(folderId: string) {
    const res = await authFetch(`/study-materials/${encodeURIComponent(folderId)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async optimizeClassroomStorage(): Promise<{
    success?: boolean;
    optimizedCount?: number;
    bytesSaved?: number;
    usedBytes?: number;
    limitBytes?: number;
    error?: string;
  }> {
    const res = await authFetch('/study-materials/optimize-storage', {
      method: 'POST'
    });
    return res.json();
  },

  async getSubfolders(folderId: string): Promise<{ folder: StudyFolder; subfolders: StudySubfolder[] }> {
    const res = await authFetch(`/study-materials/${folderId}/subfolders`);
    return res.json();
  },

  async createSubfolder(folderId: string, payload: { name: string; type?: 'folder' | 'file' }) {
    const res = await authFetch(`/study-materials/${folderId}/subfolders`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async updateSubfolder(subfolderId: string, payload: { name: string }) {
    const res = await authFetch(`/study-materials/subfolders/${encodeURIComponent(subfolderId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async deleteSubfolder(subfolderId: string) {
    const res = await authFetch(`/study-materials/subfolders/${encodeURIComponent(subfolderId)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async getDocuments(subfolderId: string): Promise<{ subfolder: StudySubfolder; documents: StudyDocument[] }> {
    const res = await authFetch(`/study-materials/subfolder/${subfolderId}/documents`);
    return res.json();
  },

  async createDocument(
    subfolderId: string,
    payload: {
      title: string;
      subtitle?: string;
      author?: string;
      sectionTitle?: string;
      intro?: string;
      points?: string;
      allowDownload?: boolean;
    }
  ) {
    const res = await authFetch(`/study-materials/subfolder/${subfolderId}/documents`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async uploadNoteFile(
    subfolderId: string,
    file: File,
    title?: string,
    allowDownload?: boolean
  ): Promise<{ success?: boolean; document?: StudyDocument; error?: string }> {
    const formData = new FormData();
    formData.append('file', file);
    if (title?.trim()) {
      formData.append('title', title.trim());
    }
    if (allowDownload) {
      formData.append('allowDownload', 'true');
    }
    const res = await authFetch(`/study-materials/subfolder/${subfolderId}/upload`, {
      method: 'POST',
      body: formData
    });
    return res.json();
  },

  async setDocumentDownloadPermission(documentId: string, allowDownload: boolean) {
    const res = await authFetch(`/documents/${documentId}/download-permission`, {
      method: 'POST',
      body: JSON.stringify({ allowDownload })
    });
    return res.json();
  },

  async updateDocument(
    documentId: string,
    payload: {
      title?: string;
      subtitle?: string;
      sectionTitle?: string;
      intro?: string;
      points?: string;
      allowDownload?: boolean;
    }
  ) {
    const res = await authFetch(`/documents/${encodeURIComponent(documentId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async deleteDocument(documentId: string) {
    const res = await authFetch(`/documents/${encodeURIComponent(documentId)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async fetchMediaBlobUrl(fileId: string): Promise<string> {
    const res = await authFetch(`/uploads/${encodeURIComponent(fileId)}`);
    if (!res.ok) {
      throw new Error('Failed to load file');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  getDirectMediaUrl(fileId: string): string {
    const token = getAuthToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${BASE_URL}/uploads/${encodeURIComponent(fileId)}${qs}`;
  },

  async getDocumentContent(documentId: string): Promise<{ document: DocumentContent }> {
    const res = await authFetch(`/documents/${documentId}`);
    if (!res.ok) throw new Error('Document not found');
    return res.json();
  },

  async toggleBookmark(documentId: string): Promise<{ success: boolean; isBookmarked: boolean }> {
    const res = await authFetch(`/documents/${documentId}/bookmark`, {
      method: 'POST'
    });
    return res.json();
  },

  // Live Classes
  async getLiveClasses(): Promise<LiveClass[]> {
    const res = await authFetch('/live-classes');
    if (!res.ok) return [];
    const data = await res.json();
    return data.liveClasses || [];
  },

  async createLiveClass(payload: {
    title: string;
    teacher?: string;
    subject?: string;
    time?: string;
    duration?: string;
    scheduledStartAt?: number;
    durationMinutes?: number;
  }) {
    const res = await authFetch('/live-classes', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  // Recordings
  async getRecordings(): Promise<Recording[]> {
    const res = await authFetch('/recordings');
    if (!res.ok) return [];
    const data = await res.json();
    return data.recordings || [];
  },

  async createRecording(payload: { title: string; teacher?: string; subject?: string; duration?: string }) {
    const res = await authFetch('/recordings', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async uploadRecording(
    file: Blob | File,
    meta: { title: string; teacher?: string; subject?: string; duration?: string },
    filename = 'live-class-recording.webm'
  ) {
    const formData = new FormData();
    formData.append('file', file, filename);
    formData.append('title', meta.title);
    if (meta.teacher) formData.append('teacher', meta.teacher);
    if (meta.subject) formData.append('subject', meta.subject);
    if (meta.duration) formData.append('duration', meta.duration);
    const res = await authFetch('/recordings/upload', {
      method: 'POST',
      body: formData
    });
    return res.json();
  },

  async deleteRecording(recId: string) {
    const res = await authFetch(`/recordings/${encodeURIComponent(recId)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  // Fees
  async getFees(): Promise<{
    totalFee: number;
    paidFee: number;
    pendingFee: number;
    currency: string;
    installments: FeeItem[];
  }> {
    const res = await authFetch('/fees');
    if (!res.ok) return { totalFee: 0, paidFee: 0, pendingFee: 0, currency: '₹', installments: [] };
    return res.json();
  },

  async createFeeInstallment(payload: {
    title: string;
    month?: string;
    amount: number;
    dueDate?: string;
    registrationId?: string;
    registrationIds?: string[];
  }) {
    const res = await authFetch('/fees/installments', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async payFee(installmentId: string) {
    const res = await authFetch('/fees/pay', {
      method: 'POST',
      body: JSON.stringify({ installmentId })
    });
    return res.json();
  },

  // Live Class Real-Time Signaling & Events
  getLiveClassEventsUrl(liveId: string, peerId: string): string {
    const token = getAuthToken();
    const qs = new URLSearchParams({ peerId });
    if (token) qs.set('token', token);
    return `${BASE_URL}/live-classes/${encodeURIComponent(liveId)}/events?${qs.toString()}`;
  },

  async sendLiveClassSignal(liveId: string, payload: Record<string, any>) {
    const res = await authFetch(`/live-classes/${encodeURIComponent(liveId)}/signal`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async uploadLivePresentation(liveId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await authFetch(`/live-classes/${encodeURIComponent(liveId)}/presentation-upload`, {
      method: 'POST',
      body: formData
    });
    return res.json();
  },

  getAuthedAssetUrl(rawApiUrl: string): string {
    const token = getAuthToken();
    if (!token) return rawApiUrl;
    const sep = rawApiUrl.includes('?') ? '&' : '?';
    return `${rawApiUrl}${sep}token=${encodeURIComponent(token)}`;
  },

  // Tests
  async getTests(): Promise<TestItem[]> {
    const res = await authFetch('/tests');
    if (!res.ok) return [];
    const data = await res.json();
    return data.tests || [];
  },

  async createTest(payload: {
    title: string;
    subject?: string;
    durationMinutes?: number;
    questions: { question: string; options: string[]; correctAnswer: number; explanation?: string }[];
  }) {
    const res = await authFetch('/tests', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async addTestQuestions(
    testId: string,
    questions: { question: string; options: string[]; correctAnswer: number; explanation?: string }[]
  ) {
    const res = await authFetch(`/tests/${encodeURIComponent(testId)}/questions`, {
      method: 'POST',
      body: JSON.stringify({ questions })
    });
    return res.json();
  },

  async deleteTest(testId: string) {
    const res = await authFetch(`/tests/${encodeURIComponent(testId)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async submitTest(testId: string, answers: Record<string, number>) {
    const res = await authFetch(`/tests/${testId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers })
    });
    return res.json();
  },

  // Chat
  async getChatMessages(): Promise<ChatMessage[]> {
    const res = await authFetch('/chats');
    if (!res.ok) return [];
    const data = await res.json();
    return data.messages || [];
  },

  async getChatState(): Promise<{ messages: ChatMessage[]; chatMuted: boolean }> {
    const res = await authFetch('/chats');
    if (!res.ok) return { messages: [], chatMuted: false };
    const data = await res.json();
    return { messages: data.messages || [], chatMuted: Boolean(data.chatMuted) };
  },

  async setClassroomChatMuted(muted: boolean): Promise<{ success?: boolean; chatMuted?: boolean }> {
    const res = await authFetch('/chats/mute', {
      method: 'POST',
      body: JSON.stringify({ muted })
    });
    return res.json();
  },

  async sendMessage(text: string, senderName?: string) {
    const res = await authFetch('/chats', {
      method: 'POST',
      body: JSON.stringify({ text, senderName })
    });
    return res.json();
  },

  // Homework
  async getHomework(): Promise<HomeworkItem[]> {
    const res = await authFetch('/homework');
    if (!res.ok) return [];
    const data = await res.json();
    return data.homework || [];
  },

  async createHomework(payload: { title: string; subject?: string; dueDate?: string; description?: string }) {
    const res = await authFetch('/homework', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async submitHomework(id: string, notes?: string) {
    const res = await authFetch(`/homework/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ notes })
    });
    return res.json();
  },

  async gradeHomework(id: string, grade: string, feedback?: string) {
    const res = await authFetch(`/homework/${id}/grade`, {
      method: 'POST',
      body: JSON.stringify({ grade, feedback })
    });
    return res.json();
  },

  // Smart Learning Assistant (backend-powered; no provider details exposed)
  async summarizeNotes(text: string, subject = 'General') {
    const res = await authFetch('/assistant/summarize', {
      method: 'POST',
      body: JSON.stringify({ text, subject })
    });
    return res.json();
  },

  async generateQuizQuestions(topic: string, subject = 'General', count = 5) {
    const res = await authFetch('/assistant/quiz-generate', {
      method: 'POST',
      body: JSON.stringify({ topic, subject, count })
    });
    return res.json();
  },

  // Doubts
  async getDoubts(): Promise<DoubtItem[]> {
    const res = await authFetch('/doubts');
    if (!res.ok) return [];
    const data = await res.json();
    return data.doubts || [];
  },

  async askDoubt(question: string, subject?: string) {
    const res = await authFetch('/doubts', {
      method: 'POST',
      body: JSON.stringify({ question, subject })
    });
    return res.json();
  },

  async answerDoubt(id: string, answer: string) {
    const res = await authFetch(`/doubts/${id}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer })
    });
    return res.json();
  },

  // Announcements
  async getAnnouncements(): Promise<PlatformAnnouncement[]> {
    const res = await authFetch('/announcements');
    if (!res.ok) return [];
    const data = await res.json();
    return data.announcements || [];
  },

  // Platform Owner Portal
  async getOwnerSetupStatus(): Promise<boolean> {
    try {
      const res = await fetch(`${BASE_URL}/owner/setup-status`);
      if (!res.ok) return true;
      const data = await res.json();
      return Boolean(data.hasOwner);
    } catch {
      return true;
    }
  },

  async setupOwner(payload: { name: string; email: string; password: string }) {
    const res = await authFetch('/owner/setup', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok && data.token) {
      setAuthToken(data.token);
    }
    return data;
  },

  async getOwnerOverview() {
    const res = await authFetch('/owner/overview');
    if (!res.ok) throw new Error('Unauthorized');
    return res.json();
  },

  async setUserStatus(userId: string, status: 'active' | 'suspended') {
    const res = await authFetch(`/owner/users/${userId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status })
    });
    return res.json();
  },

  async updateTeacherPlan(
    teacherId: string,
    payload: { planId: PlanId; storageGB: number; enabledFeatures: FeatureKey[] }
  ) {
    const res = await authFetch(`/owner/teachers/${teacherId}/plan`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async toggleUserVerify(userId: string) {
    const res = await authFetch(`/owner/users/${userId}/verify`, {
      method: 'POST'
    });
    return res.json();
  },

  async deleteUser(userId: string) {
    const res = await authFetch(`/owner/users/${userId}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async deleteChatMessage(id: string) {
    const res = await authFetch(`/owner/chats/${id}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async createAnnouncement(payload: { title: string; message: string }) {
    const res = await authFetch('/owner/announcements', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async deleteAnnouncement(id: string) {
    const res = await authFetch(`/owner/announcements/${id}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  // Course Selling & Teacher Earnings
  async getCourses() {
    const res = await authFetch('/courses');
    if (!res.ok) return { courses: [], totalEarned: 0, totalSales: 0 };
    return res.json();
  },

  async createCourse(payload: { title: string; subject?: string; priceINR: number; description?: string; classroomId?: string }) {
    const res = await authFetch('/courses', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async deleteCourse(id: string) {
    const res = await authFetch(`/courses/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async buyCourse(id: string) {
    const res = await authFetch(`/courses/${encodeURIComponent(id)}/buy`, {
      method: 'POST'
    });
    return res.json();
  },

  // Real-Time Push Notifications
  getNotificationsStreamUrl(): string {
    const token = getAuthToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${BASE_URL}/notifications/stream${qs}`;
  },

  async getNotifications() {
    const res = await authFetch('/notifications');
    if (!res.ok) return { notifications: [], unreadCount: 0 };
    return res.json();
  },

  async markNotificationsRead() {
    const res = await authFetch('/notifications/mark-read', { method: 'POST' });
    return res.json();
  },

  async sendPushNotification(payload: { title: string; message: string; classroomId?: string }) {
    const res = await authFetch('/notifications/send', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  // Payment Gateway (Owner: Razorpay | Teacher: Own UPI ID + QR Code)
  async getPaymentConfig(itemType: 'plan' | 'course' | 'fee' = 'plan', itemId = '') {
    const qs = new URLSearchParams({ itemType, itemId });
    const res = await authFetch(`/payments/config?${qs.toString()}`);
    if (!res.ok) return { gateway: itemType === 'plan' ? 'razorpay' : 'teacher_upi_qr', razorpayConfigured: false, manualUpiEnabled: false, upiId: '', payeeName: 'Educare', qrUrl: '' };
    return res.json();
  },

  async getTeacherPaymentSettings() {
    const res = await authFetch('/teacher/payment-settings');
    if (!res.ok) return { upiId: '', payeeName: '', qrUrl: '', merchantCode: '', razorpayConnected: false, razorpayKeyIdPreview: '', platformGatewayAvailable: false };
    return res.json();
  },

  async saveTeacherPaymentSettings(payload: {
    upiId: string;
    payeeName: string;
    usePlatformGateway?: boolean;
    qrImage?: File | null;
  }) {
    const formData = new FormData();
    formData.append('upiId', payload.upiId);
    formData.append('payeeName', payload.payeeName);
    if (payload.usePlatformGateway !== undefined) formData.append('usePlatformGateway', String(payload.usePlatformGateway));
    if (payload.qrImage) formData.append('qrImage', payload.qrImage);
    const res = await authFetch('/teacher/payment-settings', {
      method: 'POST',
      body: formData
    });
    return res.json();
  },

  async createTeacherGatewayOrder(payload: { itemType: 'course' | 'fee'; itemId: string }) {
    const res = await authFetch('/teacher-gateway/order', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async verifyTeacherGatewayPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) {
    const res = await authFetch('/teacher-gateway/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async getAppLinks(): Promise<{ playStoreUrl: string; apkDownloadUrl: string }> {
    try {
      const res = await fetch(`${BASE_URL}/app-links`);
      if (!res.ok) return { playStoreUrl: '', apkDownloadUrl: '' };
      return res.json();
    } catch {
      return { playStoreUrl: '', apkDownloadUrl: '' };
    }
  },

  async updateOwnerAppLinks(payload: { playStoreUrl: string; apkDownloadUrl?: string }) {
    const res = await authFetch('/owner/app-links', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async getOwnerPayouts() {
    const res = await authFetch('/owner/payouts');
    if (!res.ok) return { payouts: [], pendingTotal: 0, platformCommissionPct: 2 };
    return res.json();
  },

  async updatePlatformCommission(commissionPct: number) {
    const res = await authFetch('/owner/payouts/commission', {
      method: 'POST',
      body: JSON.stringify({ commissionPct })
    });
    return res.json();
  },

  async markPayoutSettled(id: string, settlementRef?: string) {
    const res = await authFetch(`/owner/payouts/${encodeURIComponent(id)}/mark-paid`, {
      method: 'POST',
      body: JSON.stringify({ settlementRef })
    });
    return res.json();
  },

  async getMyPayments() {
    const res = await authFetch('/payments/my');
    if (!res.ok) return { payments: [] };
    return res.json();
  },

  async getTeacherPayments() {
    const res = await authFetch('/teacher/payments');
    if (!res.ok) return { payments: [] };
    return res.json();
  },

  async approveTeacherPayment(id: string) {
    const res = await authFetch(`/teacher/payments/${encodeURIComponent(id)}/approve`, { method: 'POST' });
    return res.json();
  },

  async rejectTeacherPayment(id: string, reason?: string) {
    const res = await authFetch(`/teacher/payments/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
    return res.json();
  },

  async createRazorpayOrder(payload: { itemType: 'plan' | 'course' | 'fee'; itemId: string; couponCode?: string; useWallet?: boolean }) {
    const res = await authFetch('/payments/razorpay/create-order', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async verifyRazorpayPayment(payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
    const res = await authFetch('/payments/razorpay/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async submitManualUpiPayment(payload: { itemType: 'plan' | 'course' | 'fee'; itemId: string; utrRef: string; couponCode?: string; useWallet?: boolean }) {
    const res = await authFetch('/payments/upi/submit', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async getOwnerPayments() {
    const res = await authFetch('/owner/payments');
    if (!res.ok) return { payments: [], settings: { upiId: '', payeeName: 'Educare', manualUpiEnabled: true }, razorpayConfigured: false };
    return res.json();
  },

  async updateOwnerPaymentSettings(payload: { upiId: string; payeeName: string; manualUpiEnabled: boolean }) {
    const res = await authFetch('/owner/payment-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async approveOwnerPayment(id: string) {
    const res = await authFetch(`/owner/payments/${encodeURIComponent(id)}/approve`, { method: 'POST' });
    return res.json();
  },

  async rejectOwnerPayment(id: string, reason?: string) {
    const res = await authFetch(`/owner/payments/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
    return res.json();
  },

  async getOwnerSystemStatus() {
    const res = await authFetch('/owner/system-status');
    return res.json();
  },

  async cleanExpiredCache() {
    const res = await authFetch('/cache/clean', {
      method: 'POST'
    });
    return res.json();
  },

  async flushServerCache() {
    const res = await authFetch('/cache/flush', {
      method: 'POST'
    });
    return res.json();
  },

  async ownerEndLiveClass(liveId: string) {
    const res = await authFetch(`/owner/live-classes/${encodeURIComponent(liveId)}/end`, {
      method: 'POST'
    });
    return res.json();
  },

  // Plans, Refer & Earn, and Coupons
  async getPlans() {
    const res = await authFetch('/plans');
    if (!res.ok) return { plans: [] };
    return res.json();
  },

  async getOwnerPlans() {
    const res = await authFetch('/owner/plans');
    if (!res.ok) return { plans: [] };
    return res.json();
  },

  async updateOwnerPlan(
    planId: PlanId,
    payload: {
      name?: string;
      priceINR?: number;
      originalPriceINR?: number;
      storageGB?: number;
      maxCourses?: number;
      badge?: string;
      features?: FeatureKey[];
    }
  ) {
    const res = await authFetch(`/owner/plans/${encodeURIComponent(planId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async validateCoupon(code: string, planId: PlanId) {
    const res = await authFetch('/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, planId })
    });
    return res.json();
  },

  async subscribePlan(planId: PlanId, couponCode?: string, useWallet?: boolean) {
    const res = await authFetch('/plans/subscribe', {
      method: 'POST',
      body: JSON.stringify({ planId, couponCode, useWallet })
    });
    return res.json();
  },

  async getMyReferrals() {
    const res = await authFetch('/referrals/me');
    if (!res.ok) return null;
    return res.json();
  },

  async applyReferralCode(code: string) {
    const res = await authFetch('/referrals/apply', {
      method: 'POST',
      body: JSON.stringify({ code })
    });
    return res.json();
  },

  async getOwnerCoupons() {
    const res = await authFetch('/owner/coupons');
    if (!res.ok) return { coupons: [] };
    return res.json();
  },

  async createOwnerCoupon(payload: {
    code: string;
    discountType: 'percent' | 'flat';
    discountValue: number;
    minAmount?: number;
    maxUses?: number;
    expiresAt?: string;
  }) {
    const res = await authFetch('/owner/coupons', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async toggleOwnerCoupon(id: string) {
    const res = await authFetch(`/owner/coupons/${encodeURIComponent(id)}/toggle`, {
      method: 'POST'
    });
    return res.json();
  },

  async deleteOwnerCoupon(id: string) {
    const res = await authFetch(`/owner/coupons/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
    return res.json();
  }
};
