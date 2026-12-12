# FlowBoard — Kanban in Motion

A simple full-stack Kanban practice project with an intentionally **unusual** UI:
deep-forest ink + chartreuse lime + warm cream (no violet), spring animations
everywhere, and a 3D-tilting demo board on the login screen.

> This is a **practice/demo project**, not a production deployment. Data lives in
> server memory and resets on restart. The goal is a good-looking, well-structured
> flow to learn from — even for 1–2 users.

## Features

- **Register / login** — bcrypt-hashed passwords, JWT access token, private boards per user
  (registering automatically creates a “Getting Started” sample board with 6 cards)
- **Many boards, custom columns** — create/edit/delete boards; add, rename, delete and
  reorder columns
- **Full cards** — title, description, priority (low / medium / high / urgent), due date, column
- **Drag & drop** between/within columns (`@hello-pangea/dnd`), with a rollback if the save fails
- **Move buttons** on every card (↑ ↓ ← →) — keyboard/screen-reader friendly alternative to dragging
- **Search + priority filter**, board stats chips (total / done / overdue), dark mode toggle
- **Motion everywhere** (`motion/react`): staggered columns, spring modals and toasts,
  board-switch transitions, hover lift — CSS handles the drag states
- **CSS 3D tilt hero**: the login demo board tilts in 3D toward your mouse with layered
  parallax orbs and floating chips. No WebGL, no heavy bundle.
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
| GET | `/auth/me` | Bearer |
| GET / POST | `/boards` | Bearer |
| GET / PATCH / DELETE | `/boards/:boardId` | Bearer, owner only (others get 404) |
| POST | `/boards/:boardId/columns` `{title}` | Bearer |
| PATCH / DELETE | `/boards/:boardId/columns/:columnId` | Bearer (delete requires empty column) |
| POST | `/boards/:boardId/columns/:columnId/move` `{direction: -1 \| 1}` | Bearer |
| POST | `/boards/:boardId/cards` `{columnId,title,…}` | Bearer |
| PATCH / DELETE | `/boards/:boardId/cards/:cardId` | Bearer |
| POST | `/boards/:boardId/cards/:cardId/move` `{targetColumnId,targetIndex}` | Bearer |
| GET | `/health` | — |

## Project structure

```
kanban-task-board/
├── backend/
│   ├── src/server.js       # whole API: in-memory users/boards/columns/cards, auth, routes
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── App.tsx         # login (3D tilt), sidebar shell, board view, columns, modals, toasts
    │   ├── api.ts          # fetch client + token handling
    │   ├── types.ts
    │   ├── styles.css      # forest/lime design system, light + dark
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
- **Colour:** forest ink + chartreuse lime + warm cream/peach column tints — deliberately
  different from the common violet/blue Kanban look. Dark mode is a deep-forest variant.
- **Backend:** one Express file, in-memory arrays, owner-checked routes. Deliberately
  simple for practice: no database, sharing, audit log or refresh-session machinery.
  The production-grade version of this logic is documented in the separate `prompt` repo
  (`rbac-permission-matrix/rbac-permission-matrix.md`) if you want to level up later.

## Limitations (honest)

- All data resets when the backend restarts; no sharing/collaboration, invitations or comments
- No email verification or password reset; JWT is stored in `localStorage` (demo-grade)
- Dragging and move buttons pause while search/filter is active (prevents wrong ordering)
- “Done” stats count cards in a column titled **Done**
- No automated test suite yet — verified manually via API flow + production build
