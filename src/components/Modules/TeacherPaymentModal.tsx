import React, { useState, useEffect } from 'react';
import { X, QrCode, UploadCloud, CheckCircle2, Ban, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';

interface TeacherPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TeacherPaymentModal: React.FC<TeacherPaymentModalProps> = ({ isOpen, onClose }) => {
  const [upiId, setUpiId] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [platformGatewayAvailable, setPlatformGatewayAvailable] = useState(false);
  const [usePlatformGateway, setUsePlatformGateway] = useState(true);
  const [platformCommissionPct, setPlatformCommissionPct] = useState(2);
  const [pendingPayoutINR, setPendingPayoutINR] = useState(0);
  const [settledPayoutINR, setSettledPayoutINR] = useState(0);
  const [qrUrl, setQrUrl] = useState('');
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    const [settings, payRes] = await Promise.all([
      api.getTeacherPaymentSettings().catch(() => null),
      api.getTeacherPayments().catch(() => ({ payments: [] }))
    ]);
    if (settings) {
      setUpiId(settings.upiId || '');
      setPayeeName(settings.payeeName || '');
      setPlatformGatewayAvailable(Boolean(settings.platformGatewayAvailable));
      setUsePlatformGateway(settings.usePlatformGateway !== false);
      setPlatformCommissionPct(Number(settings.platformCommissionPct ?? 2));
      setQrUrl(settings.qrUrl || '');
    }
    setPendingPayoutINR(Number(payRes.pendingPayoutINR || 0));
    setSettledPayoutINR(Number(payRes.settledPayoutINR || 0));
    setPayments(payRes.payments || []);
  };

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    setQrFile(null);
    loadData().catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await api.saveTeacherPaymentSettings({
        upiId: upiId.trim(),
        payeeName: payeeName.trim(),
        usePlatformGateway,
        qrImage: qrFile
      });
      if (res.success) {
        setQrUrl(res.qrUrl || '');
        setUsePlatformGateway(res.usePlatformGateway !== false);
        setQrFile(null);
        setStatusMsg('Your payment settings have been saved!');
      } else {
        setStatusMsg(res.error || 'Could not save payment settings.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">My Payment QR &amp; UPI</h2>
              <p className="text-xs text-slate-500">Accept course &amp; fee payments</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col gap-3">
          {/* Payout Ledger Summary (Platform Gateway Sales) */}
          {(pendingPayoutINR > 0 || settledPayoutINR > 0 || platformGatewayAvailable || usePlatformGateway) && (
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80">
                <span className="text-[10px] font-bold text-amber-800 uppercase block">Pending Payout</span>
                <span className="text-base font-black text-amber-900">₹{pendingPayoutINR.toLocaleString('en-IN')}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80">
                <span className="text-[10px] font-bold text-emerald-800 uppercase block">Settled Payout</span>
                <span className="text-base font-black text-emerald-900">₹{settledPayoutINR.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}

          {/* Simple Opt-In Toggle for Platform Owner's Payment Gateway (No Keys Needed) */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-50 to-emerald-50/60 border border-indigo-200 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                  Platform Owner Payment Gateway
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold uppercase tracking-wider">
                    Most Successful Rate
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[9px] font-bold">
                    {platformCommissionPct}% Minimal Fee
                  </span>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                <input
                  type="checkbox"
                  checked={usePlatformGateway}
                  onChange={(e) => setUsePlatformGateway(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:bg-emerald-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
              </label>
            </div>
            <p className="text-[10px] text-slate-700 leading-relaxed">
              Interested in automatic checkout? Enable this option to accept course payments through the Platform Owner&apos;s verified gateway — <strong>no keys or setup required</strong>. Much higher success rate than manual QR &amp; Copy UPI ID, with <strong>instant auto-unlock</strong>, a unique Student Course ID, and only a <strong>{platformCommissionPct}% minimal platform fee</strong> (net earnings appear in your Pending Payout).
              {!platformGatewayAvailable && (
                <span className="block mt-1 text-amber-800 font-semibold">
                  Pending activation by the Platform Owner. Once enabled, it activates automatically for your students.
                </span>
              )}
            </p>
            <div className="flex items-center justify-between pt-1.5 border-t border-indigo-200/60 text-[10px] font-bold">
              <span className="text-slate-600">Status for your courses:</span>
              <span className={usePlatformGateway ? 'text-emerald-700' : 'text-slate-500'}>
                {usePlatformGateway ? 'Enabled (Auto-Unlock + Payout)' : 'Disabled (QR / Copy UPI Only)'}
              </span>
            </div>
          </div>

          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">
            Own UPI ID &amp; QR Code (0% Platform Fee · Direct to Bank)
          </span>
          <input
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="Your UPI ID (e.g. yourname@okicici)"
            className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold"
          />
          <input
            type="text"
            value={payeeName}
            onChange={(e) => setPayeeName(e.target.value)}
            placeholder="Display Payee Name"
            className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
          />

          {qrUrl && (
            <div className="p-2 rounded-2xl bg-white border border-slate-200 flex flex-col items-center gap-1">
              <img
                src={api.getAuthedAssetUrl(qrUrl)}
                alt="Teacher UPI QR Code"
                className="w-40 h-40 object-contain rounded-xl"
              />
              <span className="text-[10px] font-semibold text-slate-400">Current QR Code shown to students</span>
            </div>
          )}

          <label className="p-3 rounded-2xl bg-white border-2 border-dashed border-emerald-300 hover:border-emerald-500 cursor-pointer flex items-center justify-center gap-2 text-xs font-bold text-slate-700">
            <UploadCloud className="w-5 h-5 text-emerald-600" />
            <span>{qrFile ? qrFile.name : qrUrl ? 'Replace QR Code Image' : 'Upload UPI QR Code Image'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setQrFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          {statusMsg && <p className="text-xs font-bold text-emerald-700 text-center">{statusMsg}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Payment Settings'}
          </button>
        </form>

        {/* Incoming Student Payments Queue */}
        <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Student Payments ({payments.length})
          </span>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-3">
              No student payments received yet.
            </p>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex flex-col gap-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {p.itemTitle} — <span className="text-emerald-700">₹{p.finalAmount}</span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {p.userName} ·{' '}
                      {p.method === 'platform_razorpay_for_teacher'
                        ? 'Platform Gateway (Auto-Unlocked)'
                        : p.utrRef
                        ? `UTR: ${p.utrRef}`
                        : p.method}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                      p.status === 'paid'
                        ? 'bg-emerald-100 text-emerald-700'
                        : p.status === 'rejected'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {p.status.replace('_', ' ')}
                  </span>
                </div>
                {p.status === 'pending_approval' && p.verificationNote && (
                  <div
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-semibold border ${
                      p.verificationStatus === 'looks_valid'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <strong>Smart Check ({p.verificationScore}%):</strong> {p.verificationNote}
                  </div>
                )}
                {p.status === 'pending_approval' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.approveTeacherPayment(p.id);
                        await loadData();
                      }}
                      className="flex-1 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.rejectTeacherPayment(p.id);
                        await loadData();
                      }}
                      className="flex-1 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
