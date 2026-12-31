# Educare — Application Flow (AppFlow)

This document maps every user journey across **Web**, **Android App (`com.educare.app`)**, **Backend API**, and **Payment Flows**.

---

## 1. Entry & Authentication Flow

```mermaid
flowchart TD
    A["App Launch"] --> B{"Platform?"}
    B -->|"Website (Browser)"| C["Landing Page + Play Store / APK Links"]
    B -->|"Android App (Capacitor)"| D["Educare App Launcher Splash (1.4s)"]
    C -->|"Login / Signup"| E["AuthView"]
    D -->|"Logged Out"| E
    D -->|"Valid Session"| F["Role Router"]
    C -->|"/admin or /owner"| G["OwnerAuthView"]
    E -->|"Email / Password or Google OAuth"| H{"Onboarding Needed?"}
    H -->|"Yes (Google New User)"| I["GoogleOnboardingView"]
    I --> F
    H -->|"No"| F
    G --> F
    F -->|"Owner"| J["OwnerDashboard (Admin Panel)"]
    F -->|"Teacher"| K["Teacher Portal"]
    F -->|"Student"| L["Student Portal"]
```

---

## 2. Course Selling & Dual Payment Flow

```mermaid
flowchart TD
    T["Teacher: Menu → Sell Courses & Earn"] --> T1{"Plan maxCourses OK?"}
    T1 -->|"Limit Reached"| T2["403 Upgrade Plan Message"]
    T1 -->|"Allowed"| T3["Course Published + Push Notification to Students"]
    T3 --> S["Student Dashboard: Courses from Teachers"]
    S -->|"Price = ₹0"| F1["POST /api/courses/:id/buy"]
    F1 --> F2["Generate EDU-CRS-XXXXXXXX + Unlock Classroom"]
    F2 --> D["Redirect to Student Dashboard"]

    S -->|"Price > ₹0 (Buy Now)"| P["PaymentCheckoutModal"]
    P --> P1["Option 1: Platform Owner Gateway (Most Successful Rate · 2% Fee)"]
    P --> P2["Option 2: Teacher Own QR Code & Copy UPI (0% Fee)"]

    P1 --> G1["POST /api/teacher-gateway/order"]
    G1 --> G2["Razorpay Checkout (GPay / PhonePe / Paytm / Card)"]
    G2 --> G3["POST /api/teacher-gateway/verify (HMAC-SHA256)"]
    G3 --> G4["Unlock Course + EDU-CRS-XXXXXXXX + Add Teacher Pending Payout"]
    G4 --> G5["Notify Student & Teacher → Redirect to Dashboard"]

    P2 --> U1["Student Scans QR or Copies UPI → Pays in App"]
    U1 --> U2["Enter 12-digit UTR → POST /api/payments/upi/submit"]
    U2 --> U3["Server Duplicate Check (409) + Smart Check (0-100%)"]
    U3 --> U4["Instant Alert + Red Badge → Teacher My Payment QR & UPI"]
    U4 -->|"Teacher Taps Approve"| U5["Unlock Course + EDU-CRS-XXXXXXXX + Notify Student"]
    U5 --> D
    U4 -->|"Teacher Taps Reject"| U6["Notify Student with Reason"]
```

---

## 3. Platform Owner Payout Settlement Flow

```mermaid
flowchart LR
    A["Student Pays via Platform Gateway"] --> B["Course Unlocks Instantly"]
    B --> C["Ledger Entry Created (Gross, Fee %, Net Payout)"]
    C --> D["Admin Panel → Razorpay Payments → Teacher Payout Ledger"]
    D --> E["Owner Transfers Net ₹ to Teacher UPI / Bank"]
    E --> F["Owner Clicks Mark Paid (Optional Settlement UTR)"]
    F --> G["Status: Settled + Instant Notification to Teacher"]
```

---

## 4. Live Class Lifecycle (With Auto-End)

```mermaid
flowchart TD
    A["Teacher Schedules Live Class (Date, Time, Duration)"] --> B["Server Computes endsAt + Pushes Classroom Notification"]
    B --> C["Teacher Studio & Student Classroom Connect (SSE + WebRTC)"]
    C --> D["Streaming, Screen Share, Whiteboard, PDF/DOC, Chat, Polls, Recording"]
    D --> E{"Host Clicks End Class OR Timer Hits 00:00?"}
    E -->|"Yes (or 10s Server Sweep)"| F["Stop Recording → Save to Class Recordings"]
    F --> G["Broadcast class-ended (autoEnded flag)"]
    G --> H["Show Ended / Time Over Screen → Back to Dashboard"]
```

---

## 5. GitHub → Hostinger Deployment & Android Sync Flow

```mermaid
flowchart LR
    A["Local Changes"] --> B["git push origin main"]
    B --> C["GitHub Actions: Build dist/ (VITE_BASE_PATH + VITE_API_BASE_URL)"]
    C --> D["FTP Upload dist/ + .htaccess → Hostinger /public_html/educare/"]
    B --> E["Hostinger Node.js Web App / VPS: npm run build && npm start"]
    E --> F["Live API (api.yourdomain.com/api)"]
    D --> F
    G["Android APK (Educare-debug.apk)"] --> F
```
