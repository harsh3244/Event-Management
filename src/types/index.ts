export type EventType =
  | 'hackathon'
  | 'workshop'
  | 'techfest'
  | 'college_event'
  | 'robotics'
  | 'coding'
  | 'seminar'
  | 'conference'
  | 'cultural'
  | 'sports'
  | 'other'

export type EventMode = 'offline' | 'online' | 'hybrid'
export type EventVisibility = 'public' | 'private' | 'unlisted'
export type EventStatus = 'draft' | 'published' | 'paused' | 'completed' | 'cancelled' | 'archived'
export type ApprovalMode = 'auto' | 'manual'
export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'waitlisted' | 'cancelled'

export type PermissionKey =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export'
  | 'manage'

export type PermissionMap = Record<PermissionKey, boolean>

export interface DefaultRoleDefinition {
  id: string
  name: string
  description: string
  permissions: PermissionMap
}

export interface UserProfile {
  uid: string
  email: string
  fullName: string
  photoURL?: string
  mobile?: string
  organization?: string
  department?: string
  yearOfStudy?: string
  city?: string
  state?: string
  country?: string
  skills?: string[]
  interests?: string[]
  linkedinUrl?: string
  githubUrl?: string
  portfolioUrl?: string
  onboardingCompleted?: boolean
  suspended?: boolean
  createdAt?: unknown
  updatedAt?: unknown
}

export interface Organization {
  id: string
  name: string
  slug: string
  description: string
  logoUrl?: string
  website?: string
  contactEmail: string
  contactPhone?: string
  city?: string
  ownerUid: string
  verified?: boolean
  createdAt?: unknown
  updatedAt?: unknown
}

export interface CustomField {
  id: string
  label: string
  type:
    | 'short_text'
    | 'long_text'
    | 'email'
    | 'mobile'
    | 'dropdown'
    | 'radio'
    | 'checkbox'
    | 'date'
    | 'number'
    | 'url'
    | 'file'
  required: boolean
  placeholder?: string
  options?: string[]
  validationRegex?: string
  conditionalOn?: { fieldId: string; value: string } | null
  order: number
}

export interface EventModulesConfig {
  slots: boolean
  venueMap: boolean
  hackathon: boolean
  workshop: boolean
  grievances: boolean
  certificates: boolean
  budget: boolean
  sponsors: boolean
  inventory: boolean
  foodCoupons: boolean
  accommodation: boolean
  gallery: boolean
}

export interface HackathonConfig {
  tracks: string[]
  problemStatements: Array<{
    id: string
    title: string
    track: string
    description: string
    sponsor?: string
  }>
  rules: string
  prizes: Array<{ title: string; reward: string; description?: string }>
  rounds: Array<{ id: string; name: string; deadline?: string }>
  criteria: Array<{ id: string; name: string; maxScore: number; weight: number }>
  submissionsLocked: boolean
  submissionDeadline?: string
  resultsPublished: boolean
}

export interface WorkshopConfig {
  prerequisites: string[]
  requiredSoftware: string[]
  equipmentChecklist: string[]
  resources: Array<{ id: string; title: string; url: string; type: string }>
  assignments: Array<{ id: string; title: string; description: string; dueAt?: string }>
}

export interface OpenVenueEvent {
  id: string
  slug: string
  title: string
  type: EventType
  category: string
  description: string
  bannerUrl?: string
  logoUrl?: string
  orgId?: string
  orgName: string
  ownerUid: string
  tags: string[]
  visibility: EventVisibility
  status: EventStatus
  mode: EventMode
  startAt: string
  endAt: string
  registrationOpenAt?: string
  registrationCloseAt?: string
  timezone: string
  multiDay: boolean
  venueName?: string
  address?: string
  city?: string
  state?: string
  collegeName?: string
  mapsUrl?: string
  buildingDetails?: string
  floorDetails?: string
  roomDetails?: string
  transportInfo?: string
  participationType: 'individual' | 'team' | 'both'
  minTeamSize: number
  maxTeamSize: number
  capacity: number
  waitlistEnabled: boolean
  approvalMode: ApprovalMode
  eligibility?: string
  allowedColleges?: string[]
  allowedDepartments?: string[]
  isFree: boolean
  feeAmount: number
  currency: string
  featured?: boolean
  moderatedHidden?: boolean
  registeredCount?: number
  approvedCount?: number
  waitlistCount?: number
  checkedInCount?: number
  modules: EventModulesConfig
  hackathon?: HackathonConfig
  workshop?: WorkshopConfig
  certificateTemplate?: {
    title: string
    subtitle: string
    backgroundUrl?: string
    signatureUrl?: string
    signerName?: string
    signerTitle?: string
    primaryColor: string
    requireAttendance: boolean
  }
  createdAt?: unknown
  updatedAt?: unknown
}

export interface PublicEventProjection {
  id: string
  slug: string
  title: string
  type: EventType
  category: string
  description: string
  bannerUrl?: string
  logoUrl?: string
  orgId?: string
  orgName: string
  ownerUid: string
  tags: string[]
  visibility: EventVisibility
  status: EventStatus
  mode: EventMode
  startAt: string
  endAt: string
  registrationOpenAt?: string
  registrationCloseAt?: string
  timezone: string
  venueName?: string
  city?: string
  collegeName?: string
  participationType: 'individual' | 'team' | 'both'
  eligibility?: string
  isFree: boolean
  feeAmount: number
  currency: string
  capacity: number
  registeredCount: number
  featured?: boolean
  moderatedHidden?: boolean
}

