# Release and migration plan

## Scope of this release

| Work area | Included | Acceptance check |
| --- | --- | --- |
| Shared event platform | Independent events, accounts, staff invitations and roles | Two organizers cannot edit each other's events |
| Logistics | Floor plans, markers, schedule, reservations, tasks and help desk | Confirm a room change and a support reply with separate accounts |
| Registration | Roster paste, claim codes, self-registration, waitlist and passes | Fill a workshop, cancel a seat and check in the promoted guest |
| Competition | Teams, project submissions, scoring and results | Confirm the standings are private before publication |
| Reporting | Attendance CSV, feedback, certificate and activity history | Compare the CSV with the check-in desk before closing |
| Distribution | MIT license, local demo, hosted Worker and container recipe | Test a fresh checkout using Node 24 |

## Cutover for an existing college deployment

Keep the existing application private until the team has archived any records it still needs. Review its deployed database rules and permissions independently. This release does not connect to the old database, copy credentials, change deployed rules or automatically migrate data.

1. Back up the existing project and database privately. Use an authorized roster export only. Remove unnecessary contact details, images and notes.
2. Start a separate installation. Test with sample data and two browser profiles. Recreate event details, session times, team access and approved maps. Verify the registration list with the organizer before issuing claim codes.
3. Test browser compatibility, QR reading, printer output and load on the actual host. Confirm backups can be restored. Keep a manual attendance fallback.
4. Schedule the switch and communicate new links. A merge onto a branch configured for Pages can replace the old static site with a redirect to the hosted application. The persistent server needs its own host. Keep a private rollback copy of the original release.
5. Retire the previous deployment and its access only after verifying the new one. A source code update cannot revoke existing database permissions.

## Publish only the reviewed snapshot

Earlier commits in an existing private repository may contain personal data and configuration. Keep that history private. Review the current files and confirm rights to the name, license, code and artwork. From the reviewed checkout create a source-only archive.

```sh
git archive --format=zip --prefix=OpenVenue/ -o ../OpenVenue-source.zip HEAD
```

Inspect the ZIP and initialize a new public repository from the extracted files, without copying old Git metadata, real records or local secrets. The existing Pages workflow is optional. If enabled, it forwards visitors to the hosted application. The workflow uploads the tracked tree, so never commit a database or secrets.

## Follow-up work

The first operational priority is a pilot event with staff and phones at the venue. Use the pilot to set practical attendance limits. Further extensions could include verified email delivery, moderated public event listings, multilingual labels and a higher-volume storage model.
