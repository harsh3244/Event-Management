# OpenVenue — Project Plan

**Brand:** OpenVenue — *"One platform. Every event."*  
**Author:** Harshvardhan Hajgude  
**License:** MIT (Open Source | Free to Use)  
**Target Firebase Project:** `event-management-211a0`  
**Git Branch:** `feature/openvenue-firebase-platform`

---

## 1. Executive Summary & Origin

This repository originated as the **Techfest, IIT Bombay Robotics Workshop Event Management System** for Government Polytechnic Mumbai (historical Firebase commit `23fc4d6ab1576b7a9794bcf56e98e71661aff54b`). Subsequently, `main` introduced a Node/SQLite/Cloudflare Worker/ChatGPT-Sites prototype (`openvenue`).

This project converts the repository into **OpenVenue**: a universal, free, open-source, multi-tenant, Firebase-native SaaS event management platform supporting Hackathons, Workshops, Technical Festivals, College Events, Robotics & Coding Competitions, Seminars, Conferences, Cultural, Sports, Online, Offline, and Hybrid events—without any separately managed Node.js/Express server, ChatGPT Sites redirect, or hardcoded credentials.

---

## 2. Legacy Repository & Firebase Audit (`23fc4d6ab1576b7a9794bcf56e98e71661aff54b`)

### Existing Firebase Project Configuration
- **Project ID:** `event-management-211a0`
- **Auth Domain:** `event-management-211a0.firebaseapp.com`
- **Storage Bucket:** `event-management-211a0.firebasestorage.app`
- **Messaging Sender ID:** `1069146170650`

### Legacy Modules Inspected
1. **`scripts/firebase-config.js` & `scripts/auth.js`**:
   - Google Sign-In via Firebase Auth, synced to `users/{email}`.
   - Hardcoded `DEFAULT_ROLES` email dictionary and insecure client-side role checks. **Replaced** with UID-keyed `users/{uid}`, RBAC per organization/event (`events/{eventId}/members/{uid}`), invite tokens (`invites/{inviteId}`), and Firebase Custom Claims (`superAdmin`) for platform-level admin.
2. **`firebase/firestore.rules`**:
   - Contained `allow read, write: if true` on `users`, `students`, `student_grievances`, `team_grievances`, `grievances`, `checklists`, `photos`, and hardcoded emails in `isSlotManager()`. **Replaced** with strict deny-by-default multi-tenant rules.
3. **Legacy Collections**:
   - `students` (name, email, department, enrollmentNo, present, updatedAt) -> Migrates safely to `events/{legacyEventId}/registrations/{regId}` + `attendance`.
   - `slotAssignments` (hashed email key, slot, name, department, enrollmentNo) -> Migrates to `events/{legacyEventId}/slots/{slotId}` and registration `slotId`/`slotName`.
   - `student_grievances` & `grievances` -> Migrates to `events/{legacyEventId}/grievances/{ticketId}` (`scope: "participant"`).
   - `team_grievances` -> Migrates to `events/{legacyEventId}/grievances/{ticketId}` (`scope: "internal"`).
   - `checklists` (`timeline_milestones`) -> Migrates to `events/{legacyEventId}/checklists/{checklistId}` & `tasks`.
   - `photos` (base64 data URLs) -> Migrates to `events/{legacyEventId}/gallery/{itemId}` (preferring URLs/Storage rather than large base64 strings).
4. **Legacy Venue Maps (`assets/images/gfmap.png`, `ffmap.png`)**:
   - Preserved as optional static assets / importable into the new interactive multi-campus, multi-building, multi-floor map editor.

---

## 3. Phased Delivery Roadmap

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1** | Repository analysis, Firebase audit, architecture, database schema, migration plan, testing plan | Completed |
| **Phase 2** | Vite + React + TS + Tailwind + shadcn-style UI kit, design system (light/dark), Firebase SDK, Auth (Google + Email/Password + verification + recovery + onboarding), Firestore/Storage Rules & Emulator config | In Progress |
| **Phase 3** | Public Website (`/`, `/explore`, `/events/:slug`), live Firestore queries, Participant Dashboard (`/participant/*`), Workspace Switcher | Pending |
| **Phase 4** | Organization Management & 8-Step Event Creation Wizard (`/organizer/create-event`, drafts, custom form builder, publish) | Pending |
| **Phase 5** | Registration Management (approvals, waitlist promotion, transactions, CSV/Excel import/export), QR Passes (`OV-YYYY-NNNNNN` + private token), Camera QR Scanner & Attendance | Pending |
| **Phase 6** | Internal Team Management (17 default roles + custom RBAC matrix, invite links, shifts, internal comms) & Trello-style Task/Checklist Kanban Board | Pending |
| **Phase 7** | Interactive Venue Maps (multi-campus/building/floor, drag/resize markers, zoom/pan, drawn paths) & Slot Allocation + Multi-day Scheduling + ICS export | Pending |
| **Phase 8** | Hackathon Management (problem statements, tracks, teams, invite codes, submissions, lock, weighted multi-judge scoring, leaderboard) | Pending |
| **Phase 9** | Workshop Management (batches, trainers, prerequisites, resources, assignments) & Helpdesk / Grievance Management (participant + internal) & Real-time Announcements | Pending |
| **Phase 10** | Certificate Management (designer, PDF download, unique ID, QR verification `/verify/:certId`, revocation), Feedback, Notifications Center (FCM optional), Reports & Analytics (Recharts + CSV/Excel/PDF) | Pending |
| **Phase 11** | Optional Per-Event Modules: Budget & Expenses, Sponsorships, Inventory/Equipment, Food Coupons (QR redemption), Accommodation & Transport, Event Gallery | Pending |
| **Phase 12** | Super Admin Panel (`/admin/*`), PWA manifest & service worker, offline attendance queue, accessibility & performance audit, Emulator Security Rules tests | Pending |
| **Phase 13** | Production `npm run build`, lint, typecheck, Vitest + Emulator + E2E verification, GitHub Pages / Firebase Hosting deployment configs, docs & CHANGELOG | Pending |

---

## 4. Free-Tier Compatibility & Infrastructure Notes

- **Core Architecture (Firebase Spark Free Tier):** Works 100% on Firebase Authentication + Cloud Firestore + Firebase Hosting without any Node.js/Express backend or paid APIs.
- **Image / File Storage:** Supports Firebase Storage (`storage.rules` included) when enabled on the project, AND seamlessly supports externally hosted image URLs (plus safe compressed thumbnails where permitted) when Storage is not enabled.
- **Features Requiring Blaze / Trusted Admin SDK (Documented with Free-Tier Fallbacks):**
  1. **Super Admin Custom Claims (`superAdmin: true`):** Assigned via an Admin SDK bootstrap script (`scripts/set-super-admin.mjs`) run locally by the project owner with a service account—never exposed in frontend code or self-assigned in Firestore.
  2. **Push Notifications (FCM) & Transactional Emails:** Frontend supports real-time in-app Firestore notifications + optional FCM client token registration when `VITE_FIREBASE_VAPID_KEY` is configured; server-side FCM broadcast / SMTP email requires Cloud Functions (Blaze) or an external webhook. WhatsApp sharing uses `https://wa.me/?text=...` user-initiated links.
  3. **Server-Side Scheduled Reminders:** Handled client-side via due-date notification triggers and `.ics` calendar exports on the free tier.