export interface RegistrationRecord {
  id: string
  registrationId: string // e.g. OV-2026-000124
  uid: string
  name: string
  email: string
  mobile?: string
  college?: string
  department?: string
  year?: string
  enrollmentNo?: string
  teamId?: string
  teamName?: string
  slotId?: string
  slotName?: string
  status: RegistrationStatus
  rejectionReason?: string
  qrToken: string
  checkedIn: boolean
  checkedInAt?: string
  checkedOutAt?: string
  answers?: Record<string, unknown>
  feePaid?: boolean
  source: 'self' | 'import' | 'walkin' | 'legacy-migration'
  createdAt?: unknown
  updatedAt?: unknown
}

export interface EventMember {
  uid: string
  email: string
  displayName: string
  roleId: string
  roleName: string
  permissions: PermissionMap
  department?: string
  location?: string
  shift?: string
  responsibilities?: string
  active: boolean
  staffCheckedIn?: boolean
  inviteId?: string
  addedAt?: unknown
}

export interface EventSlot {
  id: string
  name: string
  startAt: string
  endAt: string
  room: string
  trainerName?: string
  capacity: number
  assignedCount: number
  departments?: string[]
  allowSelfSelect?: boolean
}

export interface EventSession {
  id: string
  title: string
  day: string
  startAt: string
  endAt: string
  room: string
  track?: string
  type: 'session' | 'workshop' | 'break' | 'round' | 'talk'
  speaker?: string
  mentor?: string
  capacity?: number
  description?: string
}

export type MarkerCategory =
  | 'main_entrance'
  | 'registration_desk'
  | 'auditorium'
  | 'classroom'
  | 'workshop_hall'
  | 'hackathon_hall'
  | 'computer_lab'
  | 'food_court'
  | 'drinking_water'
  | 'washroom'
  | 'medical_room'
  | 'help_desk'
  | 'parking'
  | 'emergency_exit'
  | 'charging_point'
  | 'sponsor_stall'
  | 'rest_area'
  | 'organizer_room'

export interface VenueFloor {
  id: string
  venueId: string
  campus: string
  building: string
  name: string
  order: number
  imageUrl: string
  paths?: Array<{
    id: string
    label: string
    color: string
    points: Array<{ x: number; y: number }>
  }>
}

export interface VenueMarker {
  id: string
  floorId: string
  category: MarkerCategory
  name: string
  description?: string
  roomNumber?: string
  assignedActivity?: string
  contactPerson?: string
  instructions?: string
  x: number // percentage 0..100
  y: number // percentage 0..100
  size: number
  color?: string
}

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'blocked'

export interface EventTask {
  id: string
  title: string
  description?: string
  status: TaskStatus
  priority: 'low' | 'medium' | 'high' | 'critical'
  assignedUid?: string
  assignedName?: string
  department?: string
  deadline?: string
  subtasks?: Array<{ id: string; text: string; done: boolean }>
  comments?: Array<{ id: string; author: string; text: string; at: string }>
  order: number
}

export type GrievanceStatus =
  | 'Open'
  | 'Assigned'
  | 'In Progress'
  | 'Waiting for Response'
  | 'Resolved'
  | 'Closed'

export interface GrievanceTicket {
  id: string
  ticketNumber: string
  scope: 'participant' | 'internal'
  category: string
  subject: string
  description: string
  priority: 'Low' | 'Medium' | 'High' | 'Critical'
  status: GrievanceStatus
  createdByUid: string
  createdByName: string
  assignedDepartment?: string
  assignedUid?: string
  assignedName?: string
  attachmentUrl?: string
  escalated?: boolean
  resolutionNotes?: string
  rating?: number
  messages: Array<{
    id: string
    senderUid: string
    senderName: string
    senderRole: string
    body: string
    at: string
  }>
  createdAt?: unknown
  updatedAt?: unknown
}

export interface HackathonTeam {
  id: string
  name: string
  leaderUid: string
  inviteCode: string
  lookingForTeammates: boolean
  memberUids: string[]
  members: Array<{ uid: string; name: string; email: string; role?: string }>
  problemStatementId?: string
  track?: string
  mentorUid?: string
  shortlisted?: boolean
  round?: string
}

export interface ProjectSubmission {
  id: string
  teamId: string
  teamName: string
  projectName: string
  problemStatement?: string
  track?: string
  description: string
  techStack: string[]
  githubUrl?: string
  liveUrl?: string
  demoVideoUrl?: string
  presentationUrl?: string
  locked?: boolean
  round?: string
  history?: Array<{ at: string; by: string; note: string }>
}

export interface JudgeEvaluation {
  id: string
  judgeUid: string
  judgeName: string
  subId: string
  teamId: string
  round: string
  scores: Record<string, number>
  weightedTotal: number
  privateComment?: string
  submittedAt: string
}

export interface CertificateRecord {
  id: string
  certificateId: string
  eventId: string
  eventTitle: string
  regId: string
  uid: string
  recipientName: string
  type:
    | 'Participation'
    | 'Completion'
    | 'Winner'
    | 'Runner-up'
    | 'Volunteer'
    | 'Organizer'
    | 'Speaker'
    | 'Judge'
  issuedAt: string
  revoked: boolean
  revokedReason?: string
}
