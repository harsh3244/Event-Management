import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

export function generateSecureToken(length = 24): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => chars[byte % chars.length]).join('')
}

export function formatRegistrationId(seq: number, year = new Date().getFullYear()): string {
  return `OV-${year}-${String(seq).padStart(6, '0')}`
}

export function formatCertificateId(seqOrCode: string | number, year = new Date().getFullYear()): string {
  const suffix =
    typeof seqOrCode === 'number' ? String(seqOrCode).padStart(6, '0') : seqOrCode.toUpperCase()
  return `OV-CERT-${year}-${suffix}`
}

export function formatDateTime(value?: string | null, timezone?: string): string {
  if (!value) return 'TBA'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  try {
    return new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone || undefined,
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

export function formatDateShort(value?: string | null): string {
  if (!value) return 'TBA'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function isValidHttpsUrl(url?: string): boolean {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url) || /[\\\s]/.test(url)) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

export function safeExternalUrl(url?: string | null): string | undefined {
  return url && isValidHttpsUrl(url) ? url : undefined
}

const SAFE_RASTER_DATA_URL = /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/

export function safeImageUrl(url?: string | null): string | undefined {
  if (typeof url !== 'string') return undefined
  const trimmed = url.trim()
  if (isValidHttpsUrl(trimmed)) return trimmed
  if (SAFE_RASTER_DATA_URL.test(trimmed)) return trimmed
  return undefined
}

export function safeAppPath(value?: string | null): string {
  const fallback = '/participant/dashboard'
  if (typeof value !== 'string' || !/^\/(?!\/)/.test(value) ||
      /[\\\s]|%(?:2f|5c|0d|0a)/i.test(value.split(/[?#]/)[0])) return fallback
  try {
    const base = 'https://app.invalid'
    const parsed = new URL(value, base)
    if (parsed.origin !== base || parsed.pathname.startsWith('//')) return fallback
    return parsed.pathname + parsed.search + parsed.hash
  } catch {
    return fallback
  }
}

export function appOrigin(): string {
  return window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, '')
}

export function generateIcsContent(params: {
  uid: string
  title: string
  description?: string
  location?: string
  startAt: string
  endAt: string
}): string {
  const toIcsDate = (iso: string) => {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  }
  const escapeIcs = (str = '') =>
    str.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')

  const start = toIcsDate(params.startAt)
  const end = toIcsDate(params.endAt || params.startAt)
  const now = toIcsDate(new Date().toISOString())

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OpenVenue//Event Management//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(params.uid)}@openvenue.app`,
    `DTSTAMP:${now}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcs(params.title)}`,
    `DESCRIPTION:${escapeIcs(params.description || '')}`,
    `LOCATION:${escapeIcs(params.location || 'TBA')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
