# Personnel Directory

A React (Create React App) public personnel directory with a single-administrator area. Personnel data is stored in the separate private repository choofe/Personnel-info and is read or updated by Vercel serverless functions. The application repository does not contain the live directory JSON or a GitHub token.

## Architecture

- Public page: /
- Administrator page: /admin and /admin/login
- Public API: GET /api/public (active personnel only; short shared cache)
- Administrator APIs: /api/admin/login, /api/admin/session, /api/admin/logout, /api/admin/data
- Data repository: private choofe/Personnel-info, file data/directory.json
- Writes use the current GitHub content SHA as an optimistic concurrency check. A stale admin page cannot silently overwrite a newer commit.
- Data-only commits in the private repository do not trigger this application's Vercel deployment.

## Vercel environment variables

Set these in the Vercel project settings for Production and Preview as appropriate:

| Variable | Value |
|---|---|
| GITHUB_TOKEN | Fine-grained PAT restricted to choofe/Personnel-info, with Contents: Read and write only |
| DATA_REPO_OWNER | choofe |
| DATA_REPO_NAME | Personnel-info |
| DATA_FILE_PATH | data/directory.json |
| ADMIN_PASSWORD_HASH | Output of the password-hash script below |
| SESSION_SECRET | Random secret with at least 32 characters |

Do not add the PAT or admin password to source files, client-side variables, or chat. Do not use a REACT_APP_ prefix for secrets. A no-expiry PAT reduces maintenance but increases the impact of accidental disclosure; keep its repository scope and permissions minimal, and revoke it immediately if exposed.

Generate the administrator password hash locally:

1. Run node scripts/hash-admin-password.js in an interactive terminal.
2. Enter a password of at least 12 characters. Input is masked.
3. Copy the complete ADMIN_PASSWORD_HASH=... output into the Vercel environment variable of the same name.
4. Generate SESSION_SECRET with a password manager or a cryptographically secure random generator; use at least 32 random characters.

The password is stored as a scrypt hash. The application never stores or returns the plaintext password.

## Session and security notes

- The administrator session is a signed, eight-hour, HttpOnly, SameSite=Strict cookie; production cookies are Secure.
- Mutation endpoints validate the request origin and validate the full data document server-side.
- The in-process login throttle is best-effort only because serverless instances do not share memory. For stronger distributed rate limiting, add a Vercel Firewall rule or a shared rate-limit service before relying on this as an internet-facing admin system.
- Keep Vercel logs free of personnel payloads and secrets. The public endpoint intentionally returns active directory contact information, matching the public-directory requirement.

## Shift calculation

The cycle is 12 hours by default, ordered A → B → C. The anchor means the local date/time when Team A's first shift begins. The initial data migration interprets the previous 2025-03-03T20:00:00 browser-local anchor as Asia/Tehran. This timezone interpretation is an explicit assumption and can be changed in the admin panel. Shift calculation uses the configured IANA timezone and mathematically correct modulo, including dates before the anchor.

## Local development

The existing lockfile contains a legacy optional TypeScript peer version for react-scripts. The repository-level .npmrc enables legacy peer dependency resolution so clean installs remain reproducible. Install dependencies with npm ci, then run npm start. The React app expects the API routes to run on Vercel; for local end-to-end testing, use the Vercel CLI (vercel dev) and set the environment variables locally. Keep the .env file untracked.

## Data migration

The initial migration preserves the current active directory, group memberships, and A/B/C team assignments. It creates stable IDs for people and groups and preserves role/title values on each group membership (including the one person whose displayed role differs between groups). Commented-out historical entries in the old component were not treated as active personnel. The initial dataset has 9 groups, 45 unique people, and 47 group memberships.
