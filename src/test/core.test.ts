import { describe, expect, it } from 'vitest'
import {
  formatCertificateId,
  formatRegistrationId,
  generateIcsContent,
  generateSecureToken,
  isValidHttpsUrl,
  safeAppPath,
  safeExternalUrl,
  safeImageUrl,
  slugify,
} from '@/lib/utils'
import { decodeCheckInPayload, encodeCheckInPayload } from '@/lib/qr'
import { parsePastedRegistrationRows, sanitizeSpreadsheetCell } from '@/lib/csv'
import { DEFAULT_EVENT_ROLES, getRoleDefinition, hasEventPermission } from '@/lib/roles'
import type { EventMember } from '@/types'

describe('OpenVenue Core Utilities', () => {
  it('formats human-readable registration and certificate IDs', () => {
    expect(formatRegistrationId(124, 2026)).toBe('OV-2026-000124')
    expect(formatCertificateId('ab12cd', 2026)).toBe('OV-CERT-2026-AB12CD')
  })

  it('generates clean URL slugs and unpredictable QR tokens', () => {
    expect(slugify('Techfest IIT Bombay: Robotics Workshop 2026!')).toBe(
      'techfest-iit-bombay-robotics-workshop-2026',
    )
    const t1 = generateSecureToken(24)
    const t2 = generateSecureToken(24)
    expect(t1).toHaveLength(24)
    expect(t1).not.toBe(t2)
  })

  it('encodes and decodes QR payloads without exposing participant PII', () => {
    const token = 'secretToken998877'
    const encoded = encodeCheckInPayload('evt_123', token)
    expect(encoded).not.toContain('@')
    expect(encoded).not.toContain('phone')
    const decoded = decodeCheckInPayload(encoded)
    expect(decoded).toEqual({ eventId: 'evt_123', qrToken: token })
  })

  it('generates valid RFC 5545 ICS calendar content', () => {
    const ics = generateIcsContent({
      uid: 'evt_1',
      title: 'Robotics Workshop',
      description: 'Hands-on session',
      location: 'GPM Lab 101',
      startAt: '2026-09-07T09:00:00.000Z',
      endAt: '2026-09-07T13:00:00.000Z',
    })
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('SUMMARY:Robotics Workshop')
    expect(ics).toContain('END:VCALENDAR')
  })

  it('validates HTTPS/HTTP URLs safely', () => {
    expect(isValidHttpsUrl('https://github.com/harsh3244/Event-Management')).toBe(true)
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false)
  })
})

describe('Spreadsheet & Legacy Roster Import Parser', () => {
  it('parses both full 9-column rows and legacy 4-column rows with validation', () => {
    const input = [
      'Aarav Sharma | aarav@college.edu | 9876543210 | ENR101 | GPM | AIML | TY | Team Alpha | Slot 1',
      'student@gpm.ac.in, CO, Priya Patil, 24001122',
      'Missing Email | not-an-email',
    ].join('\n')

    const parsed = parsePastedRegistrationRows(input)
    expect(parsed).toHaveLength(3)

    expect(parsed[0].name).toBe('Aarav Sharma')
    expect(parsed[0].email).toBe('aarav@college.edu')
    expect(parsed[0].slotName).toBe('Slot 1')
    expect(parsed[0].errors).toHaveLength(0)

    expect(parsed[1].email).toBe('student@gpm.ac.in')
    expect(parsed[1].department).toBe('CO')
    expect(parsed[1].name).toBe('Priya Patil')
    expect(parsed[1].errors).toHaveLength(0)

    expect(parsed[2].errors).toContain('Invalid email')
  })

  it('neutralizes CSV/Excel formula injection payloads on export', () => {
    expect(sanitizeSpreadsheetCell('=CMD|"/C calc"!A0')).toBe('\'=CMD|"/C calc"!A0')
    expect(sanitizeSpreadsheetCell('+1234')).toBe("'+1234")
    expect(sanitizeSpreadsheetCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)")
    expect(sanitizeSpreadsheetCell('Normal Name')).toBe('Normal Name')
  })
})

describe('RBAC Role & Permission Resolution', () => {
  it('provides all 17 default event roles', () => {
    expect(DEFAULT_EVENT_ROLES).toHaveLength(17)
  })

  it('enforces granular permissions and active status', () => {
    const coordDef = getRoleDefinition('attendance_coordinator')
    const member: EventMember = {
      uid: 'u_1',
      email: 'coord@college.edu',
      displayName: 'Coord',
      roleId: coordDef.id,
      roleName: coordDef.name,
      permissions: coordDef.permissions,
      active: true,
    }
    expect(hasEventPermission(member, 'approve')).toBe(true)
    expect(hasEventPermission(member, 'manage')).toBe(false)
    expect(hasEventPermission({ ...member, active: false }, 'approve')).toBe(false)
  })
})

describe('untrusted navigation', () => {
  it('keeps local routes and rejects redirects outside the app', () => {
    expect(safeAppPath('/events/robotics/register?team=one')).toBe('/events/robotics/register?team=one')
    for (const value of ['//evil.test', '/\\evil.test', '/%2fevil.test', 'https://evil.test', '/..//evil.test', 'javascript:alert(1)']) {
      expect(safeAppPath(value)).toBe('/participant/dashboard')
    }
  })

  it('only links to HTTPS destinations without embedded credentials', () => {
    expect(safeExternalUrl('https://meet.example.org/room')).toBe('https://meet.example.org/room')
    for (const value of ['data:text/html,test', 'http://example.org', 'https://trusted.org@evil.test', 'javascript:alert(1)']) {
      expect(safeExternalUrl(value)).toBeUndefined()
    }
  })

  it('sanitizes image URLs to HTTPS or safe raster base64 only', () => {
    expect(safeImageUrl('https://cdn.example.org/banner.png')).toBe('https://cdn.example.org/banner.png')
    expect(safeImageUrl('data:image/jpeg;base64,AQID')).toBe('data:image/jpeg;base64,AQID')
    expect(safeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeUndefined()
    expect(safeImageUrl('http://insecure.example.org/pixel.gif')).toBeUndefined()
    expect(safeImageUrl('javascript:alert(1)')).toBeUndefined()
  })
})
