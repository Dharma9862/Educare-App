import React, { useState, useEffect } from 'react';
import { X, CreditCard, QrCode, Copy, Check, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  itemType: 'plan' | 'course' | 'fee';
  itemId: string;
  itemTitle: string;
  amountINR: number;
  couponCode?: string;
  useWallet?: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  isOpen,
  itemType,
  itemId,
  itemTitle,
  amountINR,
  couponCode,
  useWallet,
  onClose,
  onSuccess
}) => {
  const isPlatformPlan = itemType === 'plan';
  const [config, setConfig] = useState<{
    gateway?: 'razorpay' | 'teacher_razorpay' | 'platform_razorpay_for_teacher' | 'teacher_upi_qr';
    razorpayConfigured: boolean;
    razorpayKeyId: string;
    teacherRazorpayConfigured?: boolean;
    platformRazorpayAvailable?: boolean;
    platformCommissionPct?: number;
    manualUpiEnabled: boolean;
    upiId: string;
    payeeName: string;
    qrUrl?: string;
    teacherName?: string;
  } | null>(null);
  const [utrRef, setUtrRef] = useState('');
  const [copied, setCopied] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setDoneMsg(null);
    setUtrRef('');
    api.getPaymentConfig(itemType, itemId).then(setConfig).catch(() => { });
  }, [isOpen, itemType, itemId]);

  if (!isOpen) return null;

  const handleRazorpayPay = async () => {
    setError(null);
    setProcessing(true);
    try {
      const order = await api.createRazorpayOrder({ itemType, itemId, couponCode, useWallet });
      if (order.zeroPay) {
        setDoneMsg('Plan activated using wallet/coupon credit!');
        onSuccess('Activated successfully!');
        return;
      }
      if (!order.success) {
        setError(order.error || 'Could not start Razorpay checkout.');
        return;
      }
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError('Could not load Razorpay checkout SDK. Check your internet connection.');
        return;
      }
      const rzp = new (window as any).Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Educare',
        description: order.title || itemTitle,
        order_id: order.orderId,
        theme: { color: '#7C65F8' },
        handler: async (response: any) => {
          const verify = await api.verifyRazorpayPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          });
          if (verify.success) {
            setDoneMsg('Payment verified & plan activated!');
            onSuccess('Payment verified and plan activated!');
          } else {
            setError(verify.error || 'Payment verification failed.');
          }
        }
      });
      rzp.on('payment.failed', () => {
        setError('Payment was cancelled or failed. Please try again.');
      });
      rzp.open();
    } finally {
      setProcessing(false);
    }
  };

  const handleTeacherAutoPay = async () => {
    setError(null);
    setProcessing(true);
    try {
      const order = await api.createTeacherGatewayOrder({
        itemType: itemType === 'fee' ? 'fee' : 'course',
        itemId
      });
      if (!order.success || !order.orderId || !order.keyId) {
        setError(order.error || 'Could not start automatic payment checkout.');
        return;
      }
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setError('Could not load secure payment checkout. Check your internet connection.');
        return;
      }
      const rzp = new (window as any).Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: order.teacherName || config?.teacherName || 'Educare',
        description: itemTitle,
        order_id: order.orderId,
        theme: { color: '#4f46e5' },
        handler: async (response: any) => {
          const verify = await api.verifyTeacherGatewayPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          });
          if (verify.success) {
            const idNote = verify.enrollmentId ? ` Student Course ID: ${verify.enrollmentId}.` : '';
            setDoneMsg(`Payment successful! Course unlocked automatically.${idNote}`);
            onSuccess(`Payment verified!${idNote}`);
          } else {
            setError(verify.error || 'Payment verification failed.');
          }
        }
      });
      rzp.on('payment.failed', () => {
        setError('Payment was cancelled or failed. Please try again.');
      });
      rzp.open();
    } finally {
      setProcessing(false);
    }
  };

  const handleUpiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!utrRef.trim()) {
      setError('Enter your UPI UTR / Transaction Reference number.');
      return;
    }
    setProcessing(true);
    try {
      const res = await api.submitManualUpiPayment({
        itemType,
        itemId,
        utrRef: utrRef.trim(),
        couponCode,
        useWallet
      });
      if (res.success) {
        setDoneMsg(res.message || 'Submitted! Waiting for Teacher verification.');
        onSuccess('Payment submitted for Teacher approval!');
      } else {
        setError(res.error || 'Could not submit UPI payment.');
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isPlatformPlan ? (
              <CreditCard className="w-5 h-5 text-indigo-600" />
            ) : (
              <QrCode className="w-5 h-5 text-emerald-600" />
            )}
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {isPlatformPlan ? 'Platform Plan Checkout' : 'Pay Instructor via UPI / QR'}
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-[240px]">{itemTitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-between">
          <span className="text-xs font-bold text-purple-800">Amount Payable</span>
          <span className="text-xl font-black text-purple-900">₹{amountINR.toLocaleString('en-IN')}</span>
        </div>

        {doneMsg ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col items-center text-center gap-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            <p className="text-sm font-bold text-emerald-900">{doneMsg}</p>
            <p className="text-[11px] text-emerald-700">Redirecting to your Dashboard...</p>
            <button onClick={onClose} className="mt-1 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
              Go to Dashboard
            </button>
          </div>
        ) : isPlatformPlan ? (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-slate-600 leading-relaxed">
              Platform subscriptions are processed securely through <strong>Razorpay</strong> (UPI, GPay, PhonePe, Cards, NetBanking) per website policy.
            </p>
            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {error}
              </div>
            )}
            {!config?.razorpayConfigured && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
                Razorpay keys are pending website approval. Once configured on the server, online plan checkout will activate automatically.
              </p>
            )}
            <button
              type="button"
              disabled={processing || !config?.razorpayConfigured}
              onClick={handleRazorpayPay}
              className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm"
            >
              <ShieldCheck className="w-4 h-4" />
              {processing ? 'Starting Razorpay...' : `Pay ₹${amountINR.toLocaleString('en-IN')} with Razorpay`}
            </button>
          </div>
        ) : (
          <form onSubmit={handleUpiSubmit} className="flex flex-col gap-3">
            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {error}
              </div>
            )}

            {(config?.teacherRazorpayConfigured || config?.platformRazorpayAvailable) && (
              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-extrabold text-indigo-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    {config.teacherRazorpayConfigured ? 'Instant Online Payment' : 'Pay via Platform Gateway'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold uppercase tracking-wider">
                    Most Successful Rate
                  </span>
                </div>
                <p className="text-[11px] text-indigo-800/80 leading-relaxed">
                  Pay securely using <strong>GPay, PhonePe, Paytm, Cards or NetBanking</strong>. Your course unlocks immediately with a unique Student Course ID and redirects to your Dashboard.
                  {!config.teacherRazorpayConfigured && Number(config.platformCommissionPct ?? 2) > 0 && (
                    <span className="block mt-1 text-[10px] font-semibold text-indigo-700">
                      Minimal platform fee ({config.platformCommissionPct ?? 2}%) applies to teacher payout.
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleTeacherAutoPay}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <CreditCard className="w-4 h-4" />
                  {processing ? 'Starting Checkout...' : `Pay ₹${amountINR.toLocaleString('en-IN')} Instantly`}
                </button>
              </div>
            )}

            {config?.upiId || config?.qrUrl ? (
              <>
                {config.qrUrl && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center gap-1.5">
                    <img
                      src={api.getAuthedAssetUrl(config.qrUrl)}
                      alt="Teacher Payment QR"
                      className="w-44 h-44 object-contain rounded-xl bg-white p-1 border border-slate-200"
                    />
                    <span className="text-[10px] font-bold text-slate-500">
                      Scan &amp; Pay directly to {config.payeeName}
                    </span>
                  </div>
                )}

                {config.upiId && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      Instructor UPI ID ({config.payeeName})
                    </span>
                    <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200">
                      <span className="font-mono text-xs font-bold text-slate-900 truncate">{config.upiId}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(config.upiId).catch(() => { });
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1600);
                        }}
                        className="text-xs font-bold text-purple-600 flex items-center gap-1 shrink-0"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-relaxed">
                      <strong>0% platform fee:</strong> Scan the QR Code above or tap <strong>Copy</strong> and pay directly inside Google Pay, PhonePe, or Paytm.
                    </p>
                  </div>
                )}

                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                  Enter Transaction ID (UTR) for Teacher Approval
                </span>
                <input
                  type="text"
                  value={utrRef}
                  onChange={(e) => setUtrRef(e.target.value.toUpperCase())}
                  placeholder="Enter 12-digit UTR / Transaction ID *"
                  className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  required
                />
                <button
                  type="submit"
                  disabled={processing || !utrRef.trim()}
                  className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold"
                >
                  {processing ? 'Submitting...' : 'Submit Payment for Teacher Approval'}
                </button>
              </>
            ) : config?.teacherRazorpayConfigured || config?.platformRazorpayAvailable ? null : (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
                This instructor has not added their UPI QR Code yet and the Platform Gateway is pending setup. Ask your teacher to configure <strong>Menu → My Payment QR &amp; UPI</strong>.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
