import * as XLSX from 'xlsx'

export interface ImportedRegistrationRow {
  rowNumber: number
  name: string
  email: string
  mobile: string
  enrollmentNo: string
  college: string
  department: string
  year: string
  teamName: string
  slotName: string
  errors: string[]
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizeHeader(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function mapObjectRow(raw: Record<string, unknown>, rowNumber: number): ImportedRegistrationRow {
  const normalized: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    normalized[normalizeHeader(k)] = String(v ?? '').trim()
  }

  const email =
    normalized.email ||
    normalized.emailaddress ||
    normalized.mailid ||
    normalized.mail ||
    ''
  const name = normalized.name || normalized.fullname || normalized.studentname || ''
  const mobile = normalized.mobile || normalized.phone || normalized.phonenumber || ''
  const enrollmentNo =
    normalized.enrollmentno || normalized.enrollment || normalized.rollno || normalized.ref || ''
  const college = normalized.college || normalized.organization || normalized.institute || ''
  const department = normalized.department || normalized.dept || normalized.branch || ''
  const year = normalized.year || normalized.yearofstudy || ''
  const teamName = normalized.teamname || normalized.team || ''
  const slotName = normalized.slot || normalized.slotname || ''

  const errors: string[] = []
  if (!name) errors.push('Missing name')
  if (!email || !EMAIL_REGEX.test(email)) errors.push('Invalid email')

  return {
    rowNumber,
    name,
    email: email.toLowerCase(),
    mobile,
    enrollmentNo,
    college,
    department,
    year,
    teamName,
    slotName,
    errors,
  }
}

export async function parseSpreadsheetFile(file: File): Promise<ImportedRegistrationRow[]> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Registration files must be 5 MB or smaller.')
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array', sheets: 0, sheetRows: 5002 })
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
  if (!firstSheet) throw new Error('The file contains no worksheet.')
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' })
  if (jsonRows.length > 5000 || firstSheet['!fullref']) throw new Error('Import a maximum of 5,000 rows at a time.')
  return jsonRows.map((row, idx) => mapObjectRow(row, idx + 2))
}

/**
 * Supports pasting TSV/CSV lines in either:
 * - Full format: Name | Email | Mobile | Enrollment No | College | Department | Year | Team Name | Slot
 * - Legacy format: Email Address, Department, Name, Enrollment No.
 */
export function parsePastedRegistrationRows(text: string): ImportedRegistrationRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  return lines.map((line, idx) => {
    const delimiter = line.includes('\t') ? '\t' : line.includes('|') ? '|' : ','
    const parts = line.split(delimiter).map((p) => p.trim())

    // Auto-detect legacy format when first column is an email
    if (EMAIL_REGEX.test(parts[0] || '')) {
      const email = (parts[0] || '').toLowerCase()
      const department = parts[1] || ''
      const name = parts[2] || ''
      const enrollmentNo = parts[3] || ''
      const errors: string[] = []
      if (!name) errors.push('Missing name')
      if (!EMAIL_REGEX.test(email)) errors.push('Invalid email')
      return {
        rowNumber: idx + 1,
        name,
        email,
        mobile: '',
        enrollmentNo,
        college: '',
        department,
        year: '',
        teamName: '',
        slotName: '',
        errors,
      }
    }

    const [
      name = '',
      emailRaw = '',
      mobile = '',
      enrollmentNo = '',
      college = '',
      department = '',
      year = '',
      teamName = '',
      slotName = '',
    ] = parts
    const email = emailRaw.toLowerCase()
    const errors: string[] = []
    if (!name) errors.push('Missing name')
    if (!email || !EMAIL_REGEX.test(email)) errors.push('Invalid email')
    return {
      rowNumber: idx + 1,
      name,
      email,
      mobile,
      enrollmentNo,
      college,
      department,
      year,
      teamName,
      slotName,
      errors,
    }
  })
}

export function sanitizeSpreadsheetCell(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const trimmed = value.trimStart()
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${value}`
  }
  return value
}

function sanitizeExportRows(rows: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return rows.map((row) => {
    const clean: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(row)) {
      clean[k] = sanitizeSpreadsheetCell(v)
    }
    return clean
  })
}

export function exportRowsToExcel(
  rows: Array<Record<string, unknown>>,
  filename: string,
  sheetName = 'Report',
): void {
  const worksheet = XLSX.utils.json_to_sheet(sanitizeExportRows(rows))
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName)
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`)
}

export function exportRowsToCsv(rows: Array<Record<string, unknown>>, filename: string): void {
  const worksheet = XLSX.utils.json_to_sheet(sanitizeExportRows(rows))
  const csv = XLSX.utils.sheet_to_csv(worksheet)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
