# 🎓 Teachback - Online Teaching & Learning Platform

**Teachback** is a full-stack, mobile-first and desktop-responsive online teaching and learning application engineered with **TypeScript / JavaScript** (the world's most widely adopted programming language ecosystem), powered by **React 19**, **Tailwind CSS**, and an **Express.js API Backend**.

The application is modeled with pixel-precision and full interactivity corresponding to all reference design screens:

---

## 📸 Reference Screens & Implementations

1. **Screen 1: Main Dashboard (`Home`)**
   - **Header Bar**: Hamburger menu drawer toggle, Classroom Selector dropdown pill (`Middle School Te... / Middle School Teacher`), Add Classroom circle button (`+`), Switch Classroom button (`⇆`).
   - **Feedback Card**: *"How do you like Teachback?"* with smiley emoji avatar, 5 interactive rating stars, tap-to-rate feedback with animated celebration confetti.
   - **8 Pastel Feature Cards**:
     - 🔴 **Live Class**: Peach/salmon card with concentric pulsed rings and play button.
     - 📹 **Recording**: Peach card with video projector icon.
     - 🟢 **Fees**: Mint green card with ₹ rupee badge.
     - 📘 **Study Material**: Soft ice-blue card with document and pencil icon.
     - 📝 **Test**: Mint green card with checklist and *(A+)* badge.
     - 💬 **Chat**: Periwinkle card with notification badge.
     - 📋 **Homework**: Lilac card with clipboard checkmark.
     - 🎧 **Help**: Lilac card with customer support headphones.
   - **Live Classes Section**: Shows scheduled and active classes with viewer counts, live pulse indicators, and a floating **"+ Ask Doubt"** purple sparkles pill button.
   - **Bottom Navigation**: Sticky bottom navigation bar with active purple pill for `Home` and `Profile`.

2. **Screen 2: My Classrooms Modal**
   - Clean backdrop overlay with a rounded card dialog.
   - **"+ Join Classroom"** button in soft pink with red typography and icon.
   - List of enrolled classrooms (e.g. `Middle School Teacher` with purple selected border and checkmark circle, `Primary Teacher`, and `High School Math`).
   - Interactive classroom code entry (`MST-2026`, `PST-2026`) and classroom switcher that immediately updates the global state.

3. **Screen 3: Study Material Folder Index**
   - Back navigation arrow with header *"Study Material (10 Folders)"*.
   - Instant search & filter bar.
   - Folder cards with signature purple folder squircle icons and calendar date stamps (`Nov 22 2026`, `Nov 21 2026`):
     1. *Education Psychology*
     2. *Technical paper 4(part -II): Teacher & Education*
     3. *Middle School Teacher Syllabus*
     4. *Math and Reasoning (technical Paper)*
     5. *Paper -2(General Knowledge)*
     6. *Old Questions*
     7. *Child Pedagogy & Development*
     8. *Environmental Studies Methodology*
     9. *Hindi & English Language Proficiency*
     10. *Model Practice Sets & Answer Keys*

4. **Screen 4: Subfolder View**
   - Subfolder directory for *Technical paper 4(part -II): Teacher*.
   - Subfolder card: *"Teacher and Education (Comprehensive note)"*, file badge, and `🕒 Nov 21 2026`.

5. **Screen 5: Document / PDF List**
   - Document listing for *Teacher and Education (Comprehensive note)*.
   - Document cards with lined notebook icon and purple sparkle badge:
     - *Moral Education: Meaning and Teachers' Responsibilities (PDF Document)*
     - *Chapter 2: Conduct Rules of Teachers (PDF Document)*
     - *Chapter 1: Professional Ethics for Teachers (PDF Document)*

6. **Screen 6: Notebook PDF Reader**
   - **Authentic Lined Notebook Paper Background**: Light-blue horizontal ruled lines and vertical red margin guide line.
   - **Handwritten / Marker Fonts**: Red marker title with squiggly underline (*"Moral Education: Meaning and Teachers' Responsibilities"*), subtitle (*"Middle School Teacher Examination · Regularity, Punctuality and Availability"*).
   - **Section 1**: Green arrow `➤` + *"1. Meaning of Moral Education"*, with **vibrant yellow highlighter** on key pedagogical terms (*"ethical judgement"*, *"Morality"*, *"Values"*, *"Ethics"*, *"Character"*, *"knowing"*, *"self-discipline"*, *"classroom learning"*, *"religious instruction"*).
   - **Footer Stamp**: *"Made with Educare · 1/8"*.
   - **Section 2**: *"2. Aims and Importance"* with full highlighted points.
   - **Interactive Reader Tools**:
     - 🔊 **Text-To-Speech**: Real-time voice narration of study notes.
     - 🔍 **Zoom In / Zoom Out**: Scale adjustment from 85% to 130%.
     - 🖨️ **Print & Download**: Instant printable PDF export.
     - 🔖 **Bookmark**: Note bookmark toggle with state persistence.
     - 📄 **Pagination**: Previous/Next navigation controls.

---

## 🛠️ Full-Stack Technology Stack

| Layer | Technologies |
|---|---|
| **Language** | **TypeScript / JavaScript (ES2022+)** |
| **Frontend Framework** | **React 19** with Hooks & Context |
| **Styling** | **Tailwind CSS v4** + Custom Notebook Rulers & Highlighters |
| **Icons & Media** | **Lucide React** + Pixel-matched SVG vector assets |
| **Typography** | **Google Fonts**: *Plus Jakarta Sans* (UI), *Kalam* & *Patrick Hand* (Handwritten notes) |
| **Backend API** | **Node.js (v24)** with **Express 5.3** RESTful Architecture |
| **Tooling & Bundler** | **Vite 8**, **TSX** (TypeScript Execution) |
| **Effects** | **Canvas-Confetti** |

---

## 🚀 Running the Project

### 1. Development Mode (Concurrently runs Frontend + Backend)
```bash
npm run dev
```
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000/api

### 2. Standalone Production Server
```bash
npm run build
npm start
```
Starts the full-stack application on `http://localhost:5000` with the Express server serving both the REST API and the optimized static client.

---

## 📱 Running on Android

### A. Instant PWA (No Build Needed)
1. Run `npm run dev`.
2. On any Android device connected to the same Wi-Fi, open Chrome to:
   ```
   http://192.168.1.2:3000
   ```
3. Tap the three dots (`⋮`) in Chrome -> **"Install app"** or **"Add to Home Screen"**.

### B. Native Android Project (Capacitor)
The complete native Android project is generated in the [`android/`](file:///c:/Users/dharm/OneDrive/Desktop/educare/android) directory:
- **Sync web assets to Android**:
  ```bash
  npm run android:sync
  ```
- **Open in Android Studio**:
  ```bash
  npm run android:open
  ```
- **Build APK via Gradle**:
  ```bash
  npm run android:build
  ```

---

## 📡 REST API Endpoints

- `GET /api/classrooms` — List enrolled classrooms
- `POST /api/classrooms/select` — Set active classroom
- `POST /api/classrooms/join` — Join classroom by code (`MST-2026`, `PST-2026`)
- `POST /api/feedback` — Submit app rating (1–5 stars)
- `GET /api/study-materials` — Retrieve top-level folder index
- `GET /api/study-materials/:folderId/subfolders` — Retrieve subfolder contents
- `GET /api/study-materials/subfolder/:subfolderId/documents` — Retrieve PDF documents
- `GET /api/documents/:documentId` — Retrieve handwritten notebook content
- `GET /api/live-classes` — Active and upcoming live sessions
- `GET /api/recordings` — Video recordings with chapter timestamps
- `GET /api/fees` & `POST /api/fees/pay` — Fee tracking and instant online payment
- `GET /api/tests` & `POST /api/tests/:testId/submit` — Interactive test taking & auto-grading
- `GET /api/chats` & `POST /api/chats` — Real-time classroom messaging
- `GET /api/homework` & `POST /api/homework/:id/submit` — Assignment tracking & submission
- `POST /api/doubts` — Academic doubt submission with instant AI educator solution
