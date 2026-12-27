# OpenVenue — Firestore Database Schema & Migration Plan

## 1. Multi-Tenant Collection Hierarchy

All timestamps use Firestore `serverTimestamp()` (`createdAt`, `updatedAt`) with `createdBy` and `updatedBy` UIDs where applicable.

### Top-Level Collections

| Path | Purpose | Access Pattern |
| :--- | :--- | :--- |
| `users/{uid}` | Account profile, onboarding data, preferences, `onboardingCompleted`, `suspended` (admin-only) | Owner read/write (safe fields); Super Admin read/moderate |
| `users/{uid}/notifications/{notificationId}` | Real-time personal notification feed (`read`, `type`, `eventId`, `deepLink`) | Owner read/update(`read`)/delete; Staff/System create |
| `users/{uid}/bookmarks/{eventId}` | Saved/bookmarked events | Owner full access |
| `organizations/{orgId}` | Organizer entity (`name`, `slug`, `logoUrl`, `description`, `website`, `contactEmail`, `ownerUid`) | Public read; Org Owner/Admin write |
| `organizations/{orgId}/members/{uid}` | Org-level membership (`role`: `owner` \| `admin` \| `member`, `joinedAt`) | Org members read; Org Owner/Admin manage |
| `publicEvents/{eventId}` | Sanitized public discovery projection (`slug`, `title`, `type`, `category`, `mode`, `status`, `visibility`, `startAt`, `endAt`, `city`, `venueName`, `collegeName`, `isFree`, `feeAmount`, `featured`, `bannerUrl`, `registeredCount`, `capacity`, `orgId`, `orgName`, `tags`) | Public read when `visibility == 'public'` & `status != 'draft'` & `!moderatedHidden`; Event Owner/Manager write |
| `events/{eventId}` | Full event configuration, 8-step wizard data, modules config, hackathon/workshop settings, private `meetingLink` | Event staff read; Confirmed registrants read safe fields; Owner/Manager write |
| `invites/{inviteId}` | Single-use/expiring secure staff invitation tokens (`eventId`, `orgId`, `roleId`, `roleName`, `permissions`, `email`, `expiresAt`, `usedBy`, `usedAt`, `revoked`) | Event Owner/Manager create/revoke; Recipient read by exact ID & claim |
| `certificateVerification/{verificationId}` | Public verification projection (`certificateId`, `eventId`, `eventTitle`, `recipientName`, `type`, `issuedAt`, `revoked`, `revokedReason`) | Public `get` by ID (no unbounded `list`); Event Staff create/revoke |
| `platformSettings/{settingId}` | Global categories, featured event IDs, organizer approval mode, global announcements, maintenance flags | Public read (`general`/`categories`); Super Admin write |
| `abuseReports/{reportId}` | User-submitted event/content abuse reports | Authenticated create; Super Admin read/resolve |
| `platformAuditLogs/{logId}` | Platform-wide super-admin & critical lifecycle audit trail | Super Admin read; Server/Admin append |

---

### Event Subcollections (`events/{eventId}/...`)

