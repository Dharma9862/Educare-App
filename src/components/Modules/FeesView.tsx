import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, CreditCard, Download, ShieldCheck, Plus } from 'lucide-react';
import { FeeItem } from '../../types';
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
  onCreateInstallment: (payload: { title: string; amount: number; dueDate?: string }) => Promise<void>;
}

export const FeesView: React.FC<FeesViewProps> = ({
  fees,
  isTeacher = false,
  onBack,
  onPayFee,
  onCreateInstallment
}) => {
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePay = async (installment: FeeItem) => {
    setPayingId(installment.id);
    try {
      const res = await onPayFee(installment.id);
      if (res.success) {
        setPaymentSuccess(`Payment of ₹${installment.amount} for "${installment.title}" received! Receipt generated.`);
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.4 } });
      }
    } finally {
      setPayingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim() || !num || num <= 0) return;
    setSaving(true);
    try {
      await onCreateInstallment({
        title: title.trim(),
        amount: num,
        dueDate: dueDate.trim() || undefined
      });
      setTitle('');
      setAmount('');
      setDueDate('');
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
              Installments & Receipts
            </span>
          </div>
        </div>

        {isTeacher && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            Add Fee
          </button>
        )}
      </header>

      <div className="p-4 flex flex-col gap-4 max-w-lg mx-auto w-full pb-20">
        {showAdd && (
          <form onSubmit={handleCreate} className="p-4 rounded-3xl bg-emerald-50/50 border border-emerald-200 flex flex-col gap-2.5">
            <h3 className="text-sm font-bold text-slate-800">Add Fee Installment</h3>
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
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                placeholder="Due Date"
                className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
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
                {saving ? 'Adding...' : 'Add'}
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
            No fee installments recorded yet. Tap "Add Fee" above to add one.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {fees.installments.map((inst) => (
              <div
                key={inst.id}
                className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col gap-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      {inst.title}
                    </h4>
                    <span className="text-xs text-slate-400 font-medium">
                      Due Date: {inst.dueDate}
                    </span>
                  </div>
                  <span className="text-base font-extrabold text-slate-900">
                    ₹{inst.amount.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {inst.status === 'paid' ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-bold">
                      <CheckCircle2 className="w-4 h-4 fill-emerald-100 text-emerald-600" />
                      <span>Paid on {inst.paidDate}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-amber-600 font-bold">
                      <Clock className="w-4 h-4 text-amber-500" />
                      <span>Payment Pending</span>
                    </div>
                  )}

                  {inst.status === 'paid' ? (
                    <button
                      onClick={() => alert(`Receipt #${inst.receiptNumber}`)}
                      className="flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Receipt
                    </button>
                  ) : !isTeacher ? (
                    <button
                      onClick={() => handlePay(inst)}
                      disabled={payingId === inst.id}
                      className="flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      {payingId === inst.id ? 'Processing...' : 'Pay Online'}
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
          <span>256-bit encrypted checkout</span>
        </div>
      </div>
    </div>
  );
};
