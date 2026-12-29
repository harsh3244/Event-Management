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
cp .env.example .env.local
# Fill in your VITE_FIREBASE_* values in .env.local (gitignored)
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
   - If Firebase Storage is enabled on the project, set `VITE_FIREBASE_STORAGE_ENABLED=true` in `.env.local` and deploy `firebase/storage.rules`:
     ```bash
     firebase deploy --only storage
     ```
   - Otherwise, OpenVenue works on the **Firebase Spark Free Tier** using externally hosted HTTPS image URLs and safe client-side image optimization.
4. **Push Notifications (FCM — Optional):**
   - Server-initiated push broadcasts and transactional emails require Firebase Blaze / Cloud Functions or an external webhook; real-time in-app Firestore notifications work on the free tier out of the box.

---

## Roll out the client and Firebase rules together

GitHub Pages publishes the frontend only. Use the existing Firebase project for this installation. Forks should set their own web configuration, CLI project and OAuth domains. Treat every `VITE_*` value as public. Keep Admin SDK credentials and provider secrets outside the repo.

1. Run `npm ci`, `npm test` and `npm run test:rules` with the Firebase CLI and Java installed. The rules suite uses `demo-openvenue` locally. Run `VITE_BASE_PATH=/Event-Management/ npm run build` for Pages.
2. Deploy the composite indexes to your chosen Firebase project and wait for them to finish building. Check that older `publicEvents` documents have explicit `visibility`, `status` and `moderatedHidden` fields consistent with their parent. A missing moderation flag excludes a listing from discovery. Review old gallery entries before marking them `moderated: true`.
3. Deploy Firestore rules alongside the new frontend. The old client uses incompatible discovery and invite writes. If Storage is enabled, deploy its rules too and grant the Storage rules service access to Firestore when prompted. Existing download URLs can still grant access. Review old upload links, move legacy files to the new user-scoped paths and revoke exposed tokens as appropriate.
4. Existing hackathon teams retain their rosters. On a trusted host with Admin SDK credentials, run the dry run below per event. After checking the output, apply it once to index existing teams and rotate previously visible codes. Leaders can share their new codes from My Team. No migration is needed for new teams.
5. Smoke-test Google and GitHub sign-in, an email-restricted staff invite, registration and a QR check-in on the target domain. Use separate accounts for the organizer and attendee. Confirm an anonymous browser can only discover published public listings.

```bash
npm install --no-save firebase-admin
node scripts/migrate-team-codes.mjs PROJECT_ID EVENT_ID
node scripts/migrate-team-codes.mjs PROJECT_ID EVENT_ID --apply
```

Participant cancellations release seats without exposing the waitlist. An authorized organizer can promote waitlisted attendees. Registration staff have access to contact details and pass tokens, so grant the approve and manage permissions carefully.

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

### GitHub Pages & GitHub Actions Secrets
Add the following repository secrets in **GitHub → Settings → Secrets and variables → Actions** before running the Pages workflow (`.github/workflows/static.yml`):
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- Optional secret: `VITE_FIREBASE_VAPID_KEY`, and optional variable: `VITE_FIREBASE_STORAGE_ENABLED`

### Firebase Hosting
```bash
npm run build
firebase deploy --only hosting
```

### GitHub Pages
`.github/workflows/static.yml` automatically builds `dist/` with `VITE_BASE_PATH=/Event-Management/` and deploys on push to `main`.

---

## Repository Structure

```text
├── docs/                  # Architecture, DB schema, testing, and project docs
├── firebase/              # Security rules and Firestore composite indexes
├── public/                # Static PWA assets, manifest, service worker, favicon
├── scripts/               # Admin & legacy data migration CLI scripts
├── src/
│   ├── components/        # Reusable UI primitives, brand logo, layouts, guards
│   ├── contexts/          # Authentication & profile state
│   ├── lib/               # Client utilities, validation, CSV/PDF/QR, RBAC
│   ├── pages/             # Public, auth, participant, organizer, and admin pages
│   ├── services/          # Data access & transactional service modules
│   ├── store/             # Persisted UI & offline queue state
│   ├── test/              # Unit & security rules test suites
│   └── types/             # TypeScript domain models
├── firebase.json
├── package.json
├── LICENSE                # MIT License — Copyright (c) 2026 Harshvardhan Hajgude
└── README.md
```

**Documentation:** [Architecture](docs/ARCHITECTURE.md) · [Database Schema](docs/DATABASE_SCHEMA.md) · [Project Plan](docs/PROJECT_PLAN.md) · [Testing Guide](docs/TESTING.md) · [Progress](docs/DEVELOPMENT_PROGRESS.md)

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