| Subcollection | Document ID | Key Fields |
| :--- | :--- | :--- |
| `counters/registration` | `registration` | `nextSeq` (for `OV-YYYY-NNNNNN`), `approvedCount`, `waitlistCount`, `checkedInCount`, `capacity` |
| `members/{uid}` | `{uid}` | `uid`, `email`, `displayName`, `roleId`, `roleName`, `permissions` (`{view,create,edit,delete,approve,export,manage}`), `department`, `location`, `shift`, `active`, `addedAt` |
| `customRoles/{roleId}` | `{roleId}` | `name`, `description`, `permissions` |
| `registrations/{regId}` | Deterministic `${uid}` or `walkin_${hash}` | `registrationId` (`OV-2026-000124`), `uid`, `name`, `email`, `mobile`, `college`, `department`, `year`, `enrollmentNo`, `teamId`, `teamName`, `slotId`, `slotName`, `status` (`pending` \| `approved` \| `rejected` \| `waitlisted` \| `cancelled`), `rejectionReason`, `qrToken`, `checkedIn`, `checkedInAt`, `checkedOutAt`, `answers`, `feePaid`, `source` (`self` \| `import` \| `walkin`) |
| `qrTokens/{qrToken}` | Random 32-char token | `regId`, `uid`, `registrationId`, `active` (enables instant scan lookup without exposing list of all registrations) |
| `registrationForms/{formId}` | `default` | `fields[]` (`id`, `label`, `type`, `required`, `options`, `validation`, `conditionalOn`, `order`) |
| `sessions/{sessionId}` | Auto/UUID | `title`, `day`, `startAt`, `endAt`, `room`, `track`, `type` (`session` \| `workshop` \| `break` \| `round` \| `talk`), `speaker`, `mentor`, `capacity`, `bookedCount`, `resources[]` |
| `slots/{slotId}` | Auto/UUID | `name`, `startAt`, `endAt`, `room`, `trainerName`, `capacity`, `assignedCount`, `departments[]`, `allowSelfSelect` |
| `attendance/{attendanceId}` | Auto/UUID | `regId`, `uid`, `registrationId`, `sessionId`, `day`, `staffUid`, `action` (`checkin` \| `checkout` \| `reverse`), `note`, `timestamp`, `offlineSynced` |
| `teams/{teamId}` | Auto/UUID | `name`, `leaderUid`, `inviteCode`, `lookingForTeammates`, `memberUids[]`, `members[]`, `problemStatementId`, `track`, `mentorUid`, `shortlisted`, `round` |
| `tasks/{taskId}` | Auto/UUID | `title`, `description`, `status` (`todo` \| `in_progress` \| `review` \| `done` \| `blocked`), `priority`, `assignedUid`, `assignedName`, `department`, `deadline`, `subtasks[]`, `comments[]`, `order` |
| `checklists/{checklistId}` | Auto/UUID | `title`, `templateType`, `items[]` (`id`, `text`, `done`, `assignee`) |
| `announcements/{annId}` | Auto/UUID | `title`, `body`, `audience` (`all` \| `participants` \| `staff`), `pinned`, `createdBy`, `createdAt` |
| `grievances/{ticketId}` | Auto/UUID | `ticketNumber`, `scope` (`participant` \| `internal`), `category`, `subject`, `description`, `priority`, `status`, `createdByUid`, `assignedUid`, `assignedDepartment`, `messages[]`, `resolutionNotes`, `rating`, `escalated` |
| `venues/{venueId}` | Auto/UUID | `campus`, `building`, `address`, `mapsUrl` |
| `floors/{floorId}` | Auto/UUID | `venueId`, `name`, `order`, `imageUrl`, `width`, `height`, `paths[]` |
| `markers/{markerId}` | Auto/UUID | `floorId`, `category`, `name`, `description`, `roomNumber`, `assignedActivity`, `contactPerson`, `instructions`, `x`, `y`, `size`, `color` |
| `submissions/{subId}` | `{teamId}` | `teamId`, `teamName`, `projectName`, `problemStatement`, `track`, `description`, `techStack[]`, `githubUrl`, `liveUrl`, `demoVideoUrl`, `presentationUrl`, `locked`, `round`, `history[]` |
| `evaluations/{evalId}` | `${judgeUid}_${subId}_${round}` | `judgeUid`, `judgeName`, `subId`, `teamId`, `round`, `scores` (criteria map), `weightedTotal`, `privateComment`, `submittedAt` |
| `feedback/{feedbackId}` | `${uid}` | `uid`, `rating`, `comments`, `workshopBatchId`, `submittedAt` |
| `certificates/{certId}` | `CERT-...` | `certificateId`, `regId`, `uid`, `recipientName`, `type`, `templateConfig`, `issuedAt`, `revoked`, `revokedReason` |
| `expenses/{expenseId}` | Auto/UUID | `title`, `category`, `estimatedAmount`, `actualAmount`, `status` (`planned` \| `approved` \| `paid`), `receiptUrl` |
| `sponsors/{sponsorId}` | Auto/UUID | `name`, `tier`, `logoUrl`, `commitmentAmount`, `deliverables`, `website` |
| `inventory/{itemId}` | Auto/UUID | `name`, `category`, `totalQty`, `issuedQty`, `damagedQty`, `assignedTo`, `history[]` |
| `coupons/{couponId}` | Auto/UUID | `regId`, `uid`, `mealType` (`breakfast` \| `lunch` \| `dinner`), `day`, `redeemed`, `redeemedAt`, `redeemedBy` |
| `travel/{recordId}` | Auto/UUID | `uid`, `regId`, `pickupPoint`, `arrivalAt`, `roomAllocation`, `hostelBlock`, `notes` |
| `gallery/{itemId}` | Auto/UUID | `album`, `category`, `mediaType` (`photo` \| `video`), `url`, `caption`, `visibility` (`public` \| `participants`), `moderated` |
| `auditLogs/{logId}` | Auto/UUID | `actorUid`, `actorName`, `action`, `targetType`, `targetId`, `details`, `timestamp` |

