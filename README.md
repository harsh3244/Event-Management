# OpenVenue

Free, MIT-licensed software for running college workshops, hackathons and community events. One installation can host many independent events. The browser client uses plain JavaScript and CSS. A Node.js server provides accounts, permissions and persistent SQLite storage. No npm packages, Firebase keys, map service or paid APIs are required.

## Open the live app

[OpenVenue](https://openvenue-events.metricduck256.chatgpt.site/) runs the full application with ChatGPT sign-in, server-side permissions, a D1 database and R2 floor plans. The hosting access policy determines who can enter the site. Opening registration in an event does not change that policy. The GitHub Pages entry point forwards visitors to the hosted app. Change that destination when forking.

The hosted backend is in `hosted/`. It shares the browser client and event rules with the standalone server. Run `cd hosted && node build.mjs` to bundle it. The hosting gateway must authenticate visitors and replace identity headers. Never expose the Worker directly to untrusted identity headers. Apply the included schema migration, configure DB and BUCKET, and provision a separate site identity for a new deployment. The hosted edition limits each serialized event record to 1.9 MB, excluding maps. The local test adapter is excluded from the deployment.

## Attend an event

Open [Discover](https://openvenue-events.metricduck256.chatgpt.site/#attend) to browse published events without an account. Search by venue, host or title, filter by type and registration status, or enter the 16-character event code from **Share**. The event code is public and can also be pasted as a full event link.

1. Open an event. Select **Register free** or **Join waitlist**, then sign in. On the hosted edition, choose **Continue with ChatGPT**. The site remembers the pending registration in this tab for ten minutes. Review your pass name, contact email and optional organization before confirming. Imported guests use **Claim existing pass** with a private claim code instead.
2. Open **My passes** for the current waitlist position, attendance status, venue map, help desk and QR pass. A confirmed pass can be printed or saved as PDF. A person with both the public event code and private pass code can open the QR without signing in. Keep the pass code private. It does not grant account access, display contact details or allow edits. Cancelled and waitlisted passes cannot be used for entry.
3. Reserve sessions from the event schedule. Open **My schedule** to see confirmed events and booked sessions, and use **Calendar** to download an individual ICS file. This is a snapshot. Download it again if times change.
4. To host events, select **Organize**. The attendee and organizer views share a sign-in. The server checks staff privileges for each event independently.

## Run your own server

Use Node.js 24 or later. From the project directory run the following command.

```sh
npm start
```

This starts the persistent edition. Create your account, save the one-time recovery key privately and select **Organize → Create event**. There is no default admin password. Event creation is open to registered accounts unless you set `ORGANIZER_CODE`. Anyone can browse published events. Each account has a separate role per event. Use another browser profile to test a second account.

| Mode | Entry point | Data |
| --- | --- | --- |
| Server | `npm start` | Shared SQLite database in `data/openvenue.sqlite` |
| Local demo | `npm run demo` | Sample records in server memory until shutdown |

Open [127.0.0.1:3000](http://127.0.0.1:3000). The self-hosted server uses separate local accounts and its own database. The optional local demo uses fictional events. Start it only for practice with `npm run demo`. Neither edition imports the old browser sandbox.

### Self-hosted sign-in

Use your username and password or generate a single-use device code from **My account** on a signed-in device. Select **Use device code** on the second device. A code expires in five minutes and is invalidated by replacement, sign-out on its source device or account recovery. Never send it to another person. This device sign-in option applies to the Node server. Hosted sign-in is managed by ChatGPT.

## Run an event

1. **Create a draft.** Choose Workshop, Hackathon or Event. Set the capacity and venue, enter local start and end times and check the time zone. The event type is fixed after creation. Event times are displayed in that local time, with no automatic conversion. Use the directions field for a public map or meeting URL.
2. **Prepare the team.** In Team & tasks, generate a single-use invite, copy its link and send it privately to the intended person. The recipient signs in or creates an account and accepts within 24 hours. Verify the username in the team list. Revoke unused invites. Assign tasks and due times. Staff can file internal issues.
3. **Set up the venue.** Add a PNG or JPEG floor plan up to 2 MB per floor. Tap the image to add numbered markers, names and directions. Only upload maps you can share publicly. Remove a marker and tap again to change it.
4. **Schedule sessions.** Sessions must fit within the event dates. Room collisions, seat limits and overlapping reservations are checked on the server. Confirmed guests reserve seats in Schedule. Managers can assign or release seats in Check-in.
5. **Publish and share.** Open accepts registrations. Closed keeps the event visible and pauses new self-registration. Finished stops attendance and booking changes. Status and judging phases are controlled manually. Use Share to copy the public link. Post updates, resource or album links on Overview. Refresh the page to see changes made by other people.
6. **Manage attendance.** Guests register with a username, contact email and optional organization. The contact address is self-reported and unverified. Full events have a FIFO waitlist. Cancellations and increased capacity promote guests. Scan a pass on a supported camera browser over HTTPS or localhost, enter the code, or check a guest in by name after checking their identity. Duplicate scans are rejected. Staff can reverse a mistaken check-in.
7. **Close out.** Resolve attendee requests, view feedback, review staff activity and export attendance and reservations as CSV. Checked-in participants can print a participation certificate or save it as a PDF. Certificates are informational and do not have independent online verification.

### Existing spreadsheets

In **Check-in → Import roster**, paste up to 500 tab-separated rows from a spreadsheet without column headings. Use name, contact email, organization and enrollment/reference number in that order. The last two are optional. A duplicate address rejects the entire batch. Capacity and waitlist rules also apply to imports.

Use **Copy claim code** beside a guest and share that code privately with the intended recipient. After publication they sign in and select **Claim existing pass**. Claiming transfers the imported record and any assigned sessions to their account. The code is single-use. The imported name remains on the certificate. Unclaimed attendees can also be checked in manually. No email is sent automatically.

### Hackathon

Confirmed attendees create a team or join with a private team code. A solo entrant creates a one-person team. Members share editing of one submission with an HTTPS demo or repository link. Switch from Building to Judging to lock submissions and teams. Judges rate impact, execution and originality from 0 to 10. Each judge can update their own scores. Managers see the average total out of 30 and judge count. Make sure every project received comparable coverage. Publish Results after every submitted project has at least one score. Returning to Building clears the scores.

### Event roles

| Role | Access |
| --- | --- |
| Owner | All management functions, staff invitations and revocation |
| Manager | Event settings, schedule, venue, roster import, check-in, tasks, issues, judging and reports |
| Check-in | Guest contact list, session rosters, attendance and CSV export |
| Support | Attendee questions and replies, internal issue handling |
| Judge | Submitted projects, member display names and own scores |
| Volunteer | Shared team board, own task updates and internal issues |

All staff see team members, tasks and internal issues. Staff and attendee roles are mutually exclusive within an event. Staff invitations are bearer links. Treat them, registration claim codes, QR passes, exported guest lists and recovery keys as private.

## Deploy the server

Run a single instance with a persistent disk. Keep the project directory private. Point a reverse proxy with HTTPS at the Node port. Pass the exact external origin without a path. Restrict organizer creation and apply per-client request limits at the proxy, especially when many participants share one IP address. The built-in limits use the direct socket address. Do not expose the temporary demo.

```sh
PUBLIC_ORIGIN=https://events.example.org ORGANIZER_CODE="$EVENT_CREATION_SECRET" npm start
```

Set `EVENT_CREATION_SECRET` to a private nonempty value before starting. An empty value allows any account to create events. Optional settings are `PORT`, `HOST` (default 127.0.0.1) and `DB_PATH`. Set `PUBLIC_ORIGIN` when binding outside loopback. Serve from the domain root. HTTPS origins set secure cookies. Never commit data files or credentials.

For local Docker use, set a private `EVENT_CREATION_SECRET` in your shell, then run the following commands.

```sh
docker build -t openvenue .
docker run --rm -p 127.0.0.1:3000:3000 -v openvenue-data:/data \
  -e PUBLIC_ORIGIN=http://127.0.0.1:3000 \
  -e ORGANIZER_CODE="$EVENT_CREATION_SECRET" openvenue
```

Before updates, stop the service, copy the entire data directory to protected storage and verify restoration on a separate instance. SQLite stores account credentials as salted password hashes, hashed recovery keys and hashed session tokens. Event records, maps and contact information are stored in readable form. Limit access to backups and follow a retention policy. Sessions expire after seven days. Password recovery rotates the key and signs out existing sessions.

This version targets small, single-server deployments. Each event is stored as one JSON document with images held separately. Reads and writes process the event in memory. Load-test your expected crowd before opening registration. The software is free. Infrastructure, domain and network costs depend on the host. There is no integrated payment processor, outbound email or SMS delivery.

## Checks

```sh
npm test
```

The test suite exercises role boundaries, one-time invites, roster claims, capacity races, reservation conflicts, judging, recovery, persistence, map upload, frontend routes and hosted request handling. Before launch, also test a real phone camera, PDF printing, floor markers, accessibility and the network at the venue.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [LICENSE](LICENSE).
