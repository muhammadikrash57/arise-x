# Arise X

> Build discipline, become unstoppable.

Arise X is a futuristic personal-discipline platform: a task manager, habit
tracker, goal system, focus timer, analytics dashboard, achievement engine, and
an optional AI assistant — all in one offline-first React app. Every task,
habit, goal, session and setting lives in your browser's `localStorage`; nothing
is uploaded anywhere.

## Features

- **Daily mission** — due-today tasks + scheduled habits roll up into one
  progress ring with a +100 XP bonus when the day is fully cleared.
- **Tasks** — priorities, difficulties, XP rewards, reminders, recurring
  schedules, categories.
- **Habits** — daily / weekdays / every-N-days / weekly-target schedules,
  streak tracking, monthly heatmaps.
- **Goals** — milestones, deadlines, linked habits and tasks.
- **Focus mode** — distraction-free fullscreen timer with session history.
- **XP & levels** — level curve, titles, achievements, and reward toasts.
- **Analytics** — discipline score, weekly progress, habit consistency.
- **AI assistant** *(optional)* — daily plans, habit suggestions, insights and
  a chat, powered by any OpenAI-compatible endpoint. Works fully without it.
- **PWA** — installable, works offline after the first visit.

## Getting started

```bash
npm install
npm run dev        # dev server → http://localhost:5173
```

Requirements: Node 18+ (Node 20 recommended) and npm.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run typecheck` | Type-check the project (`tsc --noEmit`) |
| `npm test` | Run the unit tests once (Vitest) |
| `npm run build` | Typecheck, then produce the production bundle in `dist/` |
| `npm run preview` | Serve the production build locally |

## Theme system

The UI is styled entirely from design tokens in
`src/styles/tokens.css`. The theme — **Dark Neon Cyber Red** — uses:

- Backgrounds: `#030409` (deep near-black), glass surfaces
  `rgba(15, 15, 20, 0.70)` with backdrop blur.
- Crimson accent family: `#FF0011` / `#FF1624` / `#FF2F3C` (pure red, not pink).
- Secondary accents (small highlights only): cyan `#00EEFF`,
  violet `#8B5CF6` / `#B79CFF`, pink `#E83E8C`.
- Glow & border strength scale with the **accent intensity** setting
  (`low` / `medium` / `high`) via `[data-accent]` attribute overrides.

Component styles live in `base.css`, `components.css`, `layout.css`,
`pages.css` and `animations.css`. Data-driven colors (habit colors, avatar
colors, category colors) are defined in the component files and
`src/data/storage.ts`.

## PWA & offline

- Manifest: `public/manifest.webmanifest`
- Service worker: `public/sw.js` — precaches the app shell, caches hashed
  `dist/assets/*` files, and serves the cached shell when offline.
- The service worker registers **only in production builds** (never in dev, so
  hot reload is unaffected). Bump the `CACHE` version in `sw.js` to invalidate
  caches on deploy.
- The icon is an SVG (`public/icons/icon.svg`); PNG icons (192/512) can be
  added to the manifest for maximum platform coverage.

## Testing

Unit tests cover the pure logic in `src/utils` — the XP/level curve, streak
derivation, and daily-mission math — with Vitest:

```bash
npm test
```

Run in watch mode with `npx vitest`.

## CI

`.github/workflows/ci.yml` runs typecheck, unit tests and the production build
on every push and pull request.

## Data & privacy

All data is stored locally under the `arisex:data:v6` key. Export/import,
reset, and notification permissions are managed in **Settings → Data** and
**Settings → Privacy**. The AI assistant (when enabled) sends only a sanitized
summary of activity to the endpoint you configure — never your notes, email,
or notification contents.
