# 🚀 Google Play Store Publication Guide for Teachback

This guide provides the complete step-by-step checklist to publish **Teachback** to the Google Play Store as an official Android application.

---

## 📋 Pre-Requisites
1. **Google Play Developer Account**: Available at [play.google.com/console](https://play.google.com/console) (one-time $25 registration fee).
2. **Android Studio**: Installed on your system with Android SDK.
3. **App Details**:
   - **App Name**: Teachback - Online Learning & Teaching
   - **Package ID**: `com.teachback.app`

---

## 🔑 Step 1: Generate a Release Keystore (App Signing)

Google Play requires all release App Bundles (`.aab`) to be digitally signed with a private key.

Run the following command in PowerShell / Terminal:
```bash
keytool -genkey -v -keystore educare-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias educare-key
```

* It will prompt you for:
  - Keystore password (remember this!)
  - Name, Organization, City, State, Country Code (e.g. `IN`)
* **Keep `educare-release.jks` safe** in a backup location!

---

## 📦 Step 2: Build the Android App Bundle (.aab)

Google Play Store **requires an `.aab` (Android App Bundle)** rather than a plain `.apk`.

### Option A: Via Android Studio (Visual & Simple)
1. Open Android Studio:
   ```bash
   npm run android:open
   ```
2. In Android Studio's top menu, go to:
   **Build > Generate Signed Bundle / APK...**
3. Select **Android App Bundle** and click **Next**.
4. Choose the `educare-release.jks` file you created in Step 1, enter passwords, and choose alias `educare-key`.
5. Select **release** destination and click **Create**.
6. Your `.aab` file will be generated in `android/app/release/app-release.aab`.

### Option B: Via Command Line
Configure signing in `android/app/build.gradle` and run:
```bash
npm run android:bundle
```

---

## 📝 Step 3: Google Play Store Listing Copy & Metadata

Copy and paste the pre-approved store copy below into Google Play Console:

### 1. App Details
* **App name** (max 30 characters):  
  `Educare - Online Learning`
* **Short description** (max 80 characters):  
  `Interactive online learning: Live classes, notebook notes, tests & doubts.`
* **Full description** (up to 4,000 characters):  
  ```
  Educare is an all-in-one digital classroom and exam preparation app designed for dedicated students and teachers. 

  Key Features:
  • Live Interactive Classes: Attend real-time lectures with whiteboard streaming, live doubts, and participant chat.
  • Recorded Lectures: Revisit past classes anytime with chapter bookmarks and adjustable playback speeds.
  • Smart Handwritten Notes: Access high-yield pedagogy and subject notes styled like authentic ruled notebook paper with key concept highlighters.
  • Assessment & Tests: Take timed mock examinations with automatic grading, score breakdowns, and pedagogical rationales.
  • Ask Doubts: Get instant academic assistance and faculty feedback on difficult questions.
  • Homework & Assignments: Track assigned tasks, submit solutions, and review teacher remarks.
  • Transparent Fee Portal: Check installment schedules, pay securely via UPI, and download official receipts.

  Empowering teaching and learning wherever you are.
  ```

### 2. Category & Tags
* **App Category**: Education
* **Tags**: Education, E-learning, Teacher Training, Study Tools, Examination Prep

### 3. Store Visual Assets
* **App Icon**: 512 x 512 px PNG (generated from `public/logo.svg`).
* **Feature Graphic**: 1024 x 500 px JPEG/PNG banner.
* **Screenshots**: Upload your 6 mobile screenshots showcasing:
  1. Main Dashboard & pastel cards
  2. Classroom Switcher dialog
  3. Study Material Folder index
  4. Subfolder view
  5. Document list
  6. Handwritten ruled notebook reader

---

## 🔒 Step 4: Policy & Data Safety Requirements

1. **Privacy Policy URL**:
   Google Play requires a public URL. You can host `public/privacy_policy.html` on GitHub Pages, Vercel, or Netlify:
   `https://your-domain.com/privacy_policy.html`
2. **App Access**:
   Select: *"All or some functionality is restricted by login credentials"* — provide a test credential (e.g. Student Code: `MST-2026`).
3. **Ads**:
   Select: *"No, my app does not contain ads"*.
4. **Target Audience**:
   Select: *13-15, 16-17, and 18+ (Students & Teacher Aspirants)*.
5. **Data Safety**:
   - Collects Name / Email for authentication and classroom assignment.
   - Encrypted in transit (HTTPS / SSL).

---

## 🚀 Step 5: Upload & Release Tracks

1. In Play Console, navigate to **Release > Testing > Internal testing** (or **Closed testing**).
2. Click **Create new release**.
3. Upload `app-release.aab`.
4. Add Release Notes: `Initial release of Educare v1.0.0 with live classes, study notes, and mock tests.`
5. Click **Next** -> **Review and roll out release**.
6. Once internal testers approve, promote the release to **Production**!
