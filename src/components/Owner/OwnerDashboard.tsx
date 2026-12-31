import React, { useState, useEffect } from 'react';
import {
  Shield,
  Users,
  IndianRupee,
  Star,
  Megaphone,
  MessageSquare,
  LogOut,
  CheckCircle2,
  Ban,
  Trash2,
  Search,
  Plus,
  RefreshCw,
  Sliders,
  X,
  Database,
  HardDrive,
  Video,
  Power,
  Activity,
  Tag,
  Menu,
  BellRing,
  Send,
  Crown,
  Pencil,
  CreditCard,
  QrCode
} from 'lucide-react';
import { api } from '../../services/api';
import { AuthUser, FeatureKey, PlanId } from '../../types';

const FEATURE_LABELS: { key: FeatureKey; label: string }[] = [
  { key: 'study-material', label: 'Study Material (PDF/Video/Image)' },
  { key: 'live-class', label: 'Live Classes' },
  { key: 'recording', label: 'Class Recordings' },
  { key: 'test', label: 'Online Tests' },
  { key: 'homework', label: 'Homework & Grading' },
  { key: 'fees', label: 'Fee Billing' },
  { key: 'chat', label: 'Class Chat' },
  { key: 'doubts', label: 'Doubts Q&A' },
  { key: 'downloads', label: 'Allow Student Downloads' },
  { key: 'sell-courses', label: 'Sell Courses & Monetize' }
];

const PLAN_PRESETS: Record<PlanId, { label: string; storageGB: number; features: FeatureKey[] }> = {
  starter: {
    label: 'Free Starter (1 GB)',
    storageGB: 1,
    features: ['study-material', 'chat', 'homework']
  },
  basic_monthly: {
    label: 'Basic Monthly (5 GB)',
    storageGB: 5,
    features: ['study-material', 'chat', 'homework', 'test']
  },
  basic_annual: {
    label: 'Basic Annual (5 GB)',
    storageGB: 5,
    features: ['study-material', 'chat', 'homework', 'test']
  },
  pro: {
    label: 'Pro Monthly (10 GB)',
    storageGB: 10,
    features: ['study-material', 'chat', 'homework', 'live-class', 'recording', 'test']
  },
  pro_annual: {
    label: 'Pro Annual (10 GB)',
    storageGB: 10,
    features: ['study-material', 'chat', 'homework', 'live-class', 'recording', 'test']
  },
  enterprise: {
    label: 'Enterprise Monthly (50 GB)',
    storageGB: 50,
    features: ['study-material', 'chat', 'homework', 'live-class', 'recording', 'test', 'fees', 'doubts', 'downloads']
  },
  enterprise_annual: {
    label: 'Enterprise Annual (50 GB)',
    storageGB: 50,
    features: ['study-material', 'chat', 'homework', 'live-class', 'recording', 'test', 'fees', 'doubts', 'downloads']
  }
};

