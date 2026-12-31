# Educare — Product Requirements Document (PRD)

**Product Name:** Educare (`Educare App` on Android)  
**Version:** 1.0.0  
**Platforms:** Web (React + Vite SPA), Android (Capacitor APK `com.educare.app`)  
**Repository:** `https://github.com/Dharma9862/Educare-App.git`

---

## 1. Product Vision & Purpose
Educare is an all-in-one online teaching, learning, and coaching-management platform designed for schools, coaching institutes, independent teachers, and students. It separates **Platform Owner**, **Teacher**, and **Student** workspaces with role-based access control, private classrooms, live streaming, course monetization, and secure payments.

---

## 2. Target Users & Roles

| Role | Primary Goals | Key Capabilities |
| :--- | :--- | :--- |
| **Platform Owner (`Owner`)** | Operate & monetize the SaaS platform | Manage users & quotas, edit plans/pricing/storage/course limits, coupons, Razorpay plan billing, Teacher Payout Ledger, system/cache monitor, announcements, app download links |
| **Teacher (`Teacher`)** | Run private classes & sell courses | Create 10-digit ID classrooms, upload compressed notes/videos (up to plan limit), host WebRTC live classes with whiteboard & recordings, create tests & grade homework, send push notifications, sell courses, accept payments via Platform Gateway or own QR/Copy UPI |
| **Student (`Student`)** | Learn, attend live classes, buy courses | Join private classrooms by code, watch full-screen lecture videos, read notes & attempt tests, submit homework, ask smart doubts, buy/enroll in teacher courses, track receipts & Student Course IDs (`EDU-CRS-XXXXXXXX`) |

---

## 3. Core Functional Requirements

### 3.1 Authentication & Onboarding
- Email/password login & signup (scrypt password hashing).
- Google OAuth 2.0 sign-in with post-auth onboarding form.
- Role-based routing:
  - **Website:** Full public `LandingPage` → Login/Signup/Owner.
  - **Android App (`com.educare.app`):** Branded `Educare App` launcher splash (`1.4s`) → directly to **Login Page** (skips website homepage).
  - **Admin URLs:** `/admin`, `/owner`, `/?portal=owner`.

### 3.2 Private Classrooms
- Random unique **10-digit Class IDs** with WhatsApp, Email, and Copy share options.
- Strict privacy: Students cannot see or access any classroom until joined or enrolled.

### 3.3 Study Material & Compression
- Folder → Subfolder → Document hierarchy supporting PDF, Video, Image, and text notes.
- 3-engine server-side compression: FFmpeg **H.264/AAC `+faststart`**, **WebP**, and **Brotli-11**.
- Reference-matched full-screen video player (one-tap play/pause, double-tap skip, timeline scrubbing, speed control, portrait/landscape).
- Download permission gated by teacher plan (`downloads` feature).
- Class storage bar visible to Teachers only (hidden from Students).

### 3.4 Live Classes (WebRTC + SSE)
- Distinct **Teacher Studio** vs **Student Classroom** UI.
- Left-edge control rail: screen share, camera, mic slider, speaker slider, whiteboard.
- Pro whiteboard pen suite (multiple tools, color, thickness, opacity, undo, clear, PNG export) + PDF/DOC/Image presentation import.
- Classroom chat with host Mute/Unmute, raised hands, live polls.
- Scheduled date/time/duration with **automatic server-side & client-side end** when time expires (10s background sweep + live countdown timer).
- Automatic recording saved to **Class Recordings**.

### 3.5 Tests, Homework & Smart Assistant
- Manual and bulk MCQ test uploader for teachers; instant grading for students.
- Homework submission & teacher grading workflow.
- Floating right-side **Ask Doubt** assistant (backend-powered, zero AI provider names exposed on frontend).
- Backend-powered **Notes Summarizer** (`POST /api/assistant/summarize`) and **Quiz Generator** (`POST /api/assistant/quiz-generate`).

### 3.6 Course Selling & Payment Architecture
- **Plan-based Course Quotas & Feature Toggles** (editable in Admin Panel):

| Plan | Default Price | Storage | Max Courses | `sell-courses` |
| :--- | :--- | :--- | :--- | :--- |
| Free Starter | `₹0 / mo` | `1 GB` | 1 | Toggleable |
| Basic Monthly | `₹199 / mo` | `5 GB` | 3 | Toggleable |
| Basic Annual | `₹1,908 / yr` | `5 GB` | 3 | Toggleable |
| Pro Educator Monthly | `₹399 / mo` | `10 GB` | 10 | Enabled |
| Pro Educator Annual | `₹3,828 / yr` | `10 GB` | 10 | Enabled |
| Enterprise Monthly | `₹999 / mo` | `50 GB` | 100 | Enabled |
| Enterprise Annual | `₹9,588 / yr` | `50 GB` | 100 | Enabled |

- **Separated Payment Flows:**
  1. **Platform Subscription Plans (`itemType: 'plan'`):** Razorpay only (server-side keys).
  2. **Teacher Courses & Fees (`itemType: 'course' | 'fee'`):**
     - **Platform Owner Payment Gateway (Opt-in toggle):** Tagged **`Most Successful Rate`** + minimal editable platform fee (default **`2%`**). Automatic HMAC verification → instant course unlock → unique **Student Course ID (`EDU-CRS-XXXXXXXX`)** → Teacher Payout Ledger entry → auto-redirect to Dashboard.
     - **Teacher's Own QR Code & Copy UPI ID (`0%` fee):** No UPI Intent deep links. Student scans QR or copies UPI ID, submits UTR → server runs **Smart Check** pre-verification (format + duplicate rejection) → Teacher 1-tap Approve → unlocks course, creates `EDU-CRS-XXXXXXXX`, notifies student, redirects to Dashboard.
- **Student Payment History & Printable Receipts** (`Menu → My Payments & Receipts`).

### 3.7 Notifications & Admin Controls
- Real-time SSE push notifications for: Announcements, New Courses, New Live Classes, Payment Submitted (with pending badge), Payment Approved/Rejected, Payout Settled.
- Platform Owner **App Download Links** editor (Google Play Store URL + optional Direct APK URL) synced live to the Landing Page.
- Cache Manager (Redis with in-memory TTL fallback + 60s auto-cleaner).
- Legal compliance pages (Privacy, Terms, Refund, Cookies, Community Guidelines).

---

## 4. Non-Functional Requirements
- **Security:** Zero secrets or AI provider names exposed in frontend bundles; scrypt password hashing; AES-256-GCM encryption for stored merchant secrets; strict RBAC; CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
- **SEO:** Semantic meta tags, Open Graph, Twitter Card, JSON-LD `WebApplication` schema, `robots.txt`, `sitemap.xml`.
- **Responsiveness:** Mobile-first (`max-w-md` dashboard), full-screen live & video players.
- **Deployment:** Hostinger-ready (`Node.js Web App` / `VPS` + optional GitHub Actions FTP subdirectory deploy for static `dist/`).
