# FlowBoard — Kanban in Motion

A simple full-stack Kanban practice project with an intentionally **unusual**, hand-made-feeling UI:
ink `#0C2432` + mint `#2EFFC0` + teal `#0E9BB5` + pink `#FF5A7A` (from a creative-code moodboard),
Montserrat type with handwritten Caveat notes, sticker rotations and slightly irregular card corners,
spring animations everywhere, a spinning CSS 3D cube, and 3D-tilting boards on the landing/login screens.

> This is a **practice/demo project**, not a production deployment. Data lives in
> server memory and resets on restart. The goal is a good-looking, well-structured
> flow to learn from — even for 1–2 users.

## Features

- **Register / login** — bcrypt-hashed passwords, JWT access token, private boards per user
  (registering automatically creates a “Getting Started” sample board with 6 cards)
- **Many boards, custom columns** — create/edit/delete boards; add, rename, delete and
  reorder columns. Board templates: Blank, Study, Project, Content, Sprint
- **Full cards** — title, description, priority (low / medium / high / urgent), due date, labels,
  **story points** (0–20, Fibonacci-ish), column and **comments**; plus duplicate-card, sort-column,
  clear-done, click-badge-to-cycle-priority, quick due-date chips and Export-as-JSON / Print-board utilities
- **Shareable read-only boards** — generate a link anyone can open (no account needed), turn it off anytime
- **Account utilities** — change display name or password, reset demo data, delete account
- **Four pages to show off the UI** — a scrolling landing page (parallax orbs, scroll progress,
  sideways-scroll showcase, 3D carousel ring, interactive dark-mood palette), an Overview dashboard
  with 3D-tilting board cards and a **Today's standup** panel, an Insights page with animated
  priority/column/completion/sprint-points bars, and Settings
- **Drag & drop** between/within columns (`@hello-pangea/dnd`), with a rollback if the save fails
- **Move buttons** on every card (↑ ↓ ← →) — keyboard/screen-reader friendly alternative to dragging
- **Board search + priority filter**, **global search** across all your boards/cards from Overview,
  board stats chips (total / done / overdue), dark mode toggle, keyboard shortcuts
  (`/` focuses search, `Esc` closes dialogs), switchable accent colours (mint / pink / teal / amber),
  and **five dark background moods** in Settings (default Deep Forest `#0B1F16`)
- **Motion everywhere** (`motion/react`): staggered columns, spring modals and toasts,
  board-switch transitions, hover lift — CSS handles the drag states
- **CSS 3D + real WebGL**: the login/landing boards tilt in 3D toward your mouse, a pure-CSS
  carousel ring and perspective grid floor add depth, and a lazy-loaded **Three.js blob**
  (morphing sphere, orbiting rings/satellites) leans toward the cursor on the landing page.
  The WebGL chunk loads on demand and pauses off-screen; reduced-motion users get one static frame.
- Responsive: sidebar workspace on desktop, board picker + snap columns on mobile

## Quick start

Terminal 1 — backend (port 3200):

```bash
cd backend
copy .env.example .env
npm install
npm run dev
```

Terminal 2 — frontend (port 5175, Vite proxies `/api` to the backend):

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5175**, register an account (any email, 8+ character password),
and your sample board is ready. Try dragging the first card into “In Progress”.

Production frontend build check: `cd frontend && npm run build`

## API (all under `/api`, envelope `{ success, data }` / `{ success: false, error: { code, message } }`)

