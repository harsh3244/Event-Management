/**
 * Securely assigns the `superAdmin: true` Firebase Auth custom claim to a UID.
 * Never expose service account keys in frontend code.
 *
 * Usage:
 *   npm install firebase-admin --no-save
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/set-super-admin.mjs <USER_UID>
 */

const uid = process.argv[2]
if (!uid) {
  console.error('Usage: node scripts/set-super-admin.mjs <FIREBASE_USER_UID>')
  process.exit(1)
}

async function main() {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app')
  const { getAuth } = await import('firebase-admin/auth')

  initializeApp({
    credential: applicationDefault(),
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'event-management-211a0',
  })

  await getAuth().setCustomUserClaims(uid, { superAdmin: true })
  console.log(`Custom claim { superAdmin: true } assigned to UID: ${uid}`)
  console.log('The user must sign out and sign back in (or refresh token) to pick up the claim.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
