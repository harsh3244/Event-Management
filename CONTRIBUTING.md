# Contributing to OpenVenue

Use Node.js 24 or later. Run `npm test` and `npm run demo` before making a change. There are no dependencies to install.

1. Reproduce the issue with fictional data. Keep student lists, access links, maps and live credentials out of issues, forks and screenshots.
2. Make a branch per change. Put authorization and validation in `events.js`. Return only the data needed by each role through `view`. Never rely solely on hiding a button.
3. Keep the Pages sandbox independent of live services. Check the server and sandbox entry points if you change shared code.
4. Add a regression test for the expected behavior and for a role that should be denied. Run the checks in the README on a phone and desktop.
5. Submit a pull request with the reason, affected roles, test results and any data migration or rollback steps.

Report security concerns privately to the repository maintainer. Avoid posting access tokens, live records or reproduction details in a public issue.
