# OpenVenue — Testing & Verification Strategy

## 1. Automated Test Stack
- **Unit & Integration Tests:** Vitest (`vitest`) + Testing Library (`@testing-library/react`) testing registration ID formatting, QR token generation, CSV/Excel parsing & validation, RBAC permission resolution, slot conflict detection, weighted hackathon scoring & tie handling, ICS calendar generation, and certificate verification logic.
- **Firebase Security Rules Tests:** `@firebase/rules-unit-testing` executed against the Firebase Emulator Suite (`firebase emulators:exec`) verifying:
  - Unauthenticated users can only read published `publicEvents` and specific `certificateVerification/{id}` documents—never private registrations, private emails, `invites` lists, or unpublished scores.
  - Participants cannot escalate roles, approve their own registrations, alter attendance, or view other participants' private grievances/QR tokens.
  - Judges can only write their own `evaluations` and cannot read/modify other judges' scores.
  - Cross-event isolation: staff of Event A have zero write/staff access on Event B.
  - Role revocation: removed members immediately lose access.
  - Super Admin protection: client writes cannot set `superAdmin` or `suspended`.
- **Typecheck, Lint & Build:**
  - `npm run typecheck` (`tsc --noEmit`)
  - `npm run lint` (`eslint`)
  - `npm run test` (`vitest run`)
  - `npm run build` (`vite build`)

---

## 2. Mandatory End-to-End Acceptance Workflow

All 21 acceptance steps must pass against Firebase Auth + Firestore (Emulator / live project):
1. New user signs up using Firebase Authentication (Email/Password or Google).
2. User completes onboarding profile (`users/{uid}`).
3. User opens Organizer Workspace (`/organizer/dashboard`).
4. Organizer creates a **Robotics Workshop** event via the 8-step wizard.
5. Organizer configures capacity and custom registration fields.
6. Organizer creates two workshop slots (`Slot 1`, `Slot 2`).
7. Organizer configures a venue map with floor plan and markers.
8. Organizer invites an Attendance Coordinator via single-use invite link.
9. Organizer publishes the event (`publicEvents/{eventId}` synced).
10. Second user discovers the event publicly on `/explore` and `/events/:slug`.
11. Second user signs in and registers (receives `OV-YYYY-NNNNNN` + private QR token).
12. Participant views unique QR pass in `/participant/tickets`.
13. Organizer allocates participant to a workshop slot.
14. Participant sees allotted slot on `/participant/dashboard` & `/participant/schedule`.
15. Attendance Coordinator scans QR / checks in participant on `/organizer/events/:eventId/attendance`.
16. Organizer sees live updated attendance statistics on Overview & Reports.
17. Participant submits workshop feedback.
18. Organizer issues a completion/participation certificate.
19. Participant downloads certificate PDF.
20. Third party verifies certificate publicly at `/verify/:certificateId`.
21. Organizer exports final attendance report (CSV/Excel/PDF).

---

## 3. Edge-Case Verification Matrix
- Duplicate registration prevention (same UID / email per event).
- Concurrent registration for the final available seat (Firestore transaction).
- Waitlist placement and automatic FIFO promotion on cancellation or capacity increase.
- Unauthorized route & Firestore access denial.
- Cross-event data isolation.
- Invalid QR code & duplicate scan rejection.
- Expired or revoked invitation rejection.
- Password recovery flow.
- Page refresh state persistence (`onAuthStateChanged` + Firestore).
- Mobile responsive navigation (bottom bar & drawer).
- Offline/network failure resilience & pending attendance queue.
- Hackathon submission lock after deadline & judge scoring restrictions.
- Certificate revocation reflected immediately on `/verify/:certificateId`.
