# Educare — Technical Requirements Document (TRD)

**Version:** 1.0.0  
**Package / App ID:** `educare` / `com.educare.app`  
**Node Engine:** `>=20.0.0` (recommended: Node `22`)

---

## 1. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React |
| **Backend** | Node.js, Express 5 (`tsx server/index.ts`), Multer |
| **Real-Time** | Server-Sent Events (SSE) for Live Class signaling, chat, whiteboard & push notifications; WebRTC for audio/video/screen share |
| **Media & Compression** | `ffmpeg-static` (H.264/AAC `+faststart`, WebP), Node `zlib` Brotli-11 |
| **Caching** | Redis (`redis` v6) with automatic in-memory TTL fallback & 60s cleaner (`server/cache.ts`) |
| **Payments** | Razorpay REST API + Checkout SDK, constant-time HMAC-SHA256 verification, AES-256-GCM secret helpers (`server/paymentGateway.ts`) |
| **Persistence** | Local JSON store (`server/data/db.json`) + disk uploads (`server/uploads/`) *(recommended: migrate to PostgreSQL/Firestore for multi-instance production)* |
| **Mobile** | Capacitor 8 Android (`com.educare.app`, Gradle 8.14.3, built with **JDK 21**) |
| **Deployment** | Hostinger (`Node.js Web App` / `VPS` + Nginx/PM2) & GitHub Actions FTP workflow (`.github/workflows/deploy-hostinger.yml`) |

---

## 2. Repository Architecture

```text
educare/
├── src/
│   ├── App.tsx                       # Root router, auth gate, native launcher splash
│   ├── types.ts                      # Shared TypeScript interfaces & FeatureKey
│   ├── services/api.ts               # Typed API client (VITE_API_BASE_URL aware)
│   └── components/
│       ├── Landing/LandingPage.tsx   # Public website landing page + dynamic Play Store/APK links
│       ├── Auth/                     # AuthView & GoogleOnboardingView
│       ├── Owner/                    # OwnerAuthView & OwnerDashboard (Admin Panel)
│       ├── Legal/LegalPagesView.tsx  # Compliance tabs
│       ├── StudentCoursesSection.tsx # Student marketplace & enrolled Course IDs
│       ├── LiveClassesSection.tsx    # Scheduler & status badges (incl. auto-ended)
│       └── Modules/                  # LiveClassRoom, PaymentCheckoutModal, TeacherPaymentModal,
│                                     # StudentPaymentsModal, SellCourseModal, TestView, etc.
├── server/
│   ├── index.ts                      # Express 5 API, SSE hubs, static dist/ serving
│   ├── cache.ts                      # Redis + in-memory TTL cache manager
│   └── paymentGateway.ts             # Razorpay order/verify/webhook, AES-256-GCM, UPI validation
├── public/
│   ├── logo.png, favicon.png         # Circular Educare branding assets
│   ├── manifest.json                 # PWA manifest
│   ├── robots.txt, sitemap.xml       # SEO files
│   └── .htaccess                     # SPA rewrite & headers for Hostinger subdirectory
├── android/                          # Capacitor Android project (com.educare.app)
├── .github/workflows/
│   └── deploy-hostinger.yml          # Automated FTP subdirectory deploy from GitHub
├── vite.config.ts                    # VITE_BASE_PATH support, sourcemap: false
└── DEPLOY.md                         # Hostinger-only deployment instructions
```

---

## 3. Core API Surface

### Public Routes
- `GET /api/health` → `{ status: "ok" }`
- `GET /api/app-links` → `{ playStoreUrl, apkDownloadUrl }`
- `GET /api/auth/google/config` → `{ enabled: boolean }`
- `GET /api/auth/google`, `GET /api/auth/google/callback`
- `POST /api/auth/login`, `POST /api/auth/signup`, `POST /api/auth/logout`