---

## 2. Composite Indexes (`firestore.indexes.json`)

Key composite indexes defined in `firestore.indexes.json`:
1. `publicEvents`: `(status ASC, startAt ASC)`, `(category ASC, status ASC, startAt ASC)`, `(mode ASC, status ASC, startAt ASC)`, `(featured DESC, startAt ASC)`.
2. `registrations`: `(status ASC, createdAt DESC)`, `(department ASC, status ASC)`, `(slotId ASC, status ASC)`.
3. `grievances`: `(scope ASC, status ASC, createdAt DESC)`, `(createdByUid ASC, createdAt DESC)`.
4. `tasks`: `(status ASC, order ASC)`, `(assignedUid ASC, status ASC)`.
5. `evaluations`: `(round ASC, subId ASC)`.

---

## 3. Safe Migration Plan for Existing Production Data (`event-management-211a0`)

**Zero-Destructive-Write Guarantee:** Legacy collections (`users`, `students`, `slotAssignments`, `student_grievances`, `team_grievances`, `grievances`, `checklists`, `photos`) are **NEVER deleted or overwritten** during migration.

### Migration Strategy
1. **Create a Legacy Event Container:**
   - Create `events/techfest-iitb-gpm-2026` (plus `publicEvents/techfest-iitb-gpm-2026`) representing the historical **Techfest IIT Bombay Robotics Workshop at Government Polytechnic Mumbai**.
2. **Idempotent Migration Script (`scripts/migrate-legacy-data.mjs`) + Admin UI Wizard (`/admin/settings`):**
   - **Step A (`students` + `slotAssignments` -> `registrations` + `slots` + `attendance`):**
     - Create `Slot 1` and `Slot 2` under `events/techfest-iitb-gpm-2026/slots/`.
     - For each doc in legacy `students`: create/upsert a deterministic registration doc `legacy_${docId}` with `registrationId: OV-2026-LXXXX`, `name`, `email`, `department`, `enrollmentNo`, `status: "approved"`, `checkedIn: Boolean(present)`, `source: "legacy-migration"`, plus a `qrTokens/{token}` entry.
     - Match `slotAssignments` by normalized `email` or SHA-256 `emailKey` to populate `slotId` and `slotName`.
   - **Step B (`student_grievances` & `grievances` -> `grievances` scope `participant`):**
     - Preserve original `category`, `studentInfo`, `location`, `description`, `status`, and `timestamp` with `legacyId` metadata.
   - **Step C (`team_grievances` -> `grievances` scope `internal`):**
     - Map `assignedTo`, `priority`, `description`, `status` into internal tickets.
   - **Step D (`checklists/timeline_milestones` -> `checklists`):**
     - Copy milestone items into `events/techfest-iitb-gpm-2026/checklists/legacy-milestones`.
   - **Step E (`photos` -> `gallery`):**
     - Migrate `caption`, `category`, `timestamp`, and media reference (`photoURL` moved to Storage or flagged if legacy base64 exceeds threshold).
   - **Step F (`users` keyed by email):**
     - Legacy `users/{email}` documents are NOT blindly promoted. When a former team member signs into OpenVenue with Google/Email matching `users/{uid}`, an admin can invite them cleanly via `invites/{inviteId}` or an explicit Admin SDK migration script maps verified email accounts to UID-keyed `events/{eventId}/members/{uid}`.
3. **Dry-Run Mode:** `node scripts/migrate-legacy-data.mjs --dry-run` prints counts and sample transformations without writing anything.
