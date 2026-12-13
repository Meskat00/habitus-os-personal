# Habitus OS — Personal

[![CI](https://github.com/Meskat00/habitus-os-personal/actions/workflows/ci.yml/badge.svg)](https://github.com/Meskat00/habitus-os-personal/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-7c3aed.svg)](LICENSE)

A personal physics, research and quantum-computing workspace: tasks, habits,
a day planner, focus timer, journal, reviews, research and learning tools in
one installable web app. It is built for one owner and syncs through Firebase.

**Live app:** https://meskat00.github.io/habitus-os-personal/ (public preview;
sign-in required for the workspace)

![Today view](docs/screenshots/today.png)

## Features

- **Public preview:** the signed-out page explains the workspace with an interface
  preview (sample data) and privacy links — no personal data is ever shown.
- **Today:** must-win task, plan vs actual, capacity, daily alignment score and habits at a glance.
- **Smart quick add:** type `Call lab tomorrow !high` or `Read paper fri` and the date and priority are filled in for you, with a live preview.
  Understands `today`, `tomorrow`, weekday names, `next week`, `in 3 days`, `2026-04-01`, `someday`, `!high` / `!low` and `*` for a top task.
- **Habits:** daily check-ins, streaks, and a **year in habits** map with best streak and perfect days.
- **Planner:** drag-and-drop day timeline, weekly and monthly plans, **reminders** before each block.
- **Focus:** countdown, stopwatch, presentation timer and a full-screen flip clock that hands over between devices.
- **Calendar export:** download an `.ics` file of open dated tasks and planner blocks for Google Calendar, Outlook or Apple Calendar.
- **Keyboard first:** `?` lists shortcuts, `Ctrl/⌘ K` or `/` opens the command palette, `g` then a letter moves between pages.
- **Learn and research:** spaced-review topics, problem log, papers, manuscripts, calculation runs and a quantum-computing workspace.
- **Your data stays yours:** works offline, encrypted backups, snapshots, trash with restore, and import checks.

| Year in habits                                      | Quick add and reminders                                                                                        | Phone                                            |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| ![Habit year map](docs/screenshots/habits-year.png) | ![Quick add preview](docs/screenshots/quick-add.png) ![Reminders and calendar](docs/screenshots/reminders.png) | ![Phone view](docs/screenshots/phone-habits.png) |

## How it works

- **Static site** on GitHub Pages: plain HTML, CSS and JavaScript, no build step for the app itself.
  `index.html` holds the markup; code is in `js/` and styles in `css/`, loaded in order.
- **Sign-in and sync:** Firebase Authentication (Google, email) and Cloud Firestore.
  The Firebase SDK is served from `vendor/`, so the app does not depend on Google's CDN.
- **Access control:** Firestore rules allow only the owner UID in `owner.json`, only the
  collections the app uses, and only documents that carry the app's sync fields.
- **Offline:** a service worker caches the app; data lives in IndexedDB and syncs when online.
- **Content security policy:** only the site's own scripts run (plus Google sign-in).
- **Handled errors are logged, not hidden:** see Settings → Diagnostics, or set
  `localStorage["habitus-debug"]="1"` to print them in the console.

```
index.html            page markup
css/                  styles (app, quote, flip clock, premium)
js/                   app code, one file per layer (config → core → … → boot)
vendor/firebase/      self-hosted Firebase SDK 10.12.2
sw.js                 service worker (offline cache)
firestore.rules       owner-only security rules
owner.json            the owner's Firebase UID
tests/                unit (vitest), browser (Playwright) and rules (emulator) tests
tools/                local server, site check, build and screenshot scripts
```

## Run it locally

You need Node.js 20 or newer.

```bash
npm install
npm run serve          # http://localhost:8080
```

Sign-in works on `localhost`, which Firebase allows by default. To try the app without
signing in, set `window.CLOUD_ENABLED=false` at the end of `js/config.js` while testing
(do not commit that change); everything is then stored in the browser only.

## Tests and checks

```bash
npm run lint           # ESLint and Prettier
npm run check          # every file the pages and service worker need exists
npm test               # unit tests
npm run test:e2e       # browser tests (run `npx playwright install chromium` once)
npm run test:rules     # Firestore rules on the local emulator (needs Java)
npm run build          # copy only the app files to _site/
npm run screenshots    # refresh docs/screenshots with demo data
```

CI runs all of these on every push and pull request. The browser tests block every
request that is not to the local test server, so they never touch the live project.

## Deploying

Pushing to `main` runs `.github/workflows/deploy-pages.yml`: it scans for private files,
runs lint and unit tests, builds `_site/` with only the app files and publishes it.
In the repository's **Settings → Pages**, the source must be **GitHub Actions**.

When you release, bump the version in `package.json`, `BUILD` in `js/core.js` and
`CACHE_VERSION` in `sw.js` (the site check fails if they disagree), so installed copies update.

### Firebase setup (owner, one time)

1. Firebase project on the Spark plan, with Authentication (Google; email only if you use it)
   and Cloud Firestore.
2. Put the web app config in `js/config.js` (these values are public identifiers, not secrets).
3. Sign in once, copy your UID from Firebase Console → Authentication → Users, and put it in
   `owner.json` and in `firestore.rules` (`ownerUid()`).
4. Deploy the rules: `npx firebase deploy --only firestore:rules`.
5. In Authentication → Settings, turn off **user sign-up** so nobody else can create an account.

## Data, privacy and security

No personal records are in this repository. See [PRIVACY.md](PRIVACY.md) and
[SECURITY.md](SECURITY.md). Never commit backups, exports, `.env` files or service-account
keys; the deploy workflow stops if it finds them.

## License

[MIT](LICENSE)
