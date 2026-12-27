import type { DefaultRoleDefinition, EventMember, PermissionKey, PermissionMap } from '@/types'

const allTrue: PermissionMap = {
  view: true,
  create: true,
  edit: true,
  delete: true,
  approve: true,
  export: true,
  manage: true,
}

const perm = (overrides: Partial<PermissionMap>): PermissionMap => ({
  view: true,
  create: false,
  edit: false,
  delete: false,
  approve: false,
  export: false,
  manage: false,
  ...overrides,
})

export const DEFAULT_EVENT_ROLES: DefaultRoleDefinition[] = [
  {
    id: 'owner',
    name: 'Event Owner',
    description: 'Full control over event lifecycle, settings, team permissions, and deletion.',
    permissions: allTrue,
  },
  {
    id: 'co_organizer',
    name: 'Co-organizer',
    description: 'Full operational and management permissions alongside the owner.',
    permissions: allTrue,
  },
  {
    id: 'event_manager',
    name: 'Event Manager',
    description: 'Manages event setup, schedules, slots, tasks, teams, and approvals.',
    permissions: perm({ create: true, edit: true, approve: true, export: true, manage: true }),
  },
  {
    id: 'registration_manager',
    name: 'Registration Manager',
    description: 'Reviews, imports, approves, rejects, and exports participant registrations.',
    permissions: perm({ create: true, edit: true, approve: true, export: true }),
  },
  {
    id: 'attendance_coordinator',
    name: 'Attendance Coordinator',
    description: 'Scans QR passes, checks in/out attendees, and exports attendance logs.',
    permissions: perm({ create: true, edit: true, approve: true, export: true }),
  },
  {
    id: 'volunteer',
    name: 'Volunteer',
    description: 'Assists with tasks, check-in desk, and event-day operations.',
    permissions: perm({ create: true, edit: false }),
  },
  {
    id: 'technical_team',
    name: 'Technical Team',
    description: 'Manages technical infrastructure, equipment, and workshop setup.',
    permissions: perm({ create: true, edit: true }),
  },
  {
    id: 'logistics_team',
    name: 'Logistics Team',
    description: 'Handles venue maps, inventory, equipment, and transport.',
    permissions: perm({ create: true, edit: true }),
  },
  {
    id: 'marketing_team',
    name: 'Marketing Team',
    description: 'Manages announcements, promotions, and public communications.',
    permissions: perm({ create: true, edit: true }),
  },
  {
    id: 'media_team',
    name: 'Media Team',
    description: 'Curates event gallery albums, photos, and media highlights.',
    permissions: perm({ create: true, edit: true }),
  },
  {
    id: 'hospitality_team',
    name: 'Hospitality Team',
    description: 'Coordinates food coupons, accommodation, and guest travel.',
    permissions: perm({ create: true, edit: true, approve: true }),
  },
  {
    id: 'finance_team',
    name: 'Finance Team',
    description: 'Tracks budget estimates, expenses, receipts, and sponsorships.',
    permissions: perm({ create: true, edit: true, approve: true, export: true }),
  },
  {
    id: 'helpdesk_coordinator',
    name: 'Helpdesk Coordinator',
    description: 'Responds to participant inquiries and venue navigation help.',
    permissions: perm({ create: true, edit: true }),
  },
  {
    id: 'grievance_officer',
    name: 'Grievance Officer',
    description: 'Resolves participant and internal grievances and escalations.',
    permissions: perm({ create: true, edit: true, approve: true }),
  },
  {
    id: 'judge',
    name: 'Judge',
    description: 'Reviews assigned hackathon submissions and records private scores.',
    permissions: perm({ create: true, edit: true }),
  },
  {
    id: 'mentor',
    name: 'Mentor',
    description: 'Guides participant teams and tracks mentoring sessions.',
    permissions: perm({ create: true }),
  },
  {
    id: 'speaker',
    name: 'Speaker',
    description: 'Views assigned sessions and speaker resources.',
    permissions: perm({}),
  },
]

export function getRoleDefinition(roleId: string): DefaultRoleDefinition {
  return (
    DEFAULT_EVENT_ROLES.find((r) => r.id === roleId) ?? {
      id: roleId,
      name: roleId,
      description: 'Custom role',
      permissions: perm({}),
    }
  )
}

export function hasEventPermission(
  member: EventMember | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!member || !member.active) return false
  if (member.roleId === 'owner' || member.roleId === 'co_organizer') return true
  return Boolean(member.permissions?.[permission])
}

export const EVENT_TYPE_LABELS: Record<string, string> = {
  hackathon: 'Hackathon',
  workshop: 'Workshop',
  techfest: 'Technical Festival',
  college_event: 'College Event',
  robotics: 'Robotics Competition',
  coding: 'Coding Competition',
  seminar: 'Seminar',
  conference: 'Conference',
  cultural: 'Cultural Event',
  sports: 'Sports Event',
  other: 'Community Event',
}

export const EVENT_CATEGORIES = [
  'Robotics & Hardware',
  'AI & Machine Learning',
  'Web & Mobile Dev',
  'Cybersecurity',
  'Design & Product',
  'Data Science',
  'Entrepreneurship',
  'Cultural & Arts',
  'Sports & Esports',
  'Academic & Research',
  'General',
]
