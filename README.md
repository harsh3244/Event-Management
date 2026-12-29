# OpenVenue — One platform. Every event.

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**OpenVenue** is a free, open-source, multi-tenant event management SaaS platform built with **React, TypeScript, Vite, Tailwind CSS, and Firebase**. Originally created by **Harshvardhan Hajgude** for the Techfest IIT Bombay Robotics Workshop at Government Polytechnic Mumbai, OpenVenue now empowers any college, community, or organizer to run Hackathons, Workshops, Technical Festivals, Seminars, Conferences, Cultural, Sports, Online, Offline, and Hybrid events end-to-end.

---

## Key Capabilities

1. **Four Isolated Workspaces (Single Account, Multi-Role)**
   - **Public Website (`/`, `/explore`, `/events/:slug`, `/verify/:certificateId`)**: Live Firestore discovery, multi-facet search/filters, and public certificate verification.
   - **Participant Dashboard (`/participant/*`)**: Unique `OV-YYYY-NNNNNN` registration IDs, private QR passes + PDF download, slot selection, `.ics` calendar exports, hackathon teams & project submissions, certificates, private grievances, and real-time notifications.
   - **Organizer & Team Workspace (`/organizer/*`)**: Organization profiles, 8-step event wizard, custom form builder, transactional registrations with waitlist promotion, CSV/Excel import & export, camera QR check-in scanner + offline queue, 17 default roles + custom RBAC permissions, Trello-style Kanban tasks & checklists, interactive multi-floor venue map editor, slot auto-allocation, weighted hackathon judging & tie-safe leaderboards, certificates, Recharts analytics, and optional modules (budget, sponsors, inventory, food coupons, travel, gallery).
   - **Platform Super Admin (`/admin/*`)**: Protected by Firebase Auth custom claims (`superAdmin: true`) for user suspension, event moderation/featuring, organization verification, audit logs, and legacy migration tools.

---

## Local Installation Guide

### Prerequisites
- **Node.js 20+** (tested on Node 24)
- **npm 10+**
- Optional: **Firebase CLI** (`npm i -g firebase-tools`) & **Java 17+** for running the local Firebase Emulator Suite.

### Setup
```bash
git clone https://github.com/harsh3244/Event-Management.git
cd Event-Management
npm install
cp .env.example .env
npm run dev
```

Open `http://127.0.0.1:5173`.

---

## Firebase Setup Guide (`event-management-211a0`)

OpenVenue reuses the existing Firebase project **`event-management-211a0`**.

1. **Authentication Providers (Firebase Console → Build → Authentication → Sign-in method):**
   - Enable **Google** (add your local/production domains under **Settings → Authorized domains**, e.g., `127.0.0.1`, `localhost`, `harsh3244.github.io`, `event-management-211a0.web.app`).
   - Enable **GitHub** (create a GitHub OAuth App with the Firebase callback URL `https://event-management-211a0.firebaseapp.com/__/auth/handler` and paste the Client ID & Secret into Firebase Console).
   - Account creation and sign-in are exclusively provider-verified (Google & GitHub). First-time sign-ins or logins without an existing OpenVenue profile route through account creation and quick profile onboarding questions.
2. **Deploy Security Rules & Composite Indexes:**
   ```bash
   firebase login
   firebase use event-management-211a0
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. **Storage (Optional):**
   - If Firebase Storage is enabled on the project, set `VITE_FIREBASE_STORAGE_ENABLED=true` in `.env` and deploy `storage.rules`:
     ```bash
     firebase deploy --only storage
     ```
   - Otherwise, OpenVenue works on the **Firebase Spark Free Tier** using externally hosted HTTPS image URLs and safe client-side image optimization.
4. **Push Notifications (FCM — Optional):**
   - Server-initiated push broadcasts and transactional emails require Firebase Blaze / Cloud Functions or an external webhook; real-time in-app Firestore notifications work on the free tier out of the box.

---

## Super Admin Setup Guide

Never hardcode admin emails in frontend code or allow self-promotion in Firestore. Assign `superAdmin` via Firebase Admin SDK using a local service account key:

```bash
npm install firebase-admin --no-save
GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/set-super-admin.mjs <FIREBASE_USER_UID>
```

Sign out and sign back in to refresh your ID token claims, then open `/admin/dashboard`.

---

## Existing Legacy Data Migration Guide

Historical collections (`students`, `slotAssignments`, `student_grievances`, `team_grievances`, `grievances`, `checklists`, `photos`) in `event-management-211a0` are preserved without deletion.

Preview migration counts (dry-run):
```bash
GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/migrate-legacy-data.mjs --dry-run
```

Run idempotent migration into `events/techfest-iitb-gpm-2026`:
```bash
GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/migrate-legacy-data.mjs
```

---

## Deployment Guide

### Firebase Hosting
```bash
npm run build
firebase deploy --only hosting
```

### GitHub Pages
`.github/workflows/static.yml` automatically builds `dist/` with `VITE_BASE_PATH=/Event-Management/` and deploys on push to `main`.

---

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
# With Firebase Emulator Suite:
npm run test:rules
```

---

Built with love by **Harshvardhan Hajgude** · **Open Source | Free to Use** · [MIT License](LICENSE)
