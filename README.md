# OpenVenue — One platform. Every event.

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg)](package.json)
[![React 19](https://img.shields.io/badge/React-19-149ECA.svg)](package.json)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28.svg)](firebase.json)

**OpenVenue** is a free, open-source, multi-tenant event management platform created by **Harshvardhan Hajgude** (originating from the Techfest IIT Bombay Robotics Workshop system at Government Polytechnic Mumbai). It enables colleges, student clubs, hackathons, and technical communities to manage events end-to-end—from public discovery and seat-locked registrations to QR gate check-in, interactive floor maps, blind hackathon judging, and QR-verifiable certificates.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Authentication & Onboarding Flow](#authentication--onboarding-flow)
- [End-to-End Event Lifecycle](#end-to-end-event-lifecycle)
- [Multi-Tenant Data & Security Model](#multi-tenant-data--security-model)
- [Core Workspaces & Capabilities](#core-workspaces--capabilities)
- [Repository Structure](#repository-structure)
- [Local Development Setup](#local-development-setup)
- [Firebase & Provider Setup](#firebase--provider-setup)
- [Deployment (GitHub Pages & Firebase Hosting)](#deployment-github-pages--firebase-hosting)
- [Admin & Legacy Data Scripts](#admin--legacy-data-scripts)
- [Verification & Testing](#verification--testing)
- [License](#license)

---

## System Architecture

OpenVenue runs as a client-rendered SPA backed directly by Firebase Authentication, Cloud Firestore security rules, and optional Firebase Storage—with zero separate backend servers required.

```mermaid
flowchart LR
    subgraph Client["OpenVenue Web & PWA Client (React 19 + Vite + Zustand)"]
        PUB["Public Portal<br/>/, /explore, /events/:slug, /verify"]
        AUTH["Provider Auth & Onboarding<br/>/login, /signup, /onboarding, /invite/:id"]
        PART["Participant Workspace<br/>/participant/*"]
        ORG["Organizer & Staff Studio<br/>/organizer/*"]
        ADM["Platform Super Admin<br/>/admin/*"]
        SW["PWA Service Worker<br/>public/sw.js + Offline Queue"]
    end

    subgraph Firebase["Firebase Backend Services"]
        FAUTH["Firebase Auth<br/>Google & GitHub OAuth + Claims"]
        FS["Cloud Firestore<br/>Multi-Tenant Collections + Transactions"]
        RULES["Security Rules & Indexes<br/>firebase/firestore.rules"]
        FST["Firebase Storage (Optional)<br/>firebase/storage.rules"]
    end

    PUB --> FS
    AUTH --> FAUTH
    AUTH --> FS
    PART --> FS
    ORG --> FS
    ORG --> FST
    ADM --> FAUTH
    ADM --> FS
    SW -. offline check-in sync .-> ORG
    RULES --- FS
```

---

## Authentication & Onboarding Flow

OpenVenue uses **provider-verified authentication only** (Google and GitHub). Logging in without an existing OpenVenue profile automatically routes the user to account creation and a 3-step profile onboarding flow before accessing protected workspaces.

```mermaid
sequenceDiagram
    actor U as User
    participant Login as /login
    participant Auth as Firebase Auth (Google / GitHub)
    participant DB as Firestore users/{uid}
    participant Signup as /signup
    participant Onboard as /onboarding

    U->>Login: Click Google or GitHub
    Login->>Auth: OAuth Popup / Redirect
    Auth-->>Login: Verified Identity (uid, email)
    Login->>DB: Check users/{uid}

    alt Account exists
        DB-->>Login: Profile found
        Login-->>U: Route to requested workspace
    else No OpenVenue account yet
        DB-->>Login: Document missing
        Login->>Auth: Sign out unconfirmed session
        Login-->>Signup: Redirect (?reason=no-account&provider=...)
        U->>Signup: Confirm Google / GitHub Sign Up
        Signup->>Auth: OAuth Sign In
        Signup->>DB: Create users/{uid} (onboardingCompleted: false)
        Signup-->>Onboard: Route to 3-step profile questions
        U->>Onboard: Complete or skip optional details
        Onboard->>DB: Update onboardingCompleted: true
        Onboard-->>U: Enter Participant / Organizer Dashboard
    end
```

---

## End-to-End Event Lifecycle

```mermaid
flowchart TD
    A["1. Configure & Publish<br/>8-step Wizard -> events/{id} + publicEvents/{id}"] --> B["2. Public Discovery<br/>/explore filters live published events"]
    B --> C["3. Transactional Registration<br/>Atomic OV-YYYY-NNNNNN ID + Seat / Waitlist Lock"]
    C --> D["4. Tokenized Pass & Slot<br/>Private QR Token + Workshop Slot + Floor Map"]
    D --> E["5. Gate Check-In<br/>Camera QR Scanner + Offline Queue Sync"]
    E --> F["6. Judging & Operations<br/>Teams, Blind Judge Scores, Grievances, Reports"]
    F --> G["7. Certificate Issuance<br/>PDF Download + Public Registry /verify/:certId"]
```

---

## Multi-Tenant Data & Security Model

Every workspace and event subcollection enforces deny-by-default rules in [`firebase/firestore.rules`](firebase/firestore.rules), backed by composite indexes in [`firebase/firestore.indexes.json`](firebase/firestore.indexes.json).

```mermaid
erDiagram
    USERS ||--o{ MY_REGISTRATIONS : tracks
    USERS ||--o{ STAFF_EVENTS : joins
    EVENTS ||--|| PUBLIC_EVENTS : projects
    EVENTS ||--o{ MEMBERS : grants_rbac
    EVENTS ||--o{ REGISTRATIONS : stores
    EVENTS ||--o{ QR_TOKENS : validates
    EVENTS ||--o{ TEAMS : organizes
    EVENTS ||--o{ SUBMISSIONS : collects
    EVENTS ||--o{ EVALUATIONS : scores_privately
    EVENTS ||--o{ CERTIFICATES : issues
    CERTIFICATE_REGISTRY ||--|| CERTIFICATES : publicly_verifies

    USERS {
        string uid PK
        string email
        boolean onboardingCompleted
        boolean suspended
    }
    EVENTS {
        string id PK
        string slug
        string ownerUid
        string status
        string visibility
    }
    MEMBERS {
        string uid PK
        string roleId
        map permissions
        boolean active
    }
    REGISTRATIONS {
        string id PK
        string registrationId
        string uid
        string status
        boolean checkedIn
    }
```

Key security guarantees:
- **Zero Public PII Leakage:** Public discovery reads only `publicEvents` projections; participant records, QR tokens, invite codes, and internal grievances are isolated behind staff/owner/self rules.
- **Blind Judging Isolation:** Judges can only read and mutate their own `evaluations` documents (`where('judgeUid', '==', uid)`), while event managers compute aggregated leaderboards.
- **XSS, Upload & Export Safety:** Strict `https://` URL validation (`safeExternalUrl`, `safeImageUrl`), root-only post-login redirect validation (`safeAppPath`), SVG upload rejection, CSV/Excel formula injection neutralization, and kiosk logout queue cleanup.

---

## Core Workspaces & Capabilities

| Workspace | Routes | Highlights |
| --- | --- | --- |
| **Public Portal** | `/`, `/explore`, `/events/:slug`, `/verify/:certificateId` | Live event search & filters, animated lifecycle preview, event details, public certificate verification |
| **Auth & Invites** | `/login`, `/signup`, `/onboarding`, `/invite/:inviteId` | Google & GitHub OAuth, automatic missing-account routing, 3-step onboarding, single-use staff invite acceptance |
| **Participant Portal** | `/participant/*` | `OV-YYYY-NNNNNN` passes, QR tickets, `.ics` calendar export, workshop slots, venue floor maps, hackathon teams & submissions, certificates, private support tickets |
| **Organizer & Staff Studio** | `/organizer/*` | Organizations, 8-step event wizard, registration approvals & waitlist promotion, CSV/Excel import & export, QR camera scanner + offline sync, 17 default roles + custom RBAC, Kanban tasks, floor map pin editor, judging & leaderboards, certificates, analytics, optional modules (budget, sponsors, inventory, meals, travel, gallery) |
| **Super Admin** | `/admin/*` | Claim-gated (`superAdmin: true`) user suspension, event moderation/featuring, organization verification, audit logs |

---

## Repository Structure

```text
├── .github/workflows/
│   └── static.yml         # CI typecheck, tests & GitHub Pages deployment
├── docs/                  # Architecture, DB schema, testing, and project docs
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── DEVELOPMENT_PROGRESS.md
│   ├── PROJECT_PLAN.md
│   └── TESTING.md
├── firebase/              # Security rules and Firestore composite indexes
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   └── storage.rules
├── public/                # Static PWA assets, manifest, service worker, favicon
├── scripts/               # Admin & legacy data migration CLI scripts
├── src/
│   ├── components/        # Reusable UI primitives, brand logo, layouts, guards
│   ├── contexts/          # Authentication & profile state
│   ├── lib/               # Client utilities, URL/CSV/PDF/QR helpers, RBAC
│   ├── pages/             # Public, auth, participant, organizer, and admin pages
│   ├── services/          # Data access & transactional service modules
│   ├── store/             # Persisted UI & offline queue state
│   ├── test/              # Unit tests & Firestore emulator rules tests
│   └── types/             # TypeScript domain models
├── .env.example           # Environment template (copy to .env.local)
├── firebase.json
├── package.json
├── LICENSE                # MIT License — Copyright (c) 2026 Harshvardhan Hajgude
└── README.md
```

**Documentation:** [Architecture](docs/ARCHITECTURE.md) · [Database Schema](docs/DATABASE_SCHEMA.md) · [Project Plan](docs/PROJECT_PLAN.md) · [Testing Guide](docs/TESTING.md) · [Progress](docs/DEVELOPMENT_PROGRESS.md)

---

## Local Development Setup

### Prerequisites
- **Node.js 20+** (tested on Node 22/24) & **npm 10+**
- Optional: **Firebase CLI** (`npm i -g firebase-tools`) & **Java 17+** for the local Firestore Emulator Suite

### Install & Run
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

## Firebase & Provider Setup

1. **Authentication Providers (`Firebase Console → Authentication → Sign-in method`):**
   - Enable **Google** and add your local/production domains under **Settings → Authorized domains** (`127.0.0.1`, `localhost`, `harsh3244.github.io`, `event-management-211a0.web.app`).
   - Enable **GitHub** using a GitHub OAuth App pointing to `https://<your-project-id>.firebaseapp.com/__/auth/handler`.
2. **Deploy Security Rules & Composite Indexes:**
   ```bash
   firebase login
   firebase use event-management-211a0
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. **Optional Storage:**
   - Set `VITE_FIREBASE_STORAGE_ENABLED=true` in `.env.local` (or as a GitHub Actions Variable) and deploy `firebase/storage.rules`:
     ```bash
     firebase deploy --only storage
     ```
   - Without Storage enabled, OpenVenue works on the free tier using validated HTTPS image URLs and safe client-side raster optimization.

---

## Deployment (GitHub Pages & Firebase Hosting)

### GitHub Pages & GitHub Actions Secrets
Before running [`.github/workflows/static.yml`](.github/workflows/static.yml), add these repository secrets under **GitHub → Settings → Secrets and variables → Actions → Repository secrets**:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- *(Optional Secret)* `VITE_FIREBASE_VAPID_KEY`
- *(Optional Variable)* `VITE_FIREBASE_STORAGE_ENABLED` (`false` by default)

> **Note:** Vite injects `VITE_*` variables into the static frontend bundle at build time; keep Admin SDK service account files and OAuth client secrets outside the repo, and enforce Google Cloud API key HTTP-referrer restrictions in production.

### Firebase Hosting
```bash
npm run build
firebase deploy --only hosting
```

---

## Admin & Legacy Data Scripts

Assign the `superAdmin` custom claim from a trusted local machine (never hardcode admin emails in frontend code):
```bash
npm install firebase-admin --no-save
GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/set-super-admin.mjs <FIREBASE_USER_UID>
```

Legacy migration & team-code backfill helpers (preview with `--dry-run` / omit `--apply` first):
```bash
GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/migrate-legacy-data.mjs --dry-run
node scripts/migrate-team-codes.mjs <PROJECT_ID> <EVENT_ID>
node scripts/migrate-team-codes.mjs <PROJECT_ID> <EVENT_ID> --apply
```

---

## Verification & Testing

```bash
npm run typecheck    # TypeScript check
npm run lint         # ESLint check
npm run test         # Vitest unit tests (URL/CSV/RBAC/QR utilities)
npm run test:rules   # Firebase Firestore Emulator security rules & E2E tests
npm run build        # Production TypeScript + Vite bundle
```

---

## License

Released under the [MIT License](LICENSE).  
**Copyright (c) 2026 Harshvardhan Hajgude** — Open Source | Free to Use.
