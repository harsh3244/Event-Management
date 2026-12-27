import QRCode from 'qrcode'

export async function generateQrDataUrl(value: string, size = 256): Promise<string> {
  return QRCode.toDataURL(value, {
    width: size,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  })
}

export function encodeCheckInPayload(eventId: string, qrToken: string): string {
  // Never encode private participant details inside the QR string
  return JSON.stringify({ v: 2, e: eventId, t: qrToken })
}

export function decodeCheckInPayload(raw: string): { eventId?: string; qrToken: string } {
  const trimmed = raw.trim()
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { e?: string; t?: string }
      if (parsed.t) {
        return { eventId: parsed.e, qrToken: parsed.t }
      }
    } catch {
      // Fallback to raw token string
    }
  }
  return { qrToken: trimmed }
}
