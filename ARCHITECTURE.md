# OpenVenue — System Architecture

## 1. Architectural Overview

OpenVenue is a client-rendered, multi-tenant React + TypeScript Single Page Application (SPA) and Progressive Web App (PWA) backed directly by Firebase (`event-management-211a0`), eliminating the Node.js/SQLite/Cloudflare Worker/ChatGPT redirect layers.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Browser / Installable PWA (Vite + React)             │
│  ┌─────────────┐ ┌──────────────┐ ┌────────────────┐ ┌───────────────┐  │
│  │ Public Site │ │ Participant  │ │ Organizer/Team │ │  Super Admin  │  │
│  │ /, /explore │ │ /participant │ │ /organizer     │ │  /admin       │  │
│  └──────┬──────┘ └──────┬───────┘ └───────┬────────┘ └───────┬───────┘  │
│         └───────────────┴─────────────────┴──────────────────┘          │
│                                    │                                    │
│  TanStack Query + Zustand (UI/Offline Queue) + React Hook Form + Zod    │
│  Client Engines: QR Gen/Scan, jsPDF Certificates, XLSX/CSV, ICS, Charts │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS / WebSockets (Firebase SDK v11)
        ┌────────────────────────────┼────────────────────────────┐
        ▼                            ▼                            ▼
┌───────────────┐          ┌──────────────────┐         ┌─────────────────┐
│ Firebase Auth │          │ Cloud Firestore  │         │ Firebase Storage│
│ Google, Email │          │ Multi-tenant DB  │         │ (Optional) +    │
│ Custom Claims │          │ Security Rules   │         │ External URLs   │
└───────────────┘          └──────────────────┘         └─────────────────┘
```

---

## 2. Four Isolated Workspaces (Single Account, Multi-Role)

A single authenticated user (`users/{uid}`) can simultaneously participate in Event A, judge Event B, organize Event C, and belong to Organization D:

1. **Public Website (`/`, `/explore`, `/events/:slug`, `/verify/:certificateId`)**
   - Unauthenticated read access ONLY to sanitized `publicEvents/{eventId}` and `certificateVerification/{verificationId}` projections. Private contact info, QR tokens, unpublished scores, and meeting links are never exposed publicly.
2. **Participant / Attendee Workspace (`/participant/*`)**
   - Default landing experience after sign-in for regular users.
   - Manages event registrations, unique human-readable Registration IDs (`OV-YYYY-NNNNNN`), private QR check-in tokens, slots, schedules, teams, submissions, certificates, grievances, and notifications.
3. **Organizer & Internal Team Workspace (`/organizer/*`)**
   - Multi-event and multi-organization management.
   - Enforces granular RBAC per event via `events/{eventId}/members/{uid}` (17 default roles + custom permission matrices covering `view`, `create`, `edit`, `delete`, `approve`, `export`, `manage`).
   - Houses the 8-step Event Creation Wizard, Registration Management, QR Check-in Scanner, Interactive Venue Map Editor, Slot & Schedule Manager, Trello Kanban Tasks, Hackathon Judging, Workshop Batches, Grievances, Certificates, Reports, and Configurable Optional Modules.
4. **Platform Super Admin Panel (`/admin/*`)**
   - Protected by Firebase Auth custom claim (`request.auth.token.superAdmin == true`) and verified both in Firestore Security Rules and route guards.
   - Manages users, organizations, event moderation/featuring, categories, global announcements, abuse reports, audit logs, and platform settings.

---

## 3. Security & Privacy Boundaries

- **Default-Deny Firestore Rules:** No wildcard `allow read, write: if true;`.
- **Public vs Private Split:**
  - `publicEvents/{eventId}` holds only public discovery metadata (never private meeting URLs, email lists, or QR secrets).
  - `events/{eventId}` holds full organizer configuration; private fields (`meetingLink`, `registrationForm`, etc.) are readable only by event staff or confirmed participants where appropriate.
  - `events/{eventId}/registrations/{registrationId}` stores `registrationId` (`OV-YYYY-NNNNNN`), status, answers, and `qrToken` (cryptographically random UUID/hex—never encoding PII inside the QR string). Only the registrant and authorized event staff can read it.
- **Transactional Concurrency Control:**
  - Registration creation uses `runTransaction` against a deterministic lock/counter document (`events/{eventId}/counters/registration` + deterministic participant registration doc ID `${eventId}_${uid}` or email hash) to prevent duplicate registrations and overbooking race conditions.
- **Immutable & Protected Fields:**
  - Users cannot set `superAdmin`, `suspended`, or `role` escalation fields on `users/{uid}`.
  - Participants cannot alter `status: "approved"`, `checkedIn`, or `slotId` directly; waitlist/approval/check-in state transitions are restricted to authorized event staff or validated transactionally.
  - Judges can only read/write `evaluations` assigned to them and cannot view or edit other judges' evaluations; participants cannot read `evaluations` or unpublished `leaderboard` data until `hackathon.resultsPublished === true`.
- **Zero Secrets in Frontend:**
  - Firebase client config keys are public identifiers protected by Security Rules and App Check/authorized domains.
  - No service account keys, SMTP passwords, or FCM server keys are ever placed in client code.

---

## 4. Storage & Media Strategy

Because Firebase Storage requires Blaze on newer projects if not already provisioned, OpenVenue implements a **Storage Adapter (`src/lib/storage.ts`)**:
1. **External HTTPS URLs (Zero-cost default):** Organizers and participants can paste any valid `https://` image/file URL (banners, logos, floor plans, receipts, certificate backgrounds) with instant preview and validation.
2. **Firebase Storage (When enabled):** Uploads to `events/{eventId}/...` or `users/{uid}/...` protected by `storage.rules` (size limits & MIME validation).
3. **Inline Optimization Fallback:** Small compressed vector/SVG assets or compact client-resized images (< 150 KB) only when explicitly permitted, preventing the legacy pitfall of storing multi-MB base64 strings in Firestore documents.

---

## 5. Offline-First PWA & Client Engines

- **PWA:** Web App Manifest + Service Worker (`public/sw.js` / Vite PWA assets) caching static shell assets safely. Never caches authenticated Firestore user data across sessions.
- **Offline Attendance Queue:** When network drops at a venue gate, authorized check-in scans queue locally in IndexedDB/Zustand per authenticated staff session and auto-sync when connectivity returns.
- **Client-Side Engines (Zero Paid APIs):**
  - **QR Generation:** `qrcode` library rendering crisp SVG/Canvas passes.
  - **Camera QR Scanner:** `html5-qrcode` / `BrowserQRCodeReader` over HTTPS / `localhost` with manual token/Reg-ID fallback.
  - **PDF Generation:** `jspdf` for QR event passes, attendance sheets, analytical reports, and custom-positioned certificates.
  - **Spreadsheet Import/Export:** `xlsx` (SheetJS) + CSV parser/exporter supporting legacy format (`Email, Dept, Name, Enrollment`) and extended format (`Name | Email | Mobile | Enrollment No | College | Department | Year | Team Name | Slot`).
  - **Calendar Export:** RFC 5545 `.ics` file generator for events and individual booked sessions.
  - **Charts:** `recharts` powered exclusively by live Firestore query aggregations.
