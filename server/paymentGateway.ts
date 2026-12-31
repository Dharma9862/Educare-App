import crypto from 'crypto';

/**
 * Server-side Payment Gateway module for Educare.
 * - Keeps all API calls, signatures, and credentials strictly on the server.
 * - Builds NPCI-safe UPI intent links that avoid Google Pay's
 *   "Your money has not been debited" block on personal (non-merchant) UPI IDs.
 */

export interface UpiLinkSet {
  upi: string;
  gpay: string;
  paytm: string;
  phonepe: string;
  isMerchantMode: boolean;
}

export interface UpiLinkOptions {
  upiId: string;
  payeeName: string;
  amountINR: number;
  note: string;
  merchantCode?: string;
  transactionRef?: string;
}

export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export function isValidUpiId(upiId: string): boolean {
  const clean = String(upiId || '').trim();
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(clean);
}

function cleanAscii(value: string, fallback: string, maxLen = 40): string {
  return String(value || '')
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen) || fallback;
}

/**
 * Builds UPI deep links for GPay, Paytm, PhonePe, and generic UPI apps.
 *
 * Why personal UPI IDs omit `am=` in intent links:
 * Under NPCI / Google Pay risk rules, intent links (`upi://` / `tez://`) with a
 * pre-filled amount (`am=`) targeting a personal (non-merchant) VPA without a
 * valid merchant category code (`mc=`) frequently fail with:
 *   "Your money has not been debited".
 *
 * - Merchant mode (has 4-digit `merchantCode`): includes `mc`, `am`, `tr`, `cu=INR`.
 * - Personal mode (no `merchantCode`): omits `am`/`tr` so GPay/Paytm/PhonePe
 *   open the payee directly where the student types the exact amount safely.
 */
export function buildSafeUpiLinks(opts: UpiLinkOptions): UpiLinkSet {
  const pa = String(opts.upiId || '').trim();
  const pn = cleanAscii(opts.payeeName, 'Teacher', 40);
  const tn = cleanAscii(opts.note, 'Course Payment', 40);
  const mc = String(opts.merchantCode || '').replace(/\D/g, '');
  const isMerchantMode = mc.length === 4;

  const params = new URLSearchParams();
  params.set('pa', pa);
  params.set('pn', pn);
  params.set('cu', 'INR');
  params.set('tn', tn);

  if (isMerchantMode) {
    params.set('mc', mc);
    if (Number.isFinite(opts.amountINR) && opts.amountINR > 0) {
      params.set('am', Number(opts.amountINR).toFixed(2));
    }
    if (opts.transactionRef) {
      params.set('tr', String(opts.transactionRef).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 35));
    }
  }

  const query = params.toString();
  return {
    upi: `upi://pay?${query}`,
    gpay: `tez://upi/pay?${query}`,
    paytm: `paytmmp://pay?${query}`,
    phonepe: `phonepe://pay?${query}`,
    isMerchantMode
  };
}

/**
 * Creates a real Razorpay order server-side.
 * Secrets are never exposed to the client.
 */
export async function createRazorpayOrderApi(
  amountINR: number,
  receipt: string,
  notes: Record<string, string>,
  creds: RazorpayCredentials
): Promise<{ id: string; amount: number; currency: string }> {
  const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  const amountPaise = Math.max(100, Math.round(Number(amountINR) * 100));

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: String(receipt).slice(0, 40),
      notes
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => 'Gateway error');
    throw new Error(`Payment gateway order failed (${response.status}): ${errText.slice(0, 200)}`);
  }

  return (await response.json()) as { id: string; amount: number; currency: string };
}

/**
 * Constant-time HMAC-SHA256 verification for Razorpay checkout signatures.
 */
export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Constant-time HMAC-SHA256 verification for Razorpay webhook payloads.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  webhookSecret: string
): boolean {
  if (!rawBody || !signature || !webhookSecret) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Encrypts a sensitive string (e.g., merchant key secret) using AES-256-GCM
 * with a server-side key so it is never stored in plaintext.
 */
export function encryptSecret(plainText: string, masterKey: string): string {
  const key = crypto.createHash('sha256').update(masterKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(cipherText: string, masterKey: string): string {
  const [ivHex, tagHex, dataHex] = String(cipherText || '').split(':');
  if (!ivHex || !tagHex || !dataHex) throw new Error('Invalid encrypted secret format');
  const key = crypto.createHash('sha256').update(masterKey).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
}