interface OwnerDashboardProps {
  owner: AuthUser;
  onLogout: () => void;
}

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({ owner, onLogout }) => {
  const [tab, setTab] = useState<'overview' | 'users' | 'plans' | 'payments' | 'revenue' | 'moderation' | 'coupons' | 'system'>('overview');
  const [ownerPayments, setOwnerPayments] = useState<any[]>([]);
  const [ownerPayouts, setOwnerPayouts] = useState<any[]>([]);
  const [commissionPct, setCommissionPct] = useState(2);
  const [savingCommission, setSavingCommission] = useState(false);
  const [commissionStatus, setCommissionStatus] = useState<string | null>(null);
  const [pendingPayoutTotal, setPendingPayoutTotal] = useState(0);
  const [playStoreUrl, setPlayStoreUrl] = useState('');
  const [apkDownloadUrl, setApkDownloadUrl] = useState('');
  const [savingAppLinks, setSavingAppLinks] = useState(false);
  const [appLinksStatus, setAppLinksStatus] = useState<string | null>(null);
  const [upiIdInput, setUpiIdInput] = useState('');
  const [payeeNameInput, setPayeeNameInput] = useState('Educare');
  const [manualUpiEnabled, setManualUpiEnabled] = useState(true);
  const [rzpReady, setRzpReady] = useState(false);
  const [savingPaySettings, setSavingPaySettings] = useState(false);
  const [catalogPlans, setCatalogPlans] = useState<any[]>([]);
  const [editingCatalogPlan, setEditingCatalogPlan] = useState<any | null>(null);
  const [editPlanName, setEditPlanName] = useState('');
  const [editPlanPrice, setEditPlanPrice] = useState(0);
  const [editPlanStorage, setEditPlanStorage] = useState(1);
  const [editPlanMaxCourses, setEditPlanMaxCourses] = useState(1);
  const [editPlanBadge, setEditPlanBadge] = useState('');
  const [editPlanFeatures, setEditPlanFeatures] = useState<FeatureKey[]>([]);
  const [savingCatalogPlan, setSavingCatalogPlan] = useState(false);
  const [data, setData] = useState<any>(null);
  const [sysData, setSysData] = useState<any>(null);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [cpnCode, setCpnCode] = useState('');
  const [cpnType, setCpnType] = useState<'percent' | 'flat'>('percent');
  const [cpnValue, setCpnValue] = useState(20);
  const [cpnMinAmount, setCpnMinAmount] = useState(0);
  const [cpnMaxUses, setCpnMaxUses] = useState(100);
  const [cpnError, setCpnError] = useState<string | null>(null);
  const [flushingCache, setFlushingCache] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [pushTitle, setPushTitle] = useState('');
  const [pushMsg, setPushMsg] = useState('');
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [sendingPush, setSendingPush] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  // Plan & Storage Modal State for Teachers
  const [editingTeacher, setEditingTeacher] = useState<AuthUser | null>(null);
  const [planId, setPlanId] = useState<PlanId>('pro');
  const [storageGB, setStorageGB] = useState<number>(10);
  const [enabledFeatures, setEnabledFeatures] = useState<FeatureKey[]>([]);
  const [savingPlan, setSavingPlan] = useState(false);

  const openPlanModal = (u: AuthUser) => {
    setEditingTeacher(u);
    const pId = (u.planId as PlanId) || 'pro';
    setPlanId(pId);
    setStorageGB(
      u.storageLimitBytes
        ? Math.max(1, Math.round(u.storageLimitBytes / (1024 * 1024 * 1024)))
        : PLAN_PRESETS[pId].storageGB
    );
    setEnabledFeatures(u.enabledFeatures || [...PLAN_PRESETS[pId].features]);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacher) return;
    setSavingPlan(true);
    try {
      await api.updateTeacherPlan(editingTeacher.id, {
        planId,
        storageGB,
        enabledFeatures
      });
      setEditingTeacher(null);
      await loadOverview();
    } finally {
      setSavingPlan(false);
    }
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const [res, sys, cpn, pln, pay, po, links] = await Promise.all([
        api.getOwnerOverview(),
        api.getOwnerSystemStatus().catch(() => null),
        api.getOwnerCoupons().catch(() => ({ coupons: [] })),
        api.getOwnerPlans().catch(() => ({ plans: [] })),
        api.getOwnerPayments().catch(() => null),
        api.getOwnerPayouts().catch(() => null),
        api.getAppLinks().catch(() => null)
      ]);
      if (links) {
        setPlayStoreUrl(links.playStoreUrl || '');
        setApkDownloadUrl(links.apkDownloadUrl || '');
      }
      setData(res);
      if (sys) setSysData(sys);
      if (cpn?.coupons) setCoupons(cpn.coupons);
      if (pln?.plans) setCatalogPlans(pln.plans);
      if (pay) {
        setOwnerPayments(pay.payments || []);
        setUpiIdInput(pay.settings?.upiId || '');
        setPayeeNameInput(pay.settings?.payeeName || 'Educare');
        setManualUpiEnabled(pay.settings?.manualUpiEnabled !== false);
        setRzpReady(Boolean(pay.razorpayConfigured));
      }
      if (po) {
        setOwnerPayouts(Array.isArray(po.payouts) ? po.payouts : []);
        setCommissionPct(Number(po.platformCommissionPct ?? 2));
        setPendingPayoutTotal(Number(po.pendingTotal || 0));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCleanCache = async () => {
    setFlushingCache(true);
    try {
      await api.cleanExpiredCache();
      await loadOverview();
    } finally {
      setFlushingCache(false);
    }
  };

  const handleFlushCache = async () => {
    setFlushingCache(true);
    try {
      await api.flushServerCache();
      await loadOverview();
    } finally {
      setFlushingCache(false);
    }
  };

  const handleForceEndLive = async (liveId: string) => {
    if (!confirm('Force-end this live class for all students?')) return;
    await api.ownerEndLiveClass(liveId);
    await loadOverview();
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleToggleStatus = async (u: AuthUser) => {
    const next = u.status === 'suspended' ? 'active' : 'suspended';
    await api.setUserStatus(u.id, next);
    await loadOverview();
  };

  const handleVerify = async (u: AuthUser) => {
    await api.toggleUserVerify(u.id);
    await loadOverview();
  };

  const handleDeleteUser = async (u: AuthUser) => {
    if (!confirm(`Delete user ${u.name} (${u.email})?`)) return;
    await api.deleteUser(u.id);
    await loadOverview();
  };

  const handleDeleteChat = async (id: string) => {
    await api.deleteChatMessage(id);
    await loadOverview();
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    setSavingAnn(true);
    try {
      await api.createAnnouncement({ title: annTitle.trim(), message: annMessage.trim() });
      setAnnTitle('');
      setAnnMessage('');
      await loadOverview();
    } finally {
      setSavingAnn(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    await api.deleteAnnouncement(id);
    await loadOverview();
  };

  const stats = data?.stats || {};
  const users: AuthUser[] = (data?.users || []).filter(
    (u: AuthUser) =>
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.role.toLowerCase().includes(userSearch.toLowerCase())
  );

  const navItems: { id: typeof tab; label: string; icon: React.ReactNode; desc: string }[] = [
    { id: 'overview', label: 'Overview', icon: <Shield className="w-4 h-4" />, desc: 'Platform KPIs & summary' },
    { id: 'users', label: `Users & Plans (${stats.totalUsers || 0})`, icon: <Users className="w-4 h-4" />, desc: 'Manage students, teachers & quotas' },
    { id: 'plans', label: `Edit Plans (${catalogPlans.length})`, icon: <Crown className="w-4 h-4" />, desc: 'Edit pricing, storage & features' },
    { id: 'payments', label: `Razorpay Payments (${ownerPayments.filter((p) => p.status === 'pending_approval').length})`, icon: <CreditCard className="w-4 h-4" />, desc: 'Platform Razorpay plan billing & logs' },
    { id: 'revenue', label: 'Revenue & Ratings', icon: <IndianRupee className="w-4 h-4" />, desc: 'Fees, billing & app feedback' },
    { id: 'coupons', label: `Coupons (${coupons.length})`, icon: <Tag className="w-4 h-4" />, desc: 'Promo codes & discounts' },
    { id: 'moderation', label: 'Notices & Moderation', icon: <Megaphone className="w-4 h-4" />, desc: 'Announcements & chat safety' },
    { id: 'system', label: 'System & Live', icon: <Database className="w-4 h-4" />, desc: 'Cache cleaner, storage & live monitor' }
  ];

  const activeNav = navItems.find((n) => n.id === tab) || navItems[0];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Owner Header with 3-Line Hamburger Nav Button */}
      <header className="sticky top-0 z-30 bg-slate-950 text-white px-4 py-3.5 border-b border-slate-800">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-label="Open admin menu"
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm shrink-0">
              <Shield className="w-5 h-5 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight truncate">
                Educare Owner Admin
              </h1>
              <span className="text-xs text-amber-400 font-semibold truncate block">
                {activeNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={loadOverview}
              title="Refresh data"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Out 3-Line Admin Navigation Drawer */}
      {navOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setNavOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-slate-950 text-white h-full flex flex-col shadow-2xl border-r border-slate-800">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center">
                  <Shield className="w-5 h-5 stroke-[2.4]" />
                </div>
                <div>
                  <p className="text-sm font-extrabold leading-tight">Owner Panel</p>
                  <p className="text-[11px] text-slate-400 truncate max-w-[150px]">{owner.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNavOpen(false)}
                aria-label="Close admin menu"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 p-3 flex flex-col gap-1.5 overflow-y-auto">
              {navItems.map((item) => {
                const isActive = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setNavOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-3 rounded-2xl flex items-center gap-3 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <span className="block text-xs font-extrabold truncate">{item.label}</span>
                      <span className={`block text-[10px] truncate ${isActive ? 'text-slate-800' : 'text-slate-500'}`}>
                        {item.desc}
                      </span>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setNavOpen(false);
                  onLogout();
                }}
                className="w-full py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-5xl mx-auto w-full p-4 flex flex-col gap-5 pb-16">
        {tab === 'overview' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs font-semibold text-slate-400">Total Users</span>
                <div className="text-2xl font-black text-slate-900 mt-1">{stats.totalUsers || 0}</div>
                <span className="text-[11px] text-slate-500">
                  {stats.totalStudents || 0} Students · {stats.totalTeachers || 0} Teachers
                </span>
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs font-semibold text-slate-400">Classrooms</span>
                <div className="text-2xl font-black text-indigo-700 mt-1">{stats.totalClassrooms || 0}</div>
                <span className="text-[11px] text-slate-500">{stats.totalFolders || 0} Study Folders</span>
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs font-semibold text-slate-400">Fees Collected</span>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  ₹{(stats.paidFee || 0).toLocaleString()}
                </div>
                <span className="text-[11px] text-amber-600 font-semibold">
                  ₹{(stats.pendingFee || 0).toLocaleString()} Pending
                </span>
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
                <span className="text-xs font-semibold text-slate-400">App Rating</span>
                <div className="text-2xl font-black text-amber-600 mt-1 flex items-center gap-1">
                  <span>{stats.averageRating || '0.0'}</span>
                  <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                </div>
                <span className="text-[11px] text-slate-500">{stats.totalFeedback || 0} Reviews</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-4 rounded-2xl bg-white border border-slate-200/70">
                <span className="text-lg font-black text-slate-800 block">{stats.totalLiveClasses || 0}</span>
                <span className="text-xs text-slate-500">Live Classes</span>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200/70">
                <span className="text-lg font-black text-slate-800 block">{stats.totalTests || 0}</span>
                <span className="text-xs text-slate-500">Tests Created</span>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200/70">
                <span className="text-lg font-black text-slate-800 block">{stats.totalHomework || 0}</span>
                <span className="text-xs text-slate-500">Homework Tasks</span>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200/70">
                <span className="text-lg font-black text-slate-800 block">{stats.totalDoubts || 0}</span>
                <span className="text-xs text-slate-500">Doubts Asked</span>
              </div>
            </div>
          </>
        )}

        {tab === 'users' && (
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, email, or role..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">{u.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.role === 'Owner'
                          ? 'bg-amber-100 text-amber-800'
                          : u.role === 'Teacher'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-purple-100 text-purple-700'
                      }`}>
                        {u.role}
                      </span>
                      {u.verified && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      )}
                      {u.status === 'suspended' && (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                          Suspended
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {u.email}
                      {u.role === 'Teacher' && (
                        <span className="ml-2 text-indigo-700 font-semibold">
                          · Plan: {(u.planId || 'pro').toUpperCase()} ({Math.round((u.storageLimitBytes || 10 * 1024 ** 3) / (1024 ** 3))} GB/class, {(u.enabledFeatures || []).length} features)
                        </span>
                      )}
                    </p>
                  </div>

                  {u.role !== 'Owner' && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {u.role === 'Teacher' && (
                        <button
                          onClick={() => openPlanModal(u)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          Plan &amp; Storage
                        </button>
                      )}
                      <button
                        onClick={() => handleVerify(u)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold"
                      >
                        {u.verified ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        onClick={() => handleToggleStatus(u)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {u.status === 'suspended' ? 'Activate' : 'Suspend'}
                      </button>
                      <button
                        onClick={() => handleDeleteUser(u)}
                        className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
                        title="Delete user"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'revenue' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <h3 className="font-extrabold text-slate-900 text-base">Fee Revenue Breakdown</h3>
              <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                <span className="text-slate-500">Total Billed</span>
                <span className="font-bold text-slate-900">₹{(stats.totalFee || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs py-2 border-b border-slate-100">
                <span className="text-slate-500">Collected</span>
                <span className="font-bold text-emerald-700">₹{(stats.paidFee || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs py-2">
                <span className="text-slate-500">Pending</span>
                <span className="font-bold text-amber-700">₹{(stats.pendingFee || 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <h3 className="font-extrabold text-slate-900 text-base">User Ratings & Feedback</h3>
              {(data?.feedback || []).length === 0 ? (
                <p className="text-xs text-slate-400">No ratings submitted yet.</p>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {data.feedback.map((fb: any) => (
                    <div key={fb.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-600">{'★'.repeat(fb.stars)} ({fb.stars}/5)</span>
                        <span className="text-slate-400">{fb.createdAt}</span>
                      </div>
                      {fb.comment && <p className="text-slate-700 mt-1">{fb.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'moderation' && (
          <div className="flex flex-col gap-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!pushTitle.trim() || !pushMsg.trim()) return;
                setSendingPush(true);
                setPushStatus(null);
                try {
                  const res = await api.sendPushNotification({
                    title: pushTitle.trim(),
                    message: pushMsg.trim()
                  });
                  if (res.success) {
                    setPushStatus('Push notification broadcasted live to all students!');
                    setPushTitle('');
                    setPushMsg('');
                  } else {
                    setPushStatus(res.error || 'Failed to send push notification.');
                  }
                } finally {
                  setSendingPush(false);
                }
              }}
              className="p-5 rounded-3xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 flex flex-col gap-3 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-purple-600" />
                <h3 className="text-sm font-extrabold text-slate-900">Send Push Notification to All Students</h3>
              </div>
              <input
                type="text"
                value={pushTitle}
                onChange={(e) => setPushTitle(e.target.value)}
                placeholder="Push Title (e.g. New Exam Alert!) *"
                className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                required
              />
              <textarea
                value={pushMsg}
                onChange={(e) => setPushMsg(e.target.value)}
                placeholder="Push Message *"
                rows={2}
                className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs"
                required
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-700">{pushStatus || ''}</span>
                <button
                  type="submit"
                  disabled={sendingPush}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingPush ? 'Sending...' : 'Broadcast Push'}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-600" />
                Global Announcements
              </h3>
              <form onSubmit={handleCreateAnnouncement} className="flex flex-col gap-2">
                <input
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement Title *"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
                <textarea
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Message visible to all Students & Teachers *"
                  rows={3}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
                <button
                  type="submit"
                  disabled={savingAnn}
                  className="self-end flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {savingAnn ? 'Publishing...' : 'Broadcast Notice'}
                </button>
              </form>

              <div className="flex flex-col gap-2 mt-2">
                {(data?.announcements || []).map((a: any) => (
                  <div key={a.id} className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70 flex items-start justify-between gap-2 text-xs">
                    <div>
                      <strong className="text-slate-900 block">{a.title}</strong>
                      <p className="text-slate-700 mt-0.5">{a.message}</p>
                    </div>
                    <button onClick={() => handleDeleteAnnouncement(a.id)} className="text-rose-600 p-1">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-purple-600" />
                Chat Moderation
              </h3>
              {(data?.chats || []).length === 0 ? (
                <p className="text-xs text-slate-400">No chat messages to moderate.</p>
              ) : (
                <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
                  {data.chats.map((m: any) => (
                    <div key={m.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-start justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-slate-800">{m.senderName}</span>{' '}
                        <span className="text-[10px] text-slate-400">({m.senderRole})</span>
                        <p className="text-slate-700 mt-0.5">{m.text}</p>
                      </div>
                      <button onClick={() => handleDeleteChat(m.id)} className="text-rose-600 p-1 shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>
        )}

        {tab === 'plans' && (
          <div className="flex flex-col gap-4">
            {editingCatalogPlan && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingCatalogPlan(true);
                  try {
                    const res = await api.updateOwnerPlan(editingCatalogPlan.id, {
                      name: editPlanName.trim(),
                      priceINR: editPlanPrice,
                      storageGB: editPlanStorage,
                      maxCourses: editPlanMaxCourses,
                      badge: editPlanBadge.trim(),
                      features: editPlanFeatures
                    });
                    if (res.success) {
                      setEditingCatalogPlan(null);
                      await loadOverview();
                    }
                  } finally {
                    setSavingCatalogPlan(false);
                  }
                }}
                className="p-5 rounded-3xl bg-amber-50 border border-amber-200 flex flex-col gap-3 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Edit Plan: {editingCatalogPlan.name} ({editingCatalogPlan.billingCycle})
                  </h3>
                  <button type="button" onClick={() => setEditingCatalogPlan(null)} className="text-slate-500 hover:text-slate-800">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
                  <input
                    type="text"
                    value={editPlanName}
                    onChange={(e) => setEditPlanName(e.target.value)}
                    placeholder="Plan Name"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold"
                    required
                  />
                  <input
                    type="number"
                    min={0}
                    value={editPlanPrice}
                    onChange={(e) => setEditPlanPrice(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="Price (₹)"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold"
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={editPlanStorage}
                    onChange={(e) => setEditPlanStorage(Math.max(1, Number(e.target.value) || 1))}
                    placeholder="Storage (GB)"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold"
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={editPlanMaxCourses}
                    onChange={(e) => setEditPlanMaxCourses(Math.max(1, Number(e.target.value) || 1))}
                    placeholder="Max Courses"
                    title="Maximum courses teacher can add on this plan"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold"
                    required
                  />
                  <input
                    type="text"
                    value={editPlanBadge}
                    onChange={(e) => setEditPlanBadge(e.target.value)}
                    placeholder="Badge (e.g. Popular)"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {FEATURE_LABELS.map((f) => {
                    const checked = editPlanFeatures.includes(f.key);
                    return (
                      <label
                        key={f.key}
                        className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 cursor-pointer text-[11px] font-semibold text-slate-700"
                      >
                        <span className="truncate">{f.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditPlanFeatures((prev) =>
                              checked ? prev.filter((k) => k !== f.key) : [...prev, f.key]
                            )
                          }
                          className="w-3.5 h-3.5 accent-indigo-600 shrink-0 ml-1"
                        />
                      </label>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCatalogPlan(null)}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingCatalogPlan}
                    className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {savingCatalogPlan ? 'Saving...' : 'Save Plan Changes'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {catalogPlans.map((p) => (
                <div key={p.id} className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-slate-900">{p.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                        {p.billingCycle}
                      </span>
                    </div>
                    <p className="text-xl font-black text-purple-700 mt-1">{p.priceLabel}</p>
                    <p className="text-xs text-slate-500 font-semibold">
                      {p.storageGB} GB / class · Up to {p.maxCourses || 1} course{(p.maxCourses || 1) === 1 ? '' : 's'}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {(p.features || []).map((f: string) => (
                        <span key={f} className="px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-bold text-slate-600 capitalize">
                          {f.replace('-', ' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatalogPlan(p);
                      setEditPlanName(p.name);
                      setEditPlanPrice(p.priceINR);
                      setEditPlanStorage(p.storageGB);
                      setEditPlanMaxCourses(p.maxCourses || 1);
                      setEditPlanBadge(p.badge || '');
                      setEditPlanFeatures(p.features || []);
                    }}
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Plan
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'payments' && (
          <div className="flex flex-col gap-4">
            {/* Platform Razorpay Status (Plans Only) */}
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-sm font-extrabold text-slate-900">Platform Payment Gateway (Razorpay Only)</h3>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${rzpReady ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                  Gateway: {rzpReady ? 'Active' : 'Pending Setup'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Platform subscription plans are billed exclusively through our approved online payment gateway using credentials managed securely on the server. When a teacher has not registered their own gateway, student course payments can also run through the Platform Gateway and appear in the <strong>Teacher Payout Ledger</strong> below.
              </p>
            </div>

            {/* Teacher Payout Ledger & Commission */}
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Teacher Payout Ledger ({ownerPayouts.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Pending payout total: <strong className="text-amber-700">₹{pendingPayoutTotal.toLocaleString('en-IN')}</strong>
                  </p>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSavingCommission(true);
                    setCommissionStatus(null);
                    try {
                      const res = await api.updatePlatformCommission(commissionPct);
                      if (res?.success) {
                        setCommissionStatus(`Saved (${res.platformCommissionPct}% fee)`);
                        await loadOverview();
                        window.setTimeout(() => setCommissionStatus(null), 2500);
                      } else {
                        setCommissionStatus(res?.error || 'Could not save fee.');
                      }
                    } catch {
                      setCommissionStatus('Could not save fee.');
                    } finally {
                      setSavingCommission(false);
                    }
                  }}
                  className="flex items-center gap-2 text-xs flex-wrap"
                >
                  <span className="text-[11px] font-bold text-slate-600">Platform Fee %:</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(Math.max(0, Math.min(50, Number(e.target.value) || 0)))}
                    className="w-16 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-center"
                  />
                  <button
                    type="submit"
                    disabled={savingCommission}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold disabled:opacity-50"
                  >
                    {savingCommission ? 'Saving...' : 'Save'}
                  </button>
                  {commissionStatus && (
                    <span className="text-[11px] font-bold text-emerald-700">{commissionStatus}</span>
                  )}
                </form>
              </div>
              {ownerPayouts.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No teacher payouts queued yet. Sales made via the Platform Gateway for teachers without their own keys will appear here.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {ownerPayouts.map((po) => (
                    <div key={po.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {po.teacherName} — <span className="text-emerald-700">Net ₹{po.netPayoutINR}</span>{' '}
                          <span className="text-[10px] text-slate-400 font-normal">
                            (Gross ₹{po.grossINR} · Fee {po.commissionPct}%)
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {po.itemTitle} · Student: {po.studentName}
                          {po.teacherUpiId ? ` · UPI: ${po.teacherUpiId}` : ''} · {po.createdAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          po.status === 'settled' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {po.status}
                        </span>
                        {po.status === 'pending' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const ref = window.prompt(`Settlement UTR / Reference for ${po.teacherName} (₹${po.netPayoutINR}):`, '');
                              if (ref === null) return;
                              const res = await api.markPayoutSettled(po.id, ref);
                              if (res?.success) {
                                await loadOverview();
                              } else {
                                alert(res?.error || 'Could not mark payout as paid.');
                              }
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transactions & Logs */}
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Platform Payments &amp; Transaction Logs ({ownerPayments.length})
              </h3>
              {ownerPayments.length === 0 ? (
                <p className="text-xs text-slate-400">No payments recorded yet.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {ownerPayments.map((p) => (
                    <div key={p.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {p.itemTitle} — <span className="text-purple-700">₹{p.finalAmount}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {p.userName} ({p.userEmail}) · {p.method === 'manual_upi' || p.method === 'teacher_upi_qr' ? `UPI UTR: ${p.utrRef}` : p.method} · {p.createdAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          p.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : p.status === 'pending_approval'
                            ? 'bg-amber-100 text-amber-800'
                            : p.status === 'rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}>
                          {p.status.replace('_', ' ')}
                        </span>
                        {p.status === 'pending_approval' && (
                          <>
                            <button
                              onClick={async () => { await api.approveOwnerPayment(p.id); await loadOverview(); }}
                              className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={async () => { await api.rejectOwnerPayment(p.id); await loadOverview(); }}
                              className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'coupons' && (
          <div className="flex flex-col gap-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setCpnError(null);
                const res = await api.createOwnerCoupon({
                  code: cpnCode.trim(),
                  discountType: cpnType,
                  discountValue: cpnValue,
                  minAmount: cpnMinAmount,
                  maxUses: cpnMaxUses
                });
                if (res.success) {
                  setCpnCode('');
                  await loadOverview();
                } else {
                  setCpnError(res.error || 'Could not create coupon.');
                }
              }}
              className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3"
            >
              <h3 className="text-sm font-extrabold text-slate-900">Create Coupon Code</h3>
              {cpnError && <p className="text-xs font-bold text-rose-600">{cpnError}</p>}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                <input
                  type="text"
                  value={cpnCode}
                  onChange={(e) => setCpnCode(e.target.value.toUpperCase())}
                  placeholder="Code (e.g. SAVE20)"
                  className="col-span-2 sm:col-span-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold uppercase"
                  required
                />
                <select
                  value={cpnType}
                  onChange={(e) => setCpnType(e.target.value as 'percent' | 'flat')}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="percent">% Off</option>
                  <option value="flat">₹ Flat Off</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={cpnValue}
                  onChange={(e) => setCpnValue(Number(e.target.value))}
                  placeholder="Value"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  required
                />
                <input
                  type="number"
                  min={0}
                  value={cpnMinAmount}
                  onChange={(e) => setCpnMinAmount(Number(e.target.value))}
                  placeholder="Min ₹"
                  title="Minimum order amount"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
                <input
                  type="number"
                  min={0}
                  value={cpnMaxUses}
                  onChange={(e) => setCpnMaxUses(Number(e.target.value))}
                  placeholder="Max uses"
                  title="0 = unlimited"
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="self-end px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Coupon
              </button>
            </form>

            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-2.5">
              <h3 className="text-sm font-extrabold text-slate-900">Active &amp; Saved Coupons</h3>
              {coupons.length === 0 ? (
                <p className="text-xs text-slate-400">No coupons created yet.</p>
              ) : (
                coupons.map((c) => (
                  <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-black text-purple-700 text-sm">{c.code}</span>
                      <span className="ml-2 font-bold text-slate-800">
                        {c.discountType === 'percent' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Used: {c.usedCount || 0}{c.maxUses > 0 ? ` / ${c.maxUses}` : ' (∞)'} · Min: ₹{c.minAmount || 0}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={async () => { await api.toggleOwnerCoupon(c.id); await loadOverview(); }}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                          c.active ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        onClick={async () => { await api.deleteOwnerCoupon(c.id); await loadOverview(); }}
                        className="p-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'system' && (
          <div className="flex flex-col gap-5">
            {/* App Download Links (Google Play / APK) */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingAppLinks(true);
                setAppLinksStatus(null);
                try {
                  const res = await api.updateOwnerAppLinks({
                    playStoreUrl: playStoreUrl.trim(),
                    apkDownloadUrl: apkDownloadUrl.trim()
                  });
                  if (res?.success) {
                    setAppLinksStatus('App download links saved!');
                    window.setTimeout(() => setAppLinksStatus(null), 2500);
                  } else {
                    setAppLinksStatus(res?.error || 'Could not save app links.');
                  }
                } catch {
                  setAppLinksStatus('Could not save app links.');
                } finally {
                  setSavingAppLinks(false);
                }
              }}
              className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Android App Download Links (Landing Page)
                </h3>
                {appLinksStatus && (
                  <span className="text-[11px] font-bold text-emerald-700">{appLinksStatus}</span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="url"
                  value={playStoreUrl}
                  onChange={(e) => setPlayStoreUrl(e.target.value)}
                  placeholder="Google Play Store URL (https://play.google.com/store/apps/details?id=...)"
                  className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
                <input
                  type="url"
                  value={apkDownloadUrl}
                  onChange={(e) => setApkDownloadUrl(e.target.value)}
                  placeholder="Direct APK Download URL (optional, https://...)"
                  className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingAppLinks}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingAppLinks ? 'Saving...' : 'Save App Links'}
                </button>
              </div>
            </form>

            {/* Services Health & Cache Control */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="w-5 h-5 text-indigo-600" />
                    <h3 className="text-sm font-extrabold text-slate-900">Cache Management</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleCleanCache}
                      disabled={flushingCache}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200 disabled:opacity-50"
                    >
                      Clean Expired
                    </button>
                    <button
                      onClick={handleFlushCache}
                      disabled={flushingCache}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 disabled:opacity-50"
                    >
                      {flushingCache ? 'Cleaning...' : 'Flush All'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Backend</span>
                    <span className="font-bold text-slate-900 uppercase">{sysData?.cache?.backend || 'memory-fallback'}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Hits / Misses</span>
                    <span className="font-bold text-slate-900">
                      {sysData?.cache?.hits || 0} / {sysData?.cache?.misses || 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Hit Rate</span>
                    <span className="font-bold text-emerald-700">
                      {(() => {
                        const h = sysData?.cache?.hits || 0;
                        const m = sysData?.cache?.misses || 0;
                        return h + m > 0 ? `${Math.round((h / (h + m)) * 100)}%` : '0%';
                      })()}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Cached Keys</span>
                    <span className="font-bold text-slate-900">{sysData?.cache?.memoryKeys || 0}</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Auto-cleaner runs every 60s · Purged: {sysData?.cache?.totalCleanedEntries || 0}
                  {sysData?.cache?.lastCleanedAt ? ` · Last: ${sysData.cache.lastCleanedAt}` : ''}
                </p>
              </div>

              <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-5 h-5 text-purple-600" />
                  <h3 className="text-sm font-extrabold text-slate-900">Storage &amp; Compression</h3>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Stored Size</span>
                    <span className="font-bold text-purple-700">
                      {((sysData?.storage?.totalStoredBytes || 0) / (1024 * 1024)).toFixed(2)} MB
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Space Saved</span>
                    <span className="font-bold text-emerald-700">
                      {((sysData?.storage?.bytesSaved || 0) / (1024 * 1024)).toFixed(2)} MB
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Uploaded Files</span>
                    <span className="font-bold text-slate-900">{sysData?.storage?.totalFiles || 0}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block">Compressed</span>
                    <span className="font-bold text-slate-900">{sysData?.storage?.compressedCount || 0}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Platform Services Status */}
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-extrabold text-slate-900">Platform Services</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                  <span className="font-bold text-emerald-900">Database</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">Online</span>
                </div>
                <div className={`p-3 rounded-2xl border flex items-center justify-between ${sysData?.services?.aiConfigured ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                  <span className="font-bold text-slate-800">AI Doubt Engine</span>
                  <span className={`px-2 py-0.5 rounded-full text-white text-[10px] font-bold ${sysData?.services?.aiConfigured ? 'bg-emerald-600' : 'bg-amber-500'}`}>
                    {sysData?.services?.aiConfigured ? 'Active' : 'Pending Key'}
                  </span>
                </div>
                <div className={`p-3 rounded-2xl border flex items-center justify-between ${sysData?.services?.googleAuthConfigured ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                  <span className="font-bold text-slate-800">Google OAuth</span>
                  <span className={`px-2 py-0.5 rounded-full text-white text-[10px] font-bold ${sysData?.services?.googleAuthConfigured ? 'bg-emerald-600' : 'bg-amber-500'}`}>
                    {sysData?.services?.googleAuthConfigured ? 'Active' : 'Unconfigured'}
                  </span>
                </div>
              </div>
            </div>

            {/* Live Classes Monitor */}
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-rose-600" />
                <h3 className="text-sm font-extrabold text-slate-900">Live Classes Monitor</h3>
              </div>
              {(!sysData?.liveClasses || sysData.liveClasses.length === 0) ? (
                <p className="text-xs text-slate-400">No live classes created yet.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {sysData.liveClasses.map((lc: any) => (
                    <div key={lc.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 block truncate">{lc.title}</span>
                        <span className="text-slate-500">{lc.teacher} · {lc.subject} · {lc.viewerCount} viewers</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${lc.status === 'live' ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-600'}`}>
                          {lc.status}
                        </span>
                        {lc.status === 'live' && (
                          <button
                            onClick={() => handleForceEndLive(lc.id)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                          >
                            <Power className="w-3 h-3" />
                            End
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Classrooms Storage Table */}
            <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                <h3 className="text-sm font-extrabold text-slate-900">Classrooms Overview</h3>
              </div>
              {(!sysData?.classrooms || sysData.classrooms.length === 0) ? (
                <p className="text-xs text-slate-400">No classrooms created yet.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {sysData.classrooms.map((c: any) => (
                    <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 block truncate">{c.name}</span>
                        <span className="text-slate-500">Code: {c.code} · {c.studentCount} students</span>
                      </div>
                      <span className="font-bold text-purple-700 shrink-0">
                        {(c.storageUsedBytes / (1024 * 1024)).toFixed(2)} MB / {Math.round(c.storageLimitBytes / (1024 * 1024 * 1024))} GB
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      {/* Plan & Storage Management Modal for Teachers */}
      {editingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Manage Plan &amp; Storage
                </h3>
                <p className="text-xs text-slate-500">
                  Teacher: {editingTeacher.name} ({editingTeacher.email})
                </p>
              </div>
              <button
                onClick={() => setEditingTeacher(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                  Select Plan Preset
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(PLAN_PRESETS) as PlanId[]).map((pid) => (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => {
                        setPlanId(pid);
                        setStorageGB(PLAN_PRESETS[pid].storageGB);
                        setEnabledFeatures([...PLAN_PRESETS[pid].features]);
                      }}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all ${
                        planId === pid
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {PLAN_PRESETS[pid].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">
                  Storage Quota per Class (GB)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={storageGB}
                  onChange={(e) => setStorageGB(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                  Enabled Features for This Teacher
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {FEATURE_LABELS.map((f) => {
                    const checked = enabledFeatures.includes(f.key);
                    return (
                      <label
                        key={f.key}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer text-xs font-semibold text-slate-700"
                      >
                        <span>{f.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setEnabledFeatures((prev) =>
                              checked ? prev.filter((k) => k !== f.key) : [...prev, f.key]
                            );
                          }}
                          className="w-4 h-4 accent-indigo-600"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingTeacher(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingPlan ? 'Saving...' : 'Save Plan & Storage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
