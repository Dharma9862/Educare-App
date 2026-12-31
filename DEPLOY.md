# Educare — Hostinger-Only Deployment Guide (From GitHub)

Everything runs **100% on Hostinger** (frontend + backend + API + payments + live classes + Android API).

> **Important:** Standard Hostinger PHP-only Shared Hosting (`Single` / `Premium`) does **not** allow persistent Node.js processes. To run `server/index.ts` on Hostinger itself, use either **Hostinger Node.js Web App** (Business / Cloud plans) or **Hostinger VPS** (`KVM 1+`).

---

## Step 1 — Push Code to GitHub (Never Commit `.env`)

`.gitignore` already excludes `.env`, `node_modules/`, `dist/`, `server/data/db.json`, and `server/uploads/`.

```powershell
git init
git add .
git status   # Confirm .env is NOT listed
git commit -m "Hostinger deployment ready"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## Option 1 — Hostinger Node.js Web App (Business / Cloud hPanel)

1. In **Hostinger hPanel** → **Websites → Add Website → Node.js Web App**.
2. Connect your **GitHub repository** (branch: `main`).
3. Set:
   - **Node version:** `22`
   - **Build command:** `npm run build`
   - **Start command:** `npm start` *(serves both `dist/` frontend and `/api/*` from one port)*
4. Add your **Environment Variables** in hPanel (use your **rotated** keys):
   - `FRONTEND_URL` = `https://yourdomain.com` (or `https://app.yourdomain.com`)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI` = `https://yourdomain.com/api/auth/google/callback`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `PAYMENT_MASTER_KEY`
   - Optional: `GEMINI_API_KEY`, `OPENAI_API_KEY`, `REDIS_URL`
5. Add the `GOOGLE_REDIRECT_URI` to Google Cloud Console → **Authorized redirect URIs**.

---

## Option 2 — Hostinger VPS (Recommended for Subdirectory + 10 GB Videos + FFmpeg + Redis)

1. SSH into your Hostinger VPS (`Ubuntu`) and install Node.js 22, Nginx, PM2, and Git:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
   sudo apt install -y nodejs nginx git ffmpeg redis-server
   sudo npm install -g pm2
   ```
2. Clone from GitHub & build:
   ```bash
   git clone https://github.com/<your-username>/<your-repo>.git /var/www/educare
   cd /var/www/educare
   cp .env.example .env   # edit with your real rotated keys
   npm install
   VITE_BASE_PATH=/educare/ npm run build
   pm2 start "npm start" --name educare
   pm2 save
   pm2 startup
   ```
3. Nginx reverse proxy for subdirectory `https://yourdomain.com/educare/`:
   ```nginx
   location /educare/ {
       proxy_pass http://127.0.0.1:5000/;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection 'upgrade';
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_buffering off;           # Required for Live Class SSE
       client_max_body_size 10G;      # Supports large video uploads
   }
   ```
4. Enable free HTTPS with Certbot:
   ```bash
   sudo certbot --nginx -d yourdomain.com
   ```

---

## Step 3 — Rebuild Android APK With Your Hostinger API

```powershell
$env:VITE_API_BASE_URL="https://yourdomain.com/educare/api"
npm run android:sync
$env:JAVA_HOME="C:\Program Files\Java\jdk-21.0.12.1"
$env:PATH="$env:JAVA_HOME\bin;$env:PATH"
cd android
.\gradlew.bat assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.
