# Atlas xp — a Windows XP desktop as a portfolio

The personal portfolio of Atlas Deha Coşan, built with React 19, TypeScript and Vite. It is a small working operating system in the browser: a window manager, a taskbar and Start menu, Explorer folders, Outlook Express, MSN Messenger (a real contact form, plus a chat with Atlas as a 15-year-old in 2006), a Command Prompt, Solitaire, Chess against three ages of Atlas, Doom (the real engine, with Freedoom's free levels), Minesweeper and a PDF reader for the CV, all seen through a CRT monitor.

![The desktop with My Projects open](docs/previews/desktop-projects.jpg)

## What is under the hood

- **Live "Bliss" wallpaper.** The hill, sky and clouds are a single GLSL fragment shader (`src/shell/wallpaper/`), not an image. Lighting is driven by the visitor's local clock, so the hill has a dawn, a golden hour and a starry night. The renderer caps its pixel budget, lowers its own resolution if frames run slow, idles at 30 fps, pauses when hidden or covered, survives WebGL context loss and falls back to the original photograph.
- **A real session.** Boot splash → welcome → desktop, plus Log Off, Stand By (a screen saver), Restart and Turn Off, modelled as one small state machine in `src/App.tsx`.
- **Window manager.** A pure reducer (`src/lib/windows.ts`) holds stacking order and geometry. Dragging and resizing move the element directly and commit once on release; opening, closing, minimising to the taskbar and maximising are FLIP-style transitions on the compositor (`src/lib/motion.ts`).
- **Synthesised sound.** Every interface sound is generated with the Web Audio API (`src/lib/sound.ts`); no audio files are shipped. Sound is off until the visitor turns it on.
- **Windows that respond to their own size.** Content uses CSS container queries, so a narrow window reflows whatever the screen size.
- **Solitaire** (`src/lib/solitaire.ts`, `src/apps/Solitaire.tsx`): Klondike, draw one or three, Windows scoring, undo, drag-and-drop or click-to-move, auto-finish, and original card art drawn in CSS and SVG.
- **Chess** (`src/apps/Chess.tsx`): Stockfish 19 running as WebAssembly in a Web Worker. Play Atlas at 12 (about 1000 Elo), 15 (about 1500) or 22 (about 2000). The two stronger versions use Stockfish's own Elo limiter; it starts near 1320, so the 12-year-old instead searches shallowly and often picks a worse candidate on purpose. Pieces slide between squares because each one keeps its identity across captures, castling, en passant and promotion (`src/lib/chessPieces.ts`).
- **atlascosan26 on MSN** (`api/chat.ts`, `src/apps/Chat.tsx`): a conversation window pops up a few seconds after the desktop appears. A small language model plays Atlas at 15, in 2006, convinced you are in 2006 too. The persona and its rules live on the server, replies are normalised to lowercase MSN style with emoticons, explicit messages end the chat without reaching the model, and each visitor is rate-limited. The window says plainly that he is an AI character.
- **Doom** (`doom/`, `src/apps/Doom.tsx`): the Doom engine (doomgeneric) compiled to WebAssembly with a custom browser platform layer and Web Audio sound effects, running the free Freedoom game data. It pauses when its window loses focus, so keys never leak to the rest of the desktop, and has touch controls on phones. See [doom/README.md](doom/README.md) to rebuild it.
- **CRT monitor** (`src/styles/crt.css`): scan lines, phosphor stripes, curved glass and a slow rolling band over everything, switchable in Display Properties.
- **A hardened contact endpoint.** `api/contact.ts` validates input, checks origin, rate-limits (optionally through Upstash Redis), is idempotent per message and is covered by tests.

## Run locally

Use **Node.js 22.12 or newer** (Node 24 recommended).

```sh
npm install
npm run dev
```

Open the localhost URL printed by Vite. A blue **Atlas xp · Portfolio Edition** splash appears, then a welcome screen, then the desktop with a welcome letter. The splash's styling is inline in `index.html`, so it covers the page before the application CSS and JavaScript load. A reload in the same tab skips the welcome screen. **Start → Log Off** returns to the log-on screen with a clean desktop.

```sh
npm run build
npm run preview
npm run lint
npm test
```

The `lint` command runs strict TypeScript checks. Tests cover window state and geometry, time-of-day lighting, stored preferences, Minesweeper, and the email endpoint with mocked delivery.

## Edit the portfolio

- `src/data/portfolio.ts`: profile, four projects, experience, education, training, skills, and external links.
- `src/data/apps.ts`: desktop labels, application icons, and initial window sizes.
- `src/data/desktop.ts`: path of the fallback wallpaper photograph.
- `src/lib/sky.ts`: the wallpaper's colour keyframes for each time of day.
- `src/apps/Mailbox.tsx`: the prewritten letters in Outlook Express.
- `src/styles/`: one stylesheet per layer — tokens, base controls, desktop, window chrome, taskbar, session screens, Explorer content, applications, responsive rules.

Dates and training statuses are intentionally edited through files. The Commencis Spring Boot camp is marked completed (it ended on 7 November 2026).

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

Update `screenshotCaption` to describe the image. A project's Screenshots tab appears only once it has a screenshot. No fictional project screens or benchmark results are supplied.

Project links use fragments, for example `https://atlascosan.com/#projects/ai-dba`, and work on a static Vercel deployment without an SPA rewrite.

## Configure the atlascosan26 chat

The XP sign-in screen offers **English** and **Türkçe**. Use **Start → Log Off** to switch profiles. The choice persists through refreshes in the same tab. The Turkish profile includes translated portfolio content and its own CV PDF, and requests Turkish replies from the chat model. Freedoom’s in-game art and text come from its bundled game data.

For a private Gemini test, create an [AI Studio API key](https://aistudio.google.com/apikey) in a dedicated project and put it in your ignored `.env.local` as `GEMINI_API_KEY`. Run `npm run dev` and use the localhost URL. Keep Cloud Billing unlinked to stay on the free tier. The server uses Gemini 3.5 Flash-Lite with a short reply budget and no tools. The key stays on the server.

Check [Google's Gemini API terms](https://aistudio.google.com/docs/terms) before turning it on for visitors. Google restricts unpaid public API clients in the EEA, UK, and Switzerland, imposes age and regional restrictions, and may use free-tier chats to improve its products. On Vercel, Gemini stays offline unless `CHAT_GEMINI_COUNTRIES` explicitly includes the visitor's country. The country gate is not an age check. For a permitted rollout, scope the key and country setting to Production and redeploy. A Groq key can instead be configured as `CHAT_API_KEY`; the Groq default is `openai/gpt-oss-20b`. See `.env.example` for provider overrides.

All deployed chat requests require `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Use one regional Upstash database for the deployment. One atomic Redis operation reserves each model attempt across Vercel instances. If Redis is unconfigured or fails, chat stays offline. The site allows up to 4 model calls in any minute and 40 in any 24 hours. Each IP or IPv6 /64 gets at most 3 per minute and 10 per hour. Failed provider calls still count, and the server does not retry them. Compare these limits with your [actual project quotas](https://aistudio.google.com/rate-limit) and lower `CHAT_SITE_MINUTE_LIMIT` and `CHAT_SITE_DAILY_LIMIT` if needed.

For a Vercel rollout, create a Free Redis database in the [Upstash console](https://console.upstash.com/redis) with a single primary region. Under **Connect → REST**, copy the HTTPS URL and the regular write-capable token. Add exactly these four entries in **Vercel → portfolio-website → Settings → Environment Variables → Production**, then redeploy:

| Name | Value |
| --- | --- |
| `GEMINI_API_KEY` | Your AI Studio key. Mark as a secret. |
| `CHAT_GEMINI_COUNTRIES` | Comma-separated, uppercase ISO country codes. Use `TR` for a permitted Türkiye-only rollout. |
| `UPSTASH_REDIS_REST_URL` | The database HTTPS REST URL. |
| `UPSTASH_REDIS_REST_TOKEN` | The write-capable REST token. Mark as a secret. |

Leave `CHAT_API_KEY`, `CHAT_API_URL`, and `CHAT_MODEL` unset when using the built-in Gemini integration. The country setting affects access to AI chat only, regardless of the language selected.

These caps bound model use. Coordinated traffic can still exhaust the shared allowance or hit Vercel and Redis before the limiter answers. For a public rollout, consider a [Vercel Firewall rate limit](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) on `POST /api/chat` to drop bursts before the function runs. Use a dedicated Gemini project so the portfolio's chat does not share quotas with other apps.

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

Authentic local assets and their source URLs are documented in [docs/asset-sources.md](docs/asset-sources.md). Third-party code and assets with their own licences: Stockfish (GPLv3, `public/engines/stockfish/`), doomgeneric (GPL-2.0) and Freedoom (BSD-3-Clause) in `public/games/doom/`, the cburnett chess pieces (GPLv2+), Wine Tahoma (LGPL-2.1), Libre Franklin (OFL) and chess.js (BSD-2-Clause). The portfolio does not hotlink remote logos or use generated brand marks.

Desktop: select with one click, open with a double click or Enter; drag across the wallpaper to rubber-band select, and right-click it for a menu. Phone: tap once to open. Windows support drag, resize, minimize, maximize, and restore; taskbar buttons bring them back. Use **Alt+F4** to close an application and **Show desktop** to minimize all windows.

**Display Properties** (Start → Control Panel, or right-click → Properties) chooses the background, previews the screen saver and holds the sound and motion preferences.

Command Prompt supports `help`, `about`, `projects`, `open <project>`, `chess`, `solitaire`, `doom`, `chat`, `crt on|off`, `experience`, `education`, `skills`, `contact`, `cv`, `mail`, `dir`, `tree`, `systeminfo`, `wallpaper <name>`, `sound on|off`, `github`, `linkedin`, `date`, `time`, `ver`, `whoami`, `echo`, `exit`, and `clear`/`cls`. Tab completes commands and the arrow keys recall history. It executes only portfolio commands.

Minesweeper supports right-click flags, a touch flag-mode button, keyboard navigation, and first-click safety. Application state stays available when its window is minimized.

Settings are saved locally; contact drafts and conversations are not stored in browser storage. Reduced-motion preferences are respected: the clouds hold still, window transitions are skipped and the screen saver never starts on its own.
