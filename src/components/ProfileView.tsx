import React, { useState, useEffect } from 'react';
import { ChevronRight, Save, Edit3, LogOut, Trash2, Gift, Copy, Check, Tag, Crown, Wallet } from 'lucide-react';
import { Classroom, UserProfile, PlanItem, PlanId } from '../types';
import { api } from '../services/api';
import { PaymentCheckoutModal } from './Modules/PaymentCheckoutModal';

interface ProfileViewProps {
  classroom: Classroom | null;
  profile: UserProfile | null;
  testsCount: number;
  onSaveProfile: (profile: UserProfile) => Promise<void>;
  onOpenClassrooms: () => void;
  onOpenLegal: () => void;
  onLogout: () => void;
  onDeleteAccount?: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  classroom,
  profile,
  testsCount,
  onSaveProfile,
  onOpenClassrooms,
  onOpenLegal,
  onLogout,
  onDeleteAccount
}) => {
  const [isEditing, setIsEditing] = useState(!profile);
  const [name, setName] = useState(profile?.name || '');
  const [rollNo, setRollNo] = useState(profile?.rollNo || '');
  const [role, setRole] = useState(profile?.role || 'Student');
  const [targetExam, setTargetExam] = useState(profile?.targetExam || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [dob, setDob] = useState(profile?.dob || '');
  const [saving, setSaving] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Plans, Coupons & Refer & Earn State
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [billingToggle, setBillingToggle] = useState<'monthly' | 'annual'>('monthly');
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [couponResult, setCouponResult] = useState<{ discountAmount: number; finalPrice: number; code: string } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [useWallet, setUseWallet] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [refData, setRefData] = useState<{
    referralCode: string;
    walletCredits: number;
    referralCount: number;
    rewardPerReferral: number;
    alreadyReferred: boolean;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [applyRefCode, setApplyRefCode] = useState('');
  const [refMsg, setRefMsg] = useState<string | null>(null);

  useEffect(() => {
    api.getPlans().then((r) => setPlans(r.plans || [])).catch(() => {});
    api.getMyReferrals().then((r) => r && setRefData(r)).catch(() => {});
  }, []);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setRollNo(profile.rollNo);
      setRole(profile.role);
      setTargetExam(profile.targetExam);
      setEmail(profile.email);
      setDob(profile.dob || '');
      setIsEditing(false);
    }
  }, [profile]);

  const initials = name
    ? name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'ED';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        name: name.trim(),
        rollNo: rollNo.trim(),
        role: role.trim() || 'Student',
        targetExam: targetExam.trim(),
        email: email.trim(),
        dob: dob.trim()
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 pb-24">
      <div className="bg-white p-6 border-b border-slate-100 flex flex-col items-center text-center shadow-xs">
        <div className="relative">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white font-black text-2xl flex items-center justify-center shadow-md">
            {initials}
          </div>
          <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white"></span>
        </div>

        <h1 className="text-xl font-extrabold text-slate-900 mt-3">
          {profile?.name || 'Complete Your Profile'}
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          {profile?.role || 'Educare Learner'} {profile?.targetExam ? `· ${profile.targetExam}` : ''}
        </p>
        {profile?.rollNo && (
          <span className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200/50">
            ID: {profile.rollNo}
          </span>
        )}
        {!isEditing && (
          <button
            onClick={() => setIsEditing(true)}
            className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Profile
          </button>
        )}
      </div>

      <div className="p-4 max-w-lg mx-auto w-full flex flex-col gap-4">
        {isEditing && (
          <form onSubmit={handleSubmit} className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
            <h3 className="font-extrabold text-slate-900 text-sm">Profile Details</h3>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name *"
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              required
            />
            <input
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="Roll No / Student ID"
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role (Student / Teacher)"
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <input
              type="text"
              value={targetExam}
              onChange={(e) => setTargetExam(e.target.value)}
              placeholder="Course or Target Exam"
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <div>
              <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                Date of Birth
              </label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>
            <div className="flex gap-2 justify-end">
              {profile && (
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        )}

        {/* Active Classroom */}
        <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Enrolled Classroom
            </span>
            <button
              onClick={onOpenClassrooms}
              className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-0.5"
            >
              {classroom ? 'Switch' : 'Add'} <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {classroom ? (
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                {classroom.name.slice(0, 3).toUpperCase()}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">{classroom.name}</h3>
                <p className="text-xs text-slate-500">
                  Instructor: {classroom.teacherName} · Code: {classroom.code}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">No active classroom selected.</p>
          )}
        </div>

        <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-2 text-xs text-slate-600">
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span>Tests Available</span>
            <span className="font-bold text-slate-800">{testsCount}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span>Email</span>
            <span className="font-bold text-slate-800">{profile?.email || 'Not set'}</span>
          </div>
          <div className="flex justify-between py-1">
            <span>Date of Birth</span>
            <span className="font-bold text-slate-800">{profile?.dob || 'Not set'}</span>
          </div>
        </div>

        {/* Refer & Earn Card */}
        <div className="p-4 rounded-3xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-md flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5" />
              <div>
                <h3 className="text-sm font-extrabold">Refer &amp; Earn</h3>
                <p className="text-[11px] text-purple-100">Earn ₹200 for every friend who joins!</p>
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-2xl bg-white/15 backdrop-blur-xs text-right">
              <span className="text-[10px] text-purple-100 flex items-center gap-1 justify-end">
                <Wallet className="w-3 h-3" /> Wallet
              </span>
              <span className="text-sm font-black">₹{refData?.walletCredits || 0}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white/15 p-2.5 rounded-2xl">
            <span className="flex-1 font-mono font-extrabold text-sm tracking-wider pl-1">
              {refData?.referralCode || 'LOADING...'}
            </span>
            <button
              type="button"
              onClick={() => {
                if (!refData?.referralCode) return;
                navigator.clipboard?.writeText(refData.referralCode);
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white text-purple-700 text-xs font-bold"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="text-[11px] text-purple-100">
            Total Referrals: <strong className="text-white">{refData?.referralCount || 0}</strong> · Friends get ₹100 welcome bonus.
          </div>

          {!refData?.alreadyReferred && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!applyRefCode.trim()) return;
                const res = await api.applyReferralCode(applyRefCode.trim());
                if (res.success) {
                  setRefMsg(res.message || 'Referral applied!');
                  setApplyRefCode('');
                  const updated = await api.getMyReferrals();
                  if (updated) setRefData(updated);
                } else {
                  setRefMsg(res.error || 'Could not apply code.');
                }
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={applyRefCode}
                onChange={(e) => setApplyRefCode(e.target.value.toUpperCase())}
                placeholder="Have a friend's code?"
                className="flex-1 px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-semibold placeholder-slate-400"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold"
              >
                Apply
              </button>
            </form>
          )}
          {refMsg && <p className="text-[11px] font-bold text-amber-200">{refMsg}</p>}
        </div>

        {/* Monthly & Annual Plans + Coupon Code */}
        <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                Plans &amp; Offers
              </span>
            </div>
            <div className="flex bg-slate-100 p-0.5 rounded-xl text-[11px] font-bold">
              <button
                type="button"
                onClick={() => { setBillingToggle('monthly'); setCouponResult(null); setCouponError(null); }}
                className={`px-2.5 py-1 rounded-lg ${billingToggle === 'monthly' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-500'}`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => { setBillingToggle('annual'); setCouponResult(null); setCouponError(null); }}
                className={`px-2.5 py-1 rounded-lg ${billingToggle === 'annual' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-500'}`}
              >
                Annual (-20%)
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {plans
              .filter((p) => p.billingCycle === 'free' || p.billingCycle === billingToggle)
              .map((p) => {
                const isSelected = selectedPlanId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(p.id);
                      setCouponResult(null);
                      setCouponError(null);
                      setPlanNotice(null);
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'bg-purple-50 border-purple-500 ring-1 ring-purple-400'
                        : 'bg-slate-50 border-slate-200/80 hover:border-purple-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">{p.name}</span>
                      {p.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          {p.badge}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="text-sm font-black text-purple-700">{p.priceLabel}</span>
                      <span className="text-[11px] font-semibold text-slate-500">{p.storageGB} GB / class</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {p.features.slice(0, 5).map((f) => (
                        <span key={f} className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9px] font-bold text-slate-600 capitalize">
                          {f.replace('-', ' ')}
                        </span>
                      ))}
                      {p.features.length > 5 && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-[9px] font-bold text-purple-700">
                          +{p.features.length - 5} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>

          {selectedPlanId && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Coupon code (optional)"
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setCouponError(null);
                    setCouponResult(null);
                    if (!couponCode.trim()) return;
                    const res = await api.validateCoupon(couponCode.trim(), selectedPlanId);
                    if (res.valid) {
                      setCouponResult(res);
                    } else {
                      setCouponError(res.error || 'Invalid coupon.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  Apply
                </button>
              </div>
              {couponError && <p className="text-[11px] text-rose-600 font-semibold">{couponError}</p>}
              {couponResult && (
                <p className="text-[11px] text-emerald-700 font-bold">
                  Coupon {couponResult.code} applied! Saved ₹{couponResult.discountAmount} · Final: ₹{couponResult.finalPrice}
                </p>
              )}
              {(refData?.walletCredits || 0) > 0 && (
                <label className="flex items-center justify-between text-xs text-slate-700 font-semibold cursor-pointer">
                  <span>Use Wallet Credits (₹{refData?.walletCredits})</span>
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={(e) => setUseWallet(e.target.checked)}
                    className="w-4 h-4 accent-purple-600"
                  />
                </label>
              )}
              <button
                type="button"
                disabled={subscribing}
                onClick={async () => {
                  const chosen = plans.find((p) => p.id === selectedPlanId);
                  if (chosen && chosen.priceINR > 0) {
                    setCheckoutOpen(true);
                    return;
                  }
                  setSubscribing(true);
                  setPlanNotice(null);
                  try {
                    const res = await api.subscribePlan(selectedPlanId, couponResult?.code, useWallet);
                    if (res.success) {
                      setPlanNotice(`Plan updated to ${res.plan?.name}! Paid ₹${res.amountPaid}.`);
                      setCouponResult(null);
                      setCouponCode('');
                      const updated = await api.getMyReferrals();
                      if (updated) setRefData(updated);
                    } else {
                      setPlanNotice(res.error || 'Could not update plan.');
                    }
                  } finally {
                    setSubscribing(false);
                  }
                }}
                className="w-full py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {subscribing ? 'Activating...' : 'Proceed to Pay / Activate'}
              </button>
            </div>
          )}
          {planNotice && <p className="text-xs font-bold text-emerald-700 text-center">{planNotice}</p>}
        </div>

        <button
          onClick={onOpenLegal}
          className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-between border border-slate-200/80 shadow-xs transition-colors"
        >
          <span>Legal, Privacy Policy & Terms</span>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          onClick={onLogout}
          className="w-full py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs flex items-center justify-center gap-2 border border-rose-100 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>

        {onDeleteAccount && (
          <div className="flex flex-col gap-1.5">
            {deleteError && (
              <p className="text-[11px] font-bold text-rose-700 text-center">{deleteError}</p>
            )}
            <button
              type="button"
              disabled={deletingAccount}
              onClick={async () => {
                const confirmed = window.confirm(
                  'Are you sure you want to permanently delete your account? This will remove all your account data from the database and cannot be undone.'
                );
                if (!confirmed) return;
                setDeleteError(null);
                setDeletingAccount(true);
                try {
                  await onDeleteAccount();
                } catch (err: any) {
                  setDeleteError(err?.message || 'Failed to delete account. Please try again.');
                  setDeletingAccount(false);
                }
              }}
              className="w-full py-3 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              {deletingAccount ? 'Deleting Account...' : 'Delete Account Permanently'}
            </button>
          </div>
        )}
      </div>

      {selectedPlanId && (() => {
        const chosen = plans.find((p) => p.id === selectedPlanId);
        if (!chosen) return null;
        const afterCoupon = couponResult ? couponResult.finalPrice : chosen.priceINR;
        const walletDeduct = useWallet ? Math.min(afterCoupon, refData?.walletCredits || 0) : 0;
        const netPay = Math.max(0, afterCoupon - walletDeduct);
        return (
          <PaymentCheckoutModal
            isOpen={checkoutOpen}
            itemType="plan"
            itemId={chosen.id}
            itemTitle={chosen.name}
            amountINR={netPay}
            couponCode={couponResult?.code}
            useWallet={useWallet}
            onClose={() => setCheckoutOpen(false)}
            onSuccess={async (msg) => {
              setPlanNotice(msg);
              const updated = await api.getMyReferrals();
              if (updated) setRefData(updated);
            }}
          />
        );
      })()}
    </div>
  );
};
