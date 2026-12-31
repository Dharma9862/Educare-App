import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ShieldCheck,
  Plus,
  Users,
  User,
  AlertCircle
} from 'lucide-react';
import { FeeItem } from '../../types';
import { PaymentCheckoutModal } from './PaymentCheckoutModal';
import confetti from 'canvas-confetti';

interface FeesViewProps {
  fees: {
    totalFee: number;
    paidFee: number;
    pendingFee: number;
    currency: string;
    installments: FeeItem[];
  };
  isTeacher?: boolean;
  onBack: () => void;
  onPayFee: (installmentId: string) => Promise<{ success: boolean; message: string }>;
  onCreateInstallment: (payload: {
    title: string;
    month?: string;
    amount: number;
    dueDate?: string;
    registrationId?: string;
    registrationIds?: string[];
  }) => Promise<{ success?: boolean; count?: number; error?: string } | void>;
  onRefreshFees?: () => Promise<void>;
}

function parseRegistrationIds(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export const FeesView: React.FC<FeesViewProps> = ({
  fees,
  isTeacher = false,
  onBack,
  onCreateInstallment,
  onRefreshFees
}) => {
  const [checkoutFee, setCheckoutFee] = useState<FeeItem | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(isTeacher && fees.installments.length === 0);
  const [addMode, setAddMode] = useState<'single' | 'bulk'>('single');
  const [registrationId, setRegistrationId] = useState('');
  const [bulkRegistrationIds, setBulkRegistrationIds] = useState('');
  const [title, setTitle] = useState('');
  const [month, setMonth] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  const parsedBulkIds = useMemo(() => parseRegistrationIds(bulkRegistrationIds), [bulkRegistrationIds]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormNotice(null);

    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) {
      setFormError('Enter a valid fee title and positive amount.');
      return;
    }

    if (addMode === 'single' && !registrationId.trim()) {
      setFormError('Enter the student Registration ID / Roll No (or email).');
      return;
    }
    if (addMode === 'bulk' && parsedBulkIds.length === 0) {
      setFormError('Enter at least one student Registration ID (comma or newline separated).');
      return;
    }

    setSaving(true);
    try {
      const res = await onCreateInstallment({
        title: title.trim(),
        month: month.trim() || undefined,
        amount: num,
        dueDate: dueDate.trim() || undefined,
        ...(addMode === 'single'
          ? { registrationId: registrationId.trim() }
          : { registrationIds: parsedBulkIds })
      });

      if (res && res.success === false) {
        setFormError(res.error || 'Could not add fee installment.');
        return;
      }

      const addedCount = (res && typeof res.count === 'number')
        ? res.count
        : addMode === 'bulk'
          ? parsedBulkIds.length
          : 1;

      setFormNotice(
        addedCount === 1
          ? `Fee added for ${addMode === 'single' ? registrationId.trim() : parsedBulkIds[0]}.`
          : `Added fee for ${addedCount} students!`
      );
      setTitle('');
      setMonth('');
      setAmount('');
      setDueDate('');
      setRegistrationId('');
      setBulkRegistrationIds('');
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
              Fee Management
            </h1>
            <span className="text-xs text-slate-400 font-medium">
              {isTeacher ? 'Single & Bulk Student Fees' : 'Installments & Receipts'}
            </span>
          </div>
        </div>

        {isTeacher && (
          <button
            onClick={() => {
              setShowAdd(!showAdd);
              setFormError(null);
            }}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Fees
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-4 max-w-lg mx-auto w-full pb-20">
        {isTeacher && (
          <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-start gap-2.5 text-xs text-indigo-900">
            <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <p className="leading-snug">
              Students will pay these fees automatically using your <strong>registered payment method</strong> (Platform Gateway or your UPI QR / UPI ID).
            </p>
          </div>
        )}

        {formNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
            <span>{formNotice}</span>
            <button onClick={() => setFormNotice(null)} className="text-emerald-600 font-bold ml-2">✕</button>
          </div>
        )}

        {isTeacher && showAdd && (
          <form onSubmit={handleCreate} className="p-4 rounded-3xl bg-emerald-50/50 border border-emerald-200 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Add Student Fees</h3>
              <div className="grid grid-cols-2 p-0.5 bg-white border border-emerald-200 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('single');
                    setFormError(null);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                    addMode === 'single' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <User className="w-3 h-3" />
                  Single
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('bulk');
                    setFormError(null);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                    addMode === 'bulk' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  Bulk
                </button>
              </div>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {addMode === 'single' ? (
              <div>
                <label className="text-[11px] font-bold text-slate-700 mb-1 block">
                  Student Registration ID / Roll No *
                </label>
                <input
                  type="text"
                  value={registrationId}
                  onChange={(e) => setRegistrationId(e.target.value)}
                  placeholder="e.g. EDU-2026-001 or student@email.com"
                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  required
                />
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700">
                    Registration IDs (one per line or comma-separated) *
                  </label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {parsedBulkIds.length} student{parsedBulkIds.length === 1 ? '' : 's'}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={bulkRegistrationIds}
                  onChange={(e) => setBulkRegistrationIds(e.target.value)}
                  placeholder={'EDU-2026-001\nEDU-2026-002\nEDU-2026-003'}
                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  required
                />
              </div>
            )}

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Fee Title (e.g. Tuition Term 1) *"
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              required
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount (₹) *"
                min="1"
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                required
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>

            <input
              type="text"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              placeholder="Month / Label (optional, e.g. January 2027)"
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400"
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
                disabled={saving || !title.trim() || !amount}
                className="px-4 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving
                  ? 'Adding...'
                  : addMode === 'bulk'
                    ? `Add for ${parsedBulkIds.length || 0} Students`
                    : 'Add Fee'}
              </button>
            </div>
          </form>
        )}

        <div className="p-6 rounded-3xl bg-gradient-to-br from-[#DDF6E8] to-[#C1F1D4] border border-emerald-200/80 shadow-xs flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
              Pending Balance
            </span>
            <div className="w-8 h-8 rounded-full bg-white/80 text-emerald-800 flex items-center justify-center font-bold text-sm shadow-xs">
              ₹
            </div>
          </div>

          <div>
            <div className="text-3xl font-black text-emerald-950">
              ₹{fees.pendingFee.toLocaleString()}
            </div>
            <p className="text-xs text-emerald-800 font-medium mt-1">
              {fees.pendingFee === 0 ? 'All dues cleared' : 'Pending installment balance'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-emerald-300/40 text-xs">
            <div>
              <span className="text-emerald-700 font-semibold block">Total Billed</span>
              <span className="font-bold text-emerald-950 text-sm">₹{fees.totalFee.toLocaleString()}</span>
            </div>
            <div>
              <span className="text-emerald-700 font-semibold block">Paid to date</span>
              <span className="font-bold text-emerald-950 text-sm">₹{fees.paidFee.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {paymentSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between animate-in fade-in">
            <span>{paymentSuccess}</span>
            <button onClick={() => setPaymentSuccess(null)} className="text-emerald-600 font-bold ml-2">✕</button>
          </div>
        )}

        <h3 className="font-extrabold text-slate-900 text-base mt-1">
          Installment Breakdown
        </h3>

        {fees.installments.length === 0 ? (
          <div className="p-8 rounded-3xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400">
            {isTeacher
              ? 'No fee installments recorded yet. Tap "Add Fees" above to assign a single or bulk fee.'
              : 'No fees assigned to your Registration ID yet.'}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {fees.installments.map((inst) => (
              <div
                key={inst.id}
                className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      {inst.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-xs text-slate-400 font-medium">
                        Due: {inst.dueDate || '—'}
                      </span>
                      {inst.registrationId && (
                        <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/60 text-[10px] font-bold">
                          Reg ID: {inst.registrationId}
                        </span>
                      )}
                      {inst.studentName && (
                        <span className="text-[11px] font-semibold text-slate-600">
                          · {inst.studentName}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-base font-extrabold text-slate-900 shrink-0">
                    ₹{inst.amount.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {inst.status === 'paid' ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-bold">
                      <CheckCircle2 className="w-4 h-4 fill-emerald-100 text-emerald-600" />
                      <span>Paid on {inst.paidDate}</span>
                    </div>
                  ) : inst.status === 'pending_approval' ? (
                    <div className="flex items-center gap-1.5 text-xs text-indigo-600 font-bold">
                      <Clock className="w-4 h-4 text-indigo-500" />
                      <span>Awaiting Teacher Approval</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-amber-600 font-bold">
                      <Clock className="w-4 h-4 text-amber-500" />
                      <span>Payment Pending</span>
                    </div>
                  )}

                  {inst.status === 'paid' ? (
                    <button
                      onClick={() => alert(`Receipt #${inst.receiptNumber || inst.receiptId || inst.id}`)}
                      className="flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Receipt
                    </button>
                  ) : inst.status === 'pending_approval' ? (
                    <span className="text-[11px] font-bold text-indigo-600">UTR Submitted</span>
                  ) : !isTeacher ? (
                    <button
                      onClick={() => setCheckoutFee(inst)}
                      className="flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      Pay Now
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-amber-600">Awaiting Student Payment</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="p-3 bg-slate-50 rounded-2xl flex items-center justify-center gap-2 text-xs text-slate-500 font-medium">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Pays via Teacher&apos;s Registered Method</span>
        </div>
      </div>

      {checkoutFee && (
        <PaymentCheckoutModal
          isOpen={Boolean(checkoutFee)}
          itemType="fee"
          itemId={checkoutFee.id}
          itemTitle={`${checkoutFee.title}${checkoutFee.registrationId ? ` (${checkoutFee.registrationId})` : ''}`}
          amountINR={checkoutFee.amount}
          onClose={() => setCheckoutFee(null)}
          onSuccess={async (msg) => {
            setPaymentSuccess(msg);
            confetti({ particleCount: 55, spread: 65, origin: { y: 0.45 } });
            if (onRefreshFees) {
              await onRefreshFees();
            }
          }}
        />
      )}
    </div>
  );
};
