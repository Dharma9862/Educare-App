import React, { useEffect, useState } from 'react';
import { X, Receipt, Printer, CheckCircle2, Clock, XCircle, IndianRupee } from 'lucide-react';
import { api } from '../../services/api';

interface StudentPaymentsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StudentPaymentsModal: React.FC<StudentPaymentsModalProps> = ({ isOpen, onClose }) => {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.getMyPayments();
        if (active) setPayments(Array.isArray(res?.payments) ? res.payments : []);
      } catch {
        if (active) setPayments([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handlePrintReceipt = (p: any) => {
    const win = window.open('', '_blank', 'width=640,height=720');
    if (!win) return;
    win.opener = null;
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Payment Receipt - ${esc(p.id)}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; }
            .card { max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px; }
            .brand { font-size: 20px; font-weight: 900; color: #4f46e5; margin-bottom: 4px; }
            .sub { font-size: 12px; color: #64748b; margin-bottom: 20px; }
            .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dashed #e2e8f0; font-size: 13px; }
            .total { font-size: 18px; font-weight: 900; color: #047857; border-bottom: none; padding-top: 14px; }
            .badge { display: inline-block; background: #d1fae5; color: #065f46; font-weight: 700; font-size: 11px; padding: 3px 10px; border-radius: 99px; text-transform: uppercase; }
            @media print { button { display: none; } }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="brand">Educare Payment Receipt</div>
            <div class="sub">Receipt ID: ${esc(p.id)} &nbsp;·&nbsp; <span class="badge">${esc(p.status)}</span></div>
            <div class="row"><span>Student</span><strong>${esc(p.userName)}</strong></div>
            <div class="row"><span>Item</span><strong>${esc(p.itemTitle)}</strong></div>
            <div class="row"><span>Type</span><strong>${esc(p.itemType)}</strong></div>
            ${p.teacherName ? `<div class="row"><span>Paid To (Instructor)</span><strong>${esc(p.teacherName)}</strong></div>` : ''}
            <div class="row"><span>Method</span><strong>${p.method === 'teacher_upi_qr' ? 'Direct UPI / QR' : esc(p.method)}</strong></div>
            ${p.utrRef ? `<div class="row"><span>UTR / Reference</span><strong>${esc(p.utrRef)}</strong></div>` : ''}
            <div class="row"><span>Date</span><strong>${esc(p.createdAt)}</strong></div>
            <div class="row total"><span>Amount Paid</span><span>₹${esc(p.finalAmount)}</span></div>
            <div style="margin-top:24px; text-align:center;">
              <button onclick="window.print()" style="padding:10px 20px; background:#4f46e5; color:#fff; border:none; border-radius:10px; font-weight:700; cursor:pointer;">Print / Save PDF</button>
            </div>
          </div>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">My Payments &amp; Receipts</h2>
              <p className="text-xs text-slate-500">Track approvals &amp; download receipts</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400 text-center py-8">Loading payment history...</p>
        ) : payments.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <Receipt className="w-8 h-8 text-slate-300" />
            <p className="text-xs font-bold text-slate-600">No payments yet</p>
            <p className="text-[11px] text-slate-400">
              Your course purchases, fee payments, and receipts will appear here.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {payments.map((p) => {
              const isPaid = p.status === 'paid';
              const isRejected = p.status === 'rejected';
              return (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col gap-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{p.itemTitle}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.teacherName ? `To ${p.teacherName} · ` : ''}
                        {p.createdAt}
                      </p>
                    </div>
                    <span className="font-black text-slate-900 inline-flex items-center shrink-0">
                      <IndianRupee className="w-3 h-3" />
                      {Number(p.finalAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>

                  {p.utrRef && (
                    <p className="text-[11px] text-slate-600 font-mono">
                      UTR: <strong>{p.utrRef}</strong>
                    </p>
                  )}

                  {isRejected && p.rejectReason && (
                    <p className="text-[11px] text-rose-600 font-medium">
                      Reason: {p.rejectReason}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                        isPaid
                          ? 'bg-emerald-100 text-emerald-700'
                          : isRejected
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isPaid ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : isRejected ? (
                        <XCircle className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {isPaid ? 'Approved / Paid' : isRejected ? 'Rejected' : 'Pending Approval'}
                    </span>

                    {isPaid && (
                      <button
                        type="button"
                        onClick={() => handlePrintReceipt(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-purple-50 hover:border-purple-200 text-[11px] font-bold text-purple-700 transition-colors"
                      >
                        <Printer className="w-3 h-3" />
                        Receipt
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
