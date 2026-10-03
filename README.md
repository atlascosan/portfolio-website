# Atlas’s Windows XP desktop

A personal portfolio for Atlas Deha Coşan, built with React, TypeScript, and Vite. The original Bliss wallpaper, XP icons, floating Outlook Express welcome message, Explorer folders, MSN contact app, Command Prompt, and Minesweeper share a draggable, resizable window manager.

## Run locally

Use **Node.js 22.12 or newer** (Node 24 recommended).

```sh
npm install
npm run dev
```

Open the localhost URL printed by Vite. A blue **Atlas xp · Portfolio Edition** splash appears for about one second, then the desktop opens automatically with a floating welcome mailbox. The splash's styling is inline in `index.html`, so it covers the page before the application CSS and JavaScript load. **Start → Reset Desktop** closes the open applications and restores the welcome mailbox.

```sh
npm run build
npm run preview
npm run lint
npm test
```

The `lint` command runs strict TypeScript checks. Tests cover window state/geometry, Minesweeper, and the email endpoint with mocked delivery.

## Edit the portfolio

- `src/data/portfolio.ts`: profile, four projects, experience, education, training, skills, and external links.
- `src/data/apps.ts`: desktop labels, application icons, and initial window sizes.
- `src/data/desktop.ts`: wallpaper path.
- `src/apps/Mailbox.tsx`: the prewritten welcome email.
- `src/styles.css`: desktop and application styling.
- `src/legacy.css`: locally bundled Pixelated MS Sans Serif typography and legacy interface refinements.

Dates and training statuses are intentionally edited through files. Commencis is marked in progress; update that status when completion is confirmed.

The current CV is `public/assets/atlas-deha-cosan-cv.pdf`. Replace that file when updating the CV, and update the visible CV date in `src/apps/CV.tsx`. The built-in viewer uses locally bundled PDF.js to display the actual PDF with selectable text, zoom, and fit-to-width controls; it also keeps the original PDF available for download. The renderer loads when the CV window opens.

## Add screenshots

Create `public/assets/screenshots/` and place each genuine screenshot there. In the corresponding project in `src/data/portfolio.ts`, change:

```ts
screenshot: null,
```

to, for example:

```ts
screenshot: '/assets/screenshots/orbeatz.png',
```

Update `screenshotCaption` to describe the image. The Screenshots tab replaces its clearly marked placeholder automatically. No fictional project screens or benchmark results are supplied.

Project links use fragments, for example `https://atlascosan.com/#projects/ai-dba`, and work on a static Vercel deployment without an SPA rewrite.

## Configure MSN email delivery

See [docs/email-setup.md](docs/email-setup.md). MSN submits to `/api/contact`, and the Vercel function forwards messages to **cosanatlas@gmail.com**. Replies happen by email.

MSN has one message composer. A separate **Sent messages** history appears only after the email provider accepts a message. It does not simulate live chat or a reply from Atlas.

The minimum server settings are `RESEND_API_KEY` and `CONTACT_FROM`, using a verified domain on Resend’s free plan. `.env.example` documents the settings. Never use a `VITE_` prefix for a secret and never commit `.env.local`.

`npm run dev` also runs the local contact endpoint, loading `.env.local` server-side. Missing credentials produce an honest unavailable state and preserve the visitor’s message. Optional free Upstash Redis counters provide shared limits across Vercel instances; without them rate limiting is best effort within each warm process. No paid plan or database is required for the portfolio UI.

Automated tests mock all provider calls. Live email delivery must be checked after credentials and domain DNS are configured.

## Deploy to your existing Vercel project

Keep the existing domain and use this folder as the project root. `vercel.json` selects Vite, `npm run build`, and the `dist` output directory. Set Vercel’s Node runtime to 24.x (or another supported version ≥22.12). Vercel will also deploy `api/contact.ts` as a server function.

Add server environment variables through Vercel, then deploy/redeploy through the existing project. A static `npm run preview` serves the production frontend only; it does not run Vercel functions. No production deployment or DNS changes are performed by the local build.

## Assets and interface behavior

Authentic local assets and their source URLs are documented in [docs/asset-sources.md](docs/asset-sources.md). The portfolio does not hotlink remote logos or use generated brand marks.

Desktop: select with one click, open with a double click or Enter. Phone: tap once to open. Windows support drag, resize, minimize, maximize, and restore; taskbar buttons bring them back. Use **Alt+F4** to close an application and **Show desktop** to minimize all windows.

Command Prompt supports `help`, `about`, `projects`, `experience`, `education`, `skills`, `contact`, `cv`, `mail`, `dir`, `github`, `linkedin`, and `clear`/`cls`. Arrow keys recall command history. It executes only portfolio commands.

Minesweeper supports right-click flags, a touch flag-mode button, keyboard navigation, and first-click safety. Application state stays available when its window is minimized.

Settings are saved locally; contact drafts and conversations are not stored in browser storage. Reduced-motion preferences are respected.
