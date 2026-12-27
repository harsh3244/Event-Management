# Changelog

## [2.0.0] — OpenVenue Firebase SaaS Platform (`feature/openvenue-firebase-platform`)

### Added
- Complete React 19 + Vite + TypeScript + Tailwind CSS + shadcn-style UI architecture.
- Multi-tenant Firebase Authentication (Google popup/redirect fallback, Email/Password, verification, password reset/change, provider linking, reauthenticated account deletion, onboarding profile).
- Public website (`/`, `/explore`, `/events/:slug`, `/verify/:certificateId`) powered by live `publicEvents` and `certificateVerification` Firestore collections.
- Independent Participant Workspace (`/participant/*`) with unique `OV-YYYY-NNNNNN` registration IDs, private QR passes, PDF pass export, `.ics` schedule export, team formation, project submissions, certificates, private grievances, and real-time notifications.
- Organizer & Internal Team Workspace (`/organizer/*`) with organization management, 8-step event creation wizard, custom registration form builder, transactional registrations + FIFO waitlist promotion, CSV/Excel import/export, camera QR attendance scanner + offline queue, 17 default roles + single-use invite links, Trello-style Kanban tasks & default checklists, interactive multi-floor venue map editor, auto/manual slot allocation, hackathon judging & tie-safe leaderboard, workshop materials, grievance desk, certificate designer & verification, Recharts analytics, and optional operations modules (budget, sponsors, inventory, food coupons, travel, gallery).
- Super Admin Panel (`/admin/*`) gated by Firebase custom claims (`superAdmin: true`).
- Strict deny-by-default `firestore.rules`, `firestore.indexes.json`, `storage.rules`, `firebase.json`, PWA manifest & service worker, Vitest unit tests, and Firebase Emulator security rules tests.
- Non-destructive legacy migration script (`scripts/migrate-legacy-data.mjs`) and Super Admin setup script (`scripts/set-super-admin.mjs`).

### Removed
- Removed Node.js/SQLite prototype server, Cloudflare Worker/D1/R2 demo layers, ChatGPT authentication dependency, and GitHub Pages redirector.
- Removed hardcoded administrator email dictionaries and wildcard `allow read, write: if true;` Firestore rules.