### Student & Shared Authenticated Routes
- `GET /api/courses` → Lists published courses (enriched with `enrolled`, `enrollmentId` for students)
- `POST /api/courses/:id/buy` → Free courses only (`402 Payment Required` if `priceINR > 0`)
- `GET /api/payments/config?itemType=&itemId=` → Strictly separates `plan` (Razorpay only) vs `course`/`fee` (Platform Gateway opt-in + Teacher QR/Copy UPI)
- `POST /api/teacher-gateway/order` & `POST /api/teacher-gateway/verify` → Automatic Razorpay checkout + HMAC-SHA256 verification + `EDU-CRS-XXXXXXXX` creation + Payout Ledger entry
- `POST /api/payments/upi/submit` → Manual UTR submission (duplicate check `409`, Smart Check score `0–100%`)
- `GET /api/payments/my` → Student payment history & receipts
- `GET /api/notifications/stream` → Real-time SSE notifications
- `GET /api/live-classes`, `GET /api/live-classes/:liveId/events`, `POST /api/live-classes/:liveId/signal`
- `POST /api/assistant/summarize` → Backend note summarizer

### Teacher Routes (`requireTeacher`)
- `POST /api/courses`, `DELETE /api/courses/:id` (enforces plan `maxCourses`)
- `GET /api/teacher/payment-settings`, `POST /api/teacher/payment-settings` (strict MIME-to-ext allowlist, rejects SVG)
- `GET /api/teacher/payments` (includes `pendingCount`, `pendingPayoutINR`, `settledPayoutINR`)
- `POST /api/teacher/payments/:id/approve`, `POST /api/teacher/payments/:id/reject`
- `POST /api/live-classes` (stores `scheduledStartAt`, `durationMinutes`, `endsAt`; auto-ended by 10s sweep)
- `POST /api/assistant/quiz-generate` (structured MCQ generator)

### Platform Owner Routes (`requireOwner`)
- `GET /api/owner/overview`, `GET /api/owner/plans`, `PATCH /api/owner/plans/:planId`
- `POST /api/owner/teachers/:id/plan`
- `GET /api/owner/payments`, `GET /api/owner/payouts`, `POST /api/owner/payouts/commission`, `POST /api/owner/payouts/:id/mark-paid` (`409` if already settled)
- `POST /api/owner/app-links` (strict `http:`/`https:` URL check)
- `POST /api/cache/clean`, `POST /api/cache/flush`

---

## 4. Environment Variables (`.env` — Server Only)

| Variable | Purpose | Required |
| :--- | :--- | :--- |
| `FRONTEND_URL` | Allowed CORS origin & OAuth redirect target | Yes (prod) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google OAuth 2.0 | For Google Login |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Platform Owner Razorpay Gateway | For online billing |
| `PAYMENT_MASTER_KEY` | AES-256-GCM server master key (no hardcoded fallback) | Yes |
| `GEMINI_API_KEY`, `OPENAI_API_KEY` | Backend smart assistant keys | Optional |
| `REDIS_URL` | Redis connection URL (falls back to in-memory TTL) | Optional |
| `VITE_BASE_PATH` | Subdirectory build base (e.g. `/educare/`) | Subdirectory deploy |
| `VITE_API_BASE_URL` | Public API URL for split frontend/Android builds | Split/APK prod |

---

## 5. Security Controls
- **Passwords:** `crypto.scryptSync` with random salt + `crypto.timingSafeEqual`.
- **Sessions:** Opaque random bearer tokens stored server-side; `localStorage` holds only the session token.
- **Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, CSP allowlisting Razorpay Checkout/API.
- **Payments:** Server-side `402` guard on paid courses; constant-time HMAC-SHA256 verification; duplicate UTR `409`; payout double-settlement `409`.
- **Uploads:** Strict MIME-to-extension allowlist on QR uploads (PNG/JPG/WEBP only, SVG blocked); `path.basename` path-traversal protection.
- **Bundle Safety:** `sourcemap: false`; zero secrets, `.env` references, or AI provider names inside `dist/`.
- **Production Dependencies:** `npm audit --omit=dev` → `0 vulnerabilities`.

---

## 6. Build & Verification Commands
- **Dev (Web + API):** `npm run dev`
- **Type Check (FE):** `npx tsc --noEmit`
- **Type Check (BE):** `npx tsc --noEmit --ignoreConfig --skipLibCheck --target ES2022 --module ESNext --moduleResolution bundler server/index.ts`
- **Production Web Build:** `npm run build`
- **Android Debug APK (JDK 21):** `npm run android:sync` → `android\gradlew.bat assembleDebug`
