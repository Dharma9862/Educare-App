export interface Classroom {
  id: string;
  name: string;
  shortName: string;
  role: string;
  code: string;
  isActive: boolean;
  studentCount: number;
  subject: string;
  teacherName: string;
  avatarColor: string;
  storageUsedBytes?: number;
  storageLimitBytes?: number;
}

export interface FeedbackRating {
  id: string;
  stars: number;
  comment?: string;
  createdAt: string;
}

export interface StudyFolder {
  id: string;
  classroomId: string;
  name: string;
  date: string;
  fileCount: number;
  subfolderCount: number;
  hasChildren: boolean;
  category?: string;
}

export interface StudySubfolder {
  id: string;
  folderId: string;
  name: string;
  type: 'folder' | 'file';
  date: string;
  itemCount: number;
}

export interface StudyDocument {
  id: string;
  subfolderId: string;
  title: string;
  type: string; // 'PDF Document' | 'Video Note' | 'Image Note' | 'Smart Note'
  mediaType?: 'notebook' | 'pdf' | 'video' | 'image';
  fileId?: string;
  mimeType?: string;
  compressed?: boolean;
  videoOptimized?: boolean;
  compressedSize?: number;
  rawSizeBytes?: number;
  date: string;
  pageCount: number;
  size: string;
  author: string;
  isBookmarked?: boolean;
  allowDownload?: boolean;
}

export interface HighlightItem {
  id: string;
  text: string;
  highlightedWord?: string;
  subBullet?: string[];
}

export interface DocumentSection {
  id: string;
  sectionNumber: number;
  title: string;
  subtitle?: string;
  intro?: string;
  introHighlight?: string;
  items: HighlightItem[];
}

export interface DocumentContent {
  id: string;
  title: string;
  subtitle: string;
  tagline: string;
  pageNumber: number;
  totalPages: number;
  footerNote: string;
  sections: DocumentSection[];
}

export interface LiveClass {
  id: string;
  title: string;
  teacher: string;
  subject: string;
  time: string;
  duration: string;
  scheduledStartAt?: number;
  durationMinutes?: number;
  endsAt?: number;
  autoEnded?: boolean;
  status: 'live' | 'upcoming' | 'completed';
  viewerCount: number;
  roomUrl?: string;
}

export interface Recording {
  id: string;
  title: string;
  teacher: string;
  subject: string;
  date: string;
  duration: string;
  views: number;
  thumbnailUrl: string;
  videoUrl?: string;
  fileId?: string;
  size?: string;
  chapters: { time: string; title: string }[];
}

export interface FeeItem {
  id: string;
  title: string;
  month: string;
  amount: number;
  status: 'paid' | 'pending' | 'overdue' | 'pending_approval';
  dueDate: string;
  paidDate?: string;
  receiptNumber?: string;
  receiptId?: string;
  studentId?: string;
  studentName?: string;
  registrationId?: string;
  teacherId?: string;
  teacherName?: string;
  paymentMethod?: string;
}

export interface TestQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface TestItem {
  id: string;
  title: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  questionsCount: number;
  status: 'available' | 'completed';
  score?: number;
  completedAt?: string;
  questions: TestQuestion[];
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderRole: 'teacher' | 'student' | 'system';
  avatar?: string;
  text: string;
  timestamp: string;
  isSelf?: boolean;
}

export interface HomeworkItem {
  id: string;
  title: string;
  subject: string;
  assignedDate: string;
  dueDate: string;
  status: 'pending' | 'submitted' | 'graded';
  grade?: string;
  description: string;
  submissionDate?: string;
  feedback?: string;
}

export type FeatureKey =
  | 'live-class'
  | 'recording'
  | 'fees'
  | 'study-material'
  | 'test'
  | 'chat'
  | 'homework'
  | 'doubts'
  | 'downloads'
  | 'sell-courses';

export type PlanId =
  | 'starter'
  | 'basic_monthly'
  | 'basic_annual'
  | 'pro'
  | 'pro_annual'
  | 'enterprise'
  | 'enterprise_annual';

export interface PlanItem {
  id: PlanId;
  name: string;
  billingCycle: 'free' | 'monthly' | 'annual';
  priceINR: number;
  originalPriceINR?: number;
  storageGB: number;
  storageLimitBytes: number;
  maxCourses?: number;
  features: FeatureKey[];
  priceLabel: string;
  badge?: string;
}

export interface CouponItem {
  id: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minAmount: number;
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  active: boolean;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  rollNo: string;
  targetExam: string;
  dob?: string;
  status?: 'active' | 'suspended';
  verified?: boolean;
  planId?: PlanId;
  storageLimitBytes?: number;
  enabledFeatures?: FeatureKey[];
  referralCode?: string;
  walletCredits?: number;
  referralCount?: number;
  onboardingCompleted?: boolean;
  createdAt: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  createdBy: string;
}

export interface UserProfile {
  name: string;
  rollNo: string;
  role: string;
  targetExam: string;
  email: string;
  dob?: string;
}

export interface DoubtItem {
  id: string;
  question: string;
  subject: string;
  status: 'resolved' | 'pending';
  askedAt: string;
  answer?: string;
  answeredBy?: string;
}
