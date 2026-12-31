import React from 'react';
import {
  X,
  BookOpen,
  Award,
  Bell,
  Shield,
  LogOut,
  GraduationCap,
  ChevronRight,
  Eye,
  EyeOff,
  BellRing,
  IndianRupee,
  TrendingUp,
  QrCode,
  Receipt
} from 'lucide-react';
import { Classroom, UserProfile } from '../types';

interface DrawerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  activeClassroom: Classroom | null;
  profile: UserProfile | null;
  isTeacher?: boolean;
  isRealTeacher?: boolean;
  viewAsStudent?: boolean;
  courseStats?: { totalEarned: number; totalSales: number };
  onOpenClassrooms: () => void;
  onOpenProfile: () => void;
  onOpenLegal: () => void;
  onToggleViewAsStudent?: () => void;
  onOpenPushNotification?: () => void;
  onOpenSellCourse?: () => void;
  onOpenPaymentQR?: () => void;
  pendingPaymentsCount?: number;
  onOpenStudentPayments?: () => void;
  onLogout: () => void;
}

export const DrawerMenu: React.FC<DrawerMenuProps> = ({
  isOpen,
  onClose,
  activeClassroom,
  profile,
  isTeacher = false,
  isRealTeacher = false,
  viewAsStudent = false,
  courseStats = { totalEarned: 0, totalSales: 0 },
  onOpenClassrooms,
  onOpenProfile,
  onOpenLegal,
  onToggleViewAsStudent,
  onOpenPushNotification,
  onOpenSellCourse,
  onOpenPaymentQR,
  pendingPaymentsCount = 0,
  onOpenStudentPayments,
  onLogout
}) => {
  if (!isOpen) return null;

  const initials = profile?.name
    ? profile.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'ED';

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200">
        <div className="p-5 bg-gradient-to-br from-purple-700 via-indigo-700 to-purple-800 text-white flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-200">
              Educare Portal
            </span>
            <button
              onClick={onClose}
              className="p-1 rounded-full text-white/80 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className="flex items-center gap-3 mt-1 cursor-pointer"
          >
            <div className="w-13 h-13 rounded-2xl bg-white text-purple-700 font-extrabold text-xl flex items-center justify-center shadow-md">
              {initials}
            </div>
            <div className="flex flex-col min-w-0">
              <h2 className="font-extrabold text-base truncate">
                {profile?.name || 'Set Up Profile'}
              </h2>
              <span className="text-xs text-purple-200 truncate">
                {profile?.rollNo ? `ID: ${profile.rollNo}` : 'Tap to configure profile'}
              </span>
            </div>
          </div>

          <div
            onClick={() => {
              onClose();
              onOpenClassrooms();
            }}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 cursor-pointer flex items-center justify-between transition-colors mt-1"
          >
            <div className="flex items-center gap-2 truncate">
              <GraduationCap className="w-4 h-4 text-purple-300 shrink-0" />
              <span className="text-xs font-medium truncate">
                {activeClassroom?.name || 'No Classroom Selected'}
              </span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-1.5 text-sm text-slate-700">
          {isRealTeacher && (
            <div className="mb-2 pb-2.5 border-b border-slate-100 flex flex-col gap-1.5">
              <span className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Teacher Tools
              </span>

              {onToggleViewAsStudent && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onToggleViewAsStudent();
                  }}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-amber-50/80 hover:bg-amber-100 text-amber-900 transition-colors text-left"
                >
                  {viewAsStudent ? (
                    <EyeOff className="w-5 h-5 text-amber-700 shrink-0" />
                  ) : (
                    <Eye className="w-5 h-5 text-amber-700 shrink-0" />
                  )}
                  <span className="font-bold text-xs">
                    {viewAsStudent ? 'Exit Student View' : 'View as Student'}
                  </span>
                </button>
              )}

              {onOpenPushNotification && isTeacher && (
                <button
                  type="button"
                  disabled={!activeClassroom}
                  onClick={() => {
                    onClose();
                    onOpenPushNotification();
                  }}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-purple-50/80 hover:bg-purple-100 text-purple-900 transition-colors text-left disabled:opacity-50"
                >
                  <BellRing className="w-5 h-5 text-purple-600 shrink-0" />
                  <span className="font-bold text-xs">Send Push Notification to Students</span>
                </button>
              )}

              {onOpenPaymentQR && isTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPaymentQR();
                  }}
                  className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-emerald-50/80 hover:bg-emerald-100 text-emerald-900 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <QrCode className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span className="font-bold text-xs truncate">My Payment QR &amp; UPI</span>
                  </div>
                  {pendingPaymentsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold shrink-0 animate-pulse">
                      {pendingPaymentsCount}
                    </span>
                  )}
                </button>
              )}

              {onOpenSellCourse && isTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSellCourse();
                  }}
                  className="p-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 text-white shadow-sm flex items-center justify-between gap-2 text-left mt-1"
                >
                  <div className="min-w-0">
                    <span className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider text-emerald-100">
                      <TrendingUp className="w-3 h-3" /> Teacher Monetization
                    </span>
                    <span className="block text-xs font-extrabold truncate mt-0.5">
                      Sell Courses &amp; Earn
                    </span>
                    <span className="block text-[10px] text-emerald-50/90">
                      ₹{courseStats.totalEarned.toLocaleString()} earned · {courseStats.totalSales} sold
                    </span>
                  </div>
                  <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <IndianRupee className="w-4 h-4" />
                  </div>
                </button>
              )}
            </div>
          )}

          <button
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className="flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 transition-colors text-left"
          >
            <Award className="w-5 h-5 text-purple-600" />
            <span className="font-semibold">My Profile & Settings</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onOpenClassrooms();
            }}
            className="flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 transition-colors text-left"
          >
            <BookOpen className="w-5 h-5 text-purple-600" />
            <span className="font-semibold">Manage Classrooms</span>
          </button>

          {!isTeacher && onOpenStudentPayments && (
            <button
              onClick={() => {
                onClose();
                onOpenStudentPayments();
              }}
              className="flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 transition-colors text-left"
            >
              <Receipt className="w-5 h-5 text-emerald-600" />
              <span className="font-semibold">My Payments &amp; Receipts</span>
            </button>
          )}

          <button
            onClick={() => {
              onClose();
            }}
            className="flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 transition-colors text-left"
          >
            <Bell className="w-5 h-5 text-purple-600" />
            <span className="font-semibold">Notifications</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onOpenLegal();
            }}
            className="flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 transition-colors text-left"
          >
            <Shield className="w-5 h-5 text-purple-600" />
            <span className="font-semibold">Legal, Privacy & Terms</span>
          </button>
        </div>

        <div className="p-4 border-t border-slate-100 flex flex-col gap-2">
          <button
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex items-center gap-2 p-2.5 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
          <span className="text-[10px] text-slate-400 text-center">
            Educare App
          </span>
        </div>
      </div>
    </div>
  );
};
