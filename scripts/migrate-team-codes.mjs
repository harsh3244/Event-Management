// Run with application default credentials on a trusted host. No writes without --apply.
import { randomInt } from 'node:crypto'
import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const [projectId, eventId, flag] = process.argv.slice(2)
if (!projectId || !eventId || eventId.includes('/') || (flag && flag !== '--apply')) {
  throw new Error('Usage: node scripts/migrate-team-codes.mjs PROJECT_ID EVENT_ID [--apply]')
}
initializeApp({ credential: applicationDefault(), projectId })
const db = getFirestore()
const event = db.collection('events').doc(eventId)
if (!(await event.get()).exists) throw new Error('Unknown event')

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const apply = flag === '--apply'
let count = 0
for await (const snapshot of event.collection('teams').stream()) {
  const team = snapshot.data()
  if (!team.name || !team.leaderUid) throw new Error('Incomplete team ' + snapshot.id)
  const codes = event.collection('teamCodes')
  if (/^[A-Z0-9]{8}$/.test(team.inviteCode)) {
    const current = await codes.doc(team.inviteCode).get()
    if (current.data()?.teamId === snapshot.id) continue
  }
  count++
  if (!apply) continue

  // Old codes were readable by all approved participants. Issue a fresh one.
  const code = Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('')
  const batch = db.batch()
  batch.create(codes.doc(code), { teamId: snapshot.id, name: team.name })
  batch.update(snapshot.ref, { inviteCode: code }, { lastUpdateTime: snapshot.updateTime })
  if (team.lookingForTeammates) {
    batch.set(event.collection('teamDirectory').doc(snapshot.id), {
      name: team.name, track: team.track || '',
    })
  }
  await batch.commit()
}
console.log({ projectId, eventId, apply, teams: count })