| Method | Endpoint | Auth |
|---|---|---|
| POST | `/auth/register` `{name,email,password}` → `{accessToken,user}` (201) | — |
| POST | `/auth/login` `{email,password}` | — |
| GET / PATCH / DELETE | `/auth/me` (PATCH name, DELETE account) | Bearer |
| PATCH | `/auth/me/password` `{currentPassword,newPassword}` | Bearer |
| POST | `/auth/me/reset-demo` — wipe my boards, recreate the sample board | Bearer |
| GET | `/search?q=` — my cards + boards matching text/labels | Bearer |
| GET | `/public/boards/:token` — read-only shared board | — |
| GET | `/stats` — my totals, by-priority, by-column, board progress, upcoming | Bearer |
| GET / POST | `/boards` | Bearer |
| GET / PATCH / DELETE | `/boards/:boardId` | Bearer, owner only (others get 404) |
| POST | `/boards/:boardId/columns` `{title}` | Bearer |
| PATCH / DELETE | `/boards/:boardId/columns/:columnId` | Bearer (delete requires empty column) |
| POST | `/boards/:boardId/columns/:columnId/move` `{direction: -1 \| 1}` | Bearer |
| POST | `/boards/:boardId/columns/:columnId/sort` `{by: 'dueDate' \| 'priority'}` | Bearer |
| POST | `/boards/:boardId/duplicate` — deep copy (columns, cards, comments) | Bearer |
| POST | `/boards/:boardId/share` `{enabled}` — toggle public read-only link | Bearer |
| POST | `/boards/:boardId/cards/clear-done` — remove all cards in Done columns | Bearer |
| POST | `/boards/:boardId/cards` `{columnId,title,…}` | Bearer |
| PATCH / DELETE | `/boards/:boardId/cards/:cardId` | Bearer |
| POST | `/boards/:boardId/cards/:cardId/duplicate` | Bearer |
| GET / POST | `/boards/:boardId/cards/:cardId/comments` | Bearer |
| DELETE | `/boards/:boardId/cards/:cardId/comments/:commentId` (author only) | Bearer |
| POST | `/boards/:boardId/cards/:cardId/move` `{targetColumnId,targetIndex}` | Bearer |
| GET | `/health` | — |

## Project structure

```
kanban-task-board/
├── backend/
│   ├── src/server.js       # whole API: in-memory users/boards/columns/cards, auth, routes, stats
│   ├── test/smoke.mjs      # automated backend checks (npm test)
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── App.tsx         # login (3D tilt), sidebar shell, board view, columns, modals, toasts
    │   ├── api.ts          # fetch client + token handling
    │   ├── types.ts
    │   ├── styles.css      # ink-teal/mint/pink design system, light + dark, accent themes, cube
    │   ├── components/TiltCard.tsx   # reusable spring-smoothed 3D tilt wrapper
    │   ├── pages/LandingPage.tsx     # scroll showcase: parallax, bento, steps, palette
    │   ├── pages/OverviewPage.tsx    # stat cards, tilting board grid, coming due
    │   ├── pages/InsightsPage.tsx    # animated priority/column/completion bars
    │   ├── pages/SettingsPage.tsx    # profile, theme + accents, reset demo data
    │   └── main.tsx
    ├── index.html, vite.config.ts, tsconfig.json
    └── package.json
```

## Design decisions (research summary)

- **Drag & drop:** `@hello-pangea/dnd` chosen over `dnd-kit` — smaller, simpler
  `DragDropContext/Droppable/Draggable` API that fits a multi-column board with less
  snapshot/group bookkeeping. `dnd-kit` is the better pick for free-form 2D dragging.
- **Animation:** `motion` (the current Motion-for-React package) for spring physics,
  `AnimatePresence` and layout-friendly transitions; CSS transitions for simple hovers.
- **3D:** CSS perspective tilt + parallax (spring-smoothed with Motion values) instead of
  React Three Fiber — the same “alive” feel at a fraction of the bundle/performance cost.
  Patterns are implemented in this repo; only trusted npm packages are used.
- **Colour:** ink `#0C2432`, mint `#2EFFC0`, teal `#0E9BB5`, pink `#FF5A7A` from a
  creative-code moodboard — deliberately different from the common violet/blue Kanban look.
  Light mode is pale teal paper; dark mode is deep ink-teal. Type is Montserrat with
  handwritten Caveat annotations and slightly irregular radii/rotations so it feels
  hand-made rather than template-perfect.
- **Backend:** one Express file, in-memory arrays, owner-checked routes. Deliberately
  simple for practice: no database, sharing, audit log or refresh-session machinery.
  The production-grade version of this logic is documented in the separate `prompt` repo
  (`rbac-permission-matrix/rbac-permission-matrix.md`) if you want to level up later.

## Limitations (honest)

- All data resets when the backend restarts; no sharing/collaboration, invitations or comments
- No email verification or password reset; JWT is stored in `localStorage` (demo-grade)
- Dragging and move buttons pause while search/filter is active (prevents wrong ordering)
- “Done” stats count cards in a column titled **Done**
- Backend has automated smoke tests (`cd backend && npm test`, 42 checks against a spawned
  server); the frontend is verified by production build + manual passes in **both** the
  in-app browser and **Playwright MCP** (landing incl. WebGL blob + dark moods, register/login,
  overview search/standup, board sort/quick-add/move buttons/labels/comments/duplicate/delete,
  share link + public view, duplicate/clear-done/export/print, sprint template + points,
  insights, settings incl. all five dark backgrounds, password change and account deletion)
