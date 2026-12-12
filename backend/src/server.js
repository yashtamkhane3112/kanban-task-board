#!/usr/bin/env node
/**
 * FlowBoard — simple Kanban demo API (single file, in-memory data).
 *
 * Practice/demo project: all data lives in RAM and resets on restart.
 * Auth is register/login with bcrypt-hashed passwords and a JWT access token.
 * Each user only ever sees their own boards (owner check on every route).
 */

import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const PORT = Number(process.env.PORT || 3200);
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me-for-any-real-use';
const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 12);
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

// ---------- in-memory data ----------
const users = []; // { id, name, email, passwordHash, createdAt }
const boards = []; // { id, ownerId, name, description, createdAt, updatedAt }
const columns = []; // { id, boardId, title, position }
const cards = []; // { id, boardId, columnId, title, description, priority, dueDate, labels, position, createdAt, updatedAt }
const comments = []; // { id, boardId, cardId, authorId, authorName, body, createdAt }

// ---------- helpers ----------
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const fail = (status, code, message) => { throw new HttpError(status, code, message); };
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const byPosition = (a, b) => a.position - b.position || String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt });

function cleanString(value, field, { min = 0, max = 255, required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(400, 'VALIDATION_FAILED', `${field} is required`);
    return '';
  }
  if (typeof value !== 'string') fail(400, 'VALIDATION_FAILED', `${field} must be a string`);
  const s = value.trim();
  if (s.length < min) fail(400, 'VALIDATION_FAILED', `${field} is too short`);
  if (s.length > max) fail(400, 'VALIDATION_FAILED', `${field} is too long`);
  return s;
}
function cleanEmail(value) {
  const email = cleanString(value, 'email', { required: true, max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'VALIDATION_FAILED', 'email is invalid');
  return email;
}
function cleanPriority(value, fallback = 'medium') {
  if (value === undefined || value === null || value === '') return fallback;
  if (!PRIORITIES.includes(value)) fail(400, 'VALIDATION_FAILED', `priority must be one of: ${PRIORITIES.join(', ')}`);
  return value;
}
function cleanDueDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, 'VALIDATION_FAILED', 'dueDate must be YYYY-MM-DD');
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) fail(400, 'VALIDATION_FAILED', 'dueDate is not a real date');
  return value;
}
function cleanLabels(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(400, 'VALIDATION_FAILED', 'labels must be an array');
  if (value.length > 8) fail(400, 'VALIDATION_FAILED', 'labels must have at most 8 items');
  const seen = new Set();
  const out = [];
  for (const raw of value) {
    const label = cleanString(raw, 'label', { min: 1, max: 24, required: true });
    const key = label.toLowerCase();
    if (!seen.has(key)) { seen.add(key); out.push(label); }
  }
  return out;
}
function datePlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function renormalizeColumns(boardId) {
  columns.filter((c) => c.boardId === boardId).sort(byPosition).forEach((c, i) => { c.position = (i + 1) * 1024; });
}
function renormalizeCards(columnId) {
  cards.filter((c) => c.columnId === columnId).sort(byPosition).forEach((c, i) => { c.position = (i + 1) * 1024; });
}
function boardDetail(board) {
  const { shareToken, ...rest } = board;
  return {
    ...rest,
    hasShareLink: Boolean(shareToken),
    columns: columns.filter((c) => c.boardId === board.id).sort(byPosition).map((col) => ({
      ...col,
      cards: cards.filter((c) => c.columnId === col.id).sort(byPosition),
    })),
    comments: comments.filter((c) => c.boardId === board.id).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))),
  };
}
function removeBoardData(boardId) {
  const bi = boards.findIndex((b) => b.id === boardId);
  if (bi >= 0) boards.splice(bi, 1);
  for (let i = columns.length - 1; i >= 0; i--) if (columns[i].boardId === boardId) columns.splice(i, 1);
  for (let i = cards.length - 1; i >= 0; i--) if (cards[i].boardId === boardId) cards.splice(i, 1);
  for (let i = comments.length - 1; i >= 0; i--) if (comments[i].boardId === boardId) comments.splice(i, 1);
}
function removeCardData(card) {
  cards.splice(cards.indexOf(card), 1);
  for (let i = comments.length - 1; i >= 0; i--) if (comments[i].cardId === card.id) comments.splice(i, 1);
}
function boardSummary(board) {
  const cols = columns.filter((c) => c.boardId === board.id);
  const colCards = cards.filter((c) => c.boardId === board.id);
  const { shareToken, ...rest } = board;
  return {
    ...rest,
    hasShareLink: Boolean(shareToken),
    columnCount: cols.length,
    cardCount: colCards.length,
    doneCount: colCards.filter((card) => cols.find((c) => c.id === card.columnId)?.title.toLowerCase() === 'done').length,
  };
}
function makeColumn(boardId, title, position) {
  const col = { id: uid(), boardId, title, position };
  columns.push(col);
  return col;
}
const POINT_VALUES = [0, 1, 2, 3, 5, 8, 13, 20];
function cleanPoints(value) {
  if (value === undefined || value === null || value === '') return 0;
  const n = Number(value);
  if (!Number.isInteger(n) || !POINT_VALUES.includes(n)) fail(400, 'VALIDATION_FAILED', `points must be one of: ${POINT_VALUES.join(', ')}`);
  return n;
}
function makeCard(boardId, columnId, { title, description = '', priority = 'medium', dueDate = null, labels = [], points = 0 }, position) {
  const card = { id: uid(), boardId, columnId, title, description, priority, dueDate, labels: [...labels], points, position, createdAt: now(), updatedAt: now() };
  cards.push(card);
  return card;
}
const TEMPLATES = {
  blank: { columns: ['To Do', 'In Progress', 'Done'], cards: [] },
  'getting-started': {
    columns: ['To Do', 'In Progress', 'Done'],
    cards: [
      [0, 'Try dragging this card', 'Drag me to another column, or use the move buttons on the card.', 'high', 0],
      [0, 'Create a new board', 'Use the New Board button in the sidebar. Each board gets three fresh columns.', 'medium', 1],
      [0, 'Write down a small task', 'Press Add card at the bottom of any column.', 'low', null],
      [1, 'Edit a card to see all fields', 'Title, description, priority, due date and column can all be changed.', 'medium', 2],
      [1, 'Rename or delete a column', 'Column headers have rename and delete controls. Non-empty columns cannot be deleted.', 'low', null],
      [2, 'Register your account', 'Done — you are now logged in and this sample board is yours.', 'low', -1],
    ],
  },
  study: {
    columns: ['Backlog', 'Studying', 'Revision', 'Done'],
    cards: [
      [0, 'Plan chapter notes', 'List the topics for this week before starting.', 'high', 1],
      [0, 'Make flashcards', 'One concept per card. Keep them short.', 'medium', 3],
      [1, 'Active recall session', 'Close the book and write what you remember.', 'high', 0],
      [2, 'Revise weak topics', 'Revisit anything marked wrong in practice.', 'medium', 2],
      [3, 'Syllabus skimmed', 'Initial overview done — details come later.', 'low', -1],
    ],
  },
  project: {
    columns: ['Backlog', 'In Progress', 'Review', 'Done'],
    cards: [
      [0, 'Define the goal in one line', 'If it cannot be said simply, it is not scoped yet.', 'high', 2],
      [0, 'List the first milestones', 'Three milestones max for v1.', 'medium', null],
      [1, 'Build the smallest version', 'End-to-end thinner than you think.', 'urgent', 0],
      [2, 'Ask for feedback', 'Show it to one real user before polishing.', 'high', 1],
      [3, 'Repo and README ready', 'Setup steps work from a clean clone.', 'low', -2],
    ],
  },
  content: {
    columns: ['Ideas', 'Drafting', 'Editing', 'Published'],
    cards: [
      [0, 'Hook-first outline', 'Write the opening before the body.', 'medium', 2],
      [1, 'Draft v1 — messy is fine', 'Get it out of your head first.', 'high', 0],
      [2, 'Cut 20 percent', 'Delete every sentence that does not earn its place.', 'medium', 1],
      [3, 'Ship and share', 'Publish, then share it in one place.', 'low', -1],
    ],
  },
  sprint: {
    columns: ['Backlog', 'Sprint Backlog', 'In Progress', 'Review', 'Done'],
    cards: [
      [0, 'Spike: how long is a piece of string?', 'Timebox it. The answer is usually "longer than that".', 'low', null, 3],
      [0, 'Refine the backlog', 'If a card has no acceptance criteria, it is a rumour.', 'medium', 3, 2],
      [1, 'Set up the repo', 'README first. Future you sends thanks.', 'medium', 1, 5],
      [1, 'Auth, but make it not terrible', 'Hash the passwords. All of them. Even the demo ones.', 'high', 2, 8],
      [2, 'Daily standup notes', 'Yesterday, today, blockers. In that order, keep it snappy.', 'medium', 0, 1],
      [3, 'Demo to stakeholders', 'Hi Mum. Yes, the red button does something.', 'low', 1, 2],
      [4, 'Wrote the README nobody reads', 'Everyone reads it during incidents. Worth it.', 'low', -2, 2],
    ],
  },
};
const TEMPLATE_KEYS = Object.keys(TEMPLATES);

function createBoard(ownerId, { name, description = '', sample = false, template = 'blank' }) {
  const key = sample ? 'getting-started' : (TEMPLATES[template] ? template : 'blank');
  const tpl = TEMPLATES[key];
  const board = { id: uid(), ownerId, name, description, shareToken: null, createdAt: now(), updatedAt: now() };
  boards.push(board);
  const cols = tpl.columns.map((title, i) => makeColumn(board.id, title, (i + 1) * 1024));
  const perColumnCount = new Map();
  for (const [colIdx, title, desc, priority, dueOffset, points = 0] of tpl.cards) {
    const col = cols[colIdx];
    const n = (perColumnCount.get(col.id) || 0) + 1;
    perColumnCount.set(col.id, n);
    makeCard(board.id, col.id, { title, description: desc, priority, dueDate: dueOffset === null ? null : datePlus(dueOffset), points }, n * 1024);
  }
  return board;
}
function findOwnBoard(req, boardId) {
  const board = boards.find((b) => b.id === boardId);
  // 404 (not 403) for another user's board: existence is never leaked.
  if (!board || board.ownerId !== req.user.id) fail(404, 'BOARD_NOT_FOUND', 'Board not found');
  return board;
}
function findColumn(boardId, columnId) {
  const col = columns.find((c) => c.id === columnId && c.boardId === boardId);
  if (!col) fail(400, 'UNKNOWN_COLUMN', 'columnId does not belong to this board');
  return col;
}
function findCard(boardId, cardId) {
  const card = cards.find((c) => c.id === cardId && c.boardId === boardId);
  if (!card) fail(404, 'CARD_NOT_FOUND', 'Card not found');
  return card;
}
function touchBoard(board) { board.updatedAt = now(); }

// ---------- app ----------
const app = express();
app.use(helmet());
app.use(cors({ origin: 'http://localhost:5175' }));
app.use(express.json({ limit: '10kb' }));

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Access token required' } });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = users.find((u) => u.id === payload.sub);
    if (!user) throw new Error('gone');
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, error: { code: 'TOKEN_INVALID', message: 'Invalid or expired token' } });
  }
}
const signToken = (user) => jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, { expiresIn: '12h' });

// ---------- auth ----------
app.post('/api/auth/register', asyncHandler(async (req, res) => {
  const name = cleanString(req.body?.name, 'name', { min: 2, max: 60, required: true });
  const email = cleanEmail(req.body?.email);
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length < 8) fail(400, 'VALIDATION_FAILED', 'password must be at least 8 characters');
  if (users.some((u) => u.email === email)) fail(409, 'DUPLICATE_EMAIL', 'An account with this email already exists');
  const user = { id: uid(), name, email, passwordHash: bcrypt.hashSync(password, SALT_ROUNDS), createdAt: now() };
  users.push(user);
  createBoard(user.id, { name: 'Getting Started', description: 'A sample board so you can see how everything works.', sample: true });
  ok(res, { accessToken: signToken(user), user: publicUser(user) }, 201);
}));

app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body?.password;
  const user = users.find((u) => u.email === email);
  const valid = user && typeof password === 'string' ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!valid) fail(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  ok(res, { accessToken: signToken(user), user: publicUser(user) });
}));

app.get('/api/auth/me', authenticate, (req, res) => ok(res, publicUser(req.user)));

app.patch('/api/auth/me', authenticate, asyncHandler(async (req, res) => {
  if (req.body?.name !== undefined) req.user.name = cleanString(req.body.name, 'name', { min: 2, max: 60, required: true });
  ok(res, publicUser(req.user));
}));

app.patch('/api/auth/me/password', authenticate, asyncHandler(async (req, res) => {
  const currentPassword = req.body?.currentPassword;
  const newPassword = req.body?.newPassword;
  if (typeof newPassword !== 'string' || newPassword.length < 8) fail(400, 'VALIDATION_FAILED', 'newPassword must be at least 8 characters');
  const valid = typeof currentPassword === 'string' ? await bcrypt.compare(currentPassword, req.user.passwordHash) : false;
  if (!valid) fail(401, 'INVALID_CREDENTIALS', 'Current password is wrong');
  req.user.passwordHash = bcrypt.hashSync(newPassword, SALT_ROUNDS);
  ok(res, { updated: true });
}));

app.delete('/api/auth/me', authenticate, (req, res) => {
  for (const board of boards.filter((b) => b.ownerId === req.user.id)) removeBoardData(board.id);
  users.splice(users.indexOf(req.user), 1);
  ok(res, { deleted: true });
});

app.post('/api/auth/me/reset-demo', authenticate, (req, res) => {
  const myBoardIds = new Set(boards.filter((b) => b.ownerId === req.user.id).map((b) => b.id));
  for (let i = boards.length - 1; i >= 0; i--) if (boards[i].ownerId === req.user.id) boards.splice(i, 1);
  for (let i = columns.length - 1; i >= 0; i--) if (myBoardIds.has(columns[i].boardId)) columns.splice(i, 1);
  for (let i = cards.length - 1; i >= 0; i--) if (myBoardIds.has(cards[i].boardId)) cards.splice(i, 1);
  for (let i = comments.length - 1; i >= 0; i--) if (myBoardIds.has(comments[i].boardId)) comments.splice(i, 1);
  const board = createBoard(req.user.id, { name: 'Getting Started', description: 'A sample board so you can see how everything works.', sample: true });
  ok(res, boardDetail(board));
});

// ---------- stats (own data only) ----------
app.get('/api/stats', authenticate, (req, res) => {
  const myBoards = boards.filter((b) => b.ownerId === req.user.id);
  const boardIds = new Set(myBoards.map((b) => b.id));
  const myColumns = columns.filter((c) => boardIds.has(c.boardId));
  const colById = new Map(myColumns.map((c) => [c.id, c]));
  const myCards = cards.filter((c) => boardIds.has(c.boardId));
  const today = new Date().toISOString().slice(0, 10);
  const byPriority = { low: 0, medium: 0, high: 0, urgent: 0 };
  const byColumnMap = new Map();
  const upcoming = [];
  let done = 0; let overdue = 0; let totalPoints = 0; let donePoints = 0;
  for (const card of myCards) {
    byPriority[card.priority] = (byPriority[card.priority] || 0) + 1;
    totalPoints += card.points || 0;
    const col = colById.get(card.columnId);
    if (col) byColumnMap.set(col.title, (byColumnMap.get(col.title) || 0) + 1);
    const isDone = col?.title.toLowerCase() === 'done';
    if (isDone) { done += 1; donePoints += card.points || 0; }
    else if (card.dueDate && card.dueDate < today) overdue += 1;
    if (card.dueDate && !isDone) {
      const board = myBoards.find((b) => b.id === card.boardId);
      upcoming.push({ id: card.id, title: card.title, dueDate: card.dueDate, priority: card.priority, boardId: card.boardId, boardName: board?.name || '', columnTitle: col?.title || '' });
    }
  }
  const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
  upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9));
  ok(res, {
    totalBoards: myBoards.length,
    totalCards: myCards.length,
    doneCount: done,
    overdueCount: overdue,
    totalPoints,
    donePoints,
    byPriority,
    byColumn: [...byColumnMap.entries()].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count),
    boards: myBoards.map(boardSummary),
    upcoming: upcoming.slice(0, 8),
  });
});

// ---------- boards ----------
app.get('/api/boards', authenticate, (req, res) => {
  const mine = boards.filter((b) => b.ownerId === req.user.id).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  ok(res, mine.map(boardSummary));
});

app.post('/api/boards', authenticate, asyncHandler(async (req, res) => {
  const name = cleanString(req.body?.name, 'name', { min: 1, max: 80, required: true });
  const description = cleanString(req.body?.description, 'description', { max: 300 });
  const template = req.body?.template === undefined || req.body?.template === '' ? 'blank' : req.body.template;
  if (!TEMPLATE_KEYS.includes(template) || template === 'getting-started') fail(400, 'VALIDATION_FAILED', `template must be one of: blank, study, project, content, sprint`);
  const board = createBoard(req.user.id, { name, description, template });
  ok(res, boardDetail(board), 201);
}));

app.get('/api/boards/:boardId', authenticate, (req, res) => ok(res, boardDetail(findOwnBoard(req, req.params.boardId))));

app.patch('/api/boards/:boardId', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  if (req.body?.name !== undefined) board.name = cleanString(req.body.name, 'name', { min: 1, max: 80, required: true });
  if (req.body?.description !== undefined) board.description = cleanString(req.body.description, 'description', { max: 300 });
  touchBoard(board);
  ok(res, boardDetail(board));
}));

app.delete('/api/boards/:boardId', authenticate, (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  removeBoardData(board.id);
  ok(res, { deleted: true });
});

app.post('/api/boards/:boardId/duplicate', authenticate, (req, res) => {
  const source = findOwnBoard(req, req.params.boardId);
  const copy = { id: uid(), ownerId: req.user.id, name: `${source.name} (copy)`.slice(0, 80), description: source.description, shareToken: null, createdAt: now(), updatedAt: now() };
  boards.push(copy);
  const colMap = new Map();
  for (const col of columns.filter((c) => c.boardId === source.id).sort(byPosition)) {
    const newCol = makeColumn(copy.id, col.title, col.position);
    colMap.set(col.id, newCol.id);
  }
  const cardMap = new Map();
  for (const card of cards.filter((c) => c.boardId === source.id).sort(byPosition)) {
    const newCard = makeCard(copy.id, colMap.get(card.columnId), {
      title: card.title, description: card.description, priority: card.priority, dueDate: card.dueDate, labels: card.labels || [], points: card.points || 0,
    }, card.position);
    cardMap.set(card.id, newCard.id);
  }
  for (const comment of comments.filter((c) => c.boardId === source.id)) {
    comments.push({ id: uid(), boardId: copy.id, cardId: cardMap.get(comment.cardId), authorId: comment.authorId, authorName: comment.authorName, body: comment.body, createdAt: comment.createdAt });
  }
  ok(res, boardDetail(copy), 201);
});

app.post('/api/boards/:boardId/share', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const enabled = req.body?.enabled !== false;
  board.shareToken = enabled ? (board.shareToken || crypto.randomBytes(18).toString('hex')) : null;
  touchBoard(board);
  ok(res, { shareToken: board.shareToken, hasShareLink: Boolean(board.shareToken) });
}));

app.get('/api/public/boards/:token', (req, res) => {
  const board = boards.find((b) => b.shareToken && b.shareToken === req.params.token);
  if (!board) return res.status(404).json({ success: false, error: { code: 'BOARD_NOT_FOUND', message: 'Shared board not found' } });
  const detail = boardDetail(board);
  const { ownerId, ...publicDetail } = detail;
  return ok(res, publicDetail);
});

app.post('/api/boards/:boardId/cards/clear-done', authenticate, (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const doneColIds = new Set(columns.filter((c) => c.boardId === board.id && c.title.trim().toLowerCase() === 'done').map((c) => c.id));
  for (const card of [...cards.filter((c) => doneColIds.has(c.columnId))]) removeCardData(card);
  doneColIds.forEach((id) => renormalizeCards(id));
  touchBoard(board);
  ok(res, boardDetail(board));
});

app.get('/api/search', authenticate, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 100);
  if (!q) return ok(res, { cards: [], boards: [] });
  const myBoardIds = new Set(boards.filter((b) => b.ownerId === req.user.id).map((b) => b.id));
  const foundCards = cards
    .filter((c) => myBoardIds.has(c.boardId) && (c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || (c.labels || []).some((l) => l.toLowerCase().includes(q))))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, 20)
    .map((card) => ({
      ...card,
      boardName: boards.find((b) => b.id === card.boardId)?.name || '',
      columnTitle: columns.find((c) => c.id === card.columnId)?.title || '',
    }));
  const foundBoards = boards.filter((b) => b.ownerId === req.user.id && b.name.toLowerCase().includes(q)).map(boardSummary).slice(0, 10);
  return ok(res, { cards: foundCards, boards: foundBoards });
});

// ---------- columns ----------
app.post('/api/boards/:boardId/columns', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const title = cleanString(req.body?.title, 'title', { min: 1, max: 60, required: true });
  if (columns.filter((c) => c.boardId === board.id).length >= 12) fail(400, 'TOO_MANY_COLUMNS', 'A board can have at most 12 columns');
  const maxPos = columns.filter((c) => c.boardId === board.id).reduce((m, c) => Math.max(m, c.position), 0);
  makeColumn(board.id, title, maxPos + 1024);
  touchBoard(board);
  ok(res, boardDetail(board), 201);
}));

app.patch('/api/boards/:boardId/columns/:columnId', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const col = findColumn(board.id, req.params.columnId);
  if (req.body?.title !== undefined) col.title = cleanString(req.body.title, 'title', { min: 1, max: 60, required: true });
  touchBoard(board);
  ok(res, boardDetail(board));
}));

app.delete('/api/boards/:boardId/columns/:columnId', authenticate, (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const col = findColumn(board.id, req.params.columnId);
  if (cards.some((c) => c.columnId === col.id)) fail(409, 'COLUMN_NOT_EMPTY', 'Column is not empty. Move or delete its cards first.');
  columns.splice(columns.indexOf(col), 1);
  renormalizeColumns(board.id);
  touchBoard(board);
  ok(res, boardDetail(board));
}) ;

app.post('/api/boards/:boardId/columns/:columnId/move', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const col = findColumn(board.id, req.params.columnId);
  const direction = req.body?.direction === -1 ? -1 : 1;
  const sorted = columns.filter((c) => c.boardId === board.id).sort(byPosition);
  const idx = sorted.findIndex((c) => c.id === col.id);
  const swapIdx = idx + direction;
  if (swapIdx < 0 || swapIdx >= sorted.length) fail(400, 'OUT_OF_BOUNDS', 'Column is already at the edge');
  const other = sorted[swapIdx];
  const tmp = col.position;
  col.position = other.position;
  other.position = tmp;
  renormalizeColumns(board.id);
  touchBoard(board);
  ok(res, boardDetail(board));
}));

app.post('/api/boards/:boardId/columns/:columnId/sort', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const col = findColumn(board.id, req.params.columnId);
  const by = req.body?.by;
  if (by !== 'dueDate' && by !== 'priority') fail(400, 'VALIDATION_FAILED', "by must be 'dueDate' or 'priority'");
  const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
  const list = cards.filter((c) => c.columnId === col.id).sort(byPosition);
  const dueKey = (c) => (c.dueDate ? 0 : 1);
  list.sort((a, b) => {
    if (by === 'dueDate') {
      return dueKey(a) - dueKey(b) || String(a.dueDate || '').localeCompare(String(b.dueDate || '')) || (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9) || a.position - b.position;
    }
    return (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9) || dueKey(a) - dueKey(b) || String(a.dueDate || '').localeCompare(String(b.dueDate || '')) || a.position - b.position;
  });
  list.forEach((c, i) => { c.position = (i + 1) * 1024; });
  touchBoard(board);
  ok(res, boardDetail(board));
}));

// ---------- cards ----------
app.post('/api/boards/:boardId/cards', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const col = findColumn(board.id, req.body?.columnId);
  const title = cleanString(req.body?.title, 'title', { min: 1, max: 160, required: true });
  const description = cleanString(req.body?.description, 'description', { max: 2000 });
  const priority = cleanPriority(req.body?.priority);
  const dueDate = cleanDueDate(req.body?.dueDate);
  const labels = cleanLabels(req.body?.labels);
  const points = cleanPoints(req.body?.points);
  const maxPos = cards.filter((c) => c.columnId === col.id).reduce((m, c) => Math.max(m, c.position), 0);
  makeCard(board.id, col.id, { title, description, priority, dueDate, labels, points }, maxPos + 1024);
  touchBoard(board);
  ok(res, boardDetail(board), 201);
}));

app.patch('/api/boards/:boardId/cards/:cardId', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const card = findCard(board.id, req.params.cardId);
  const body = req.body || {};
  if (body.title !== undefined) card.title = cleanString(body.title, 'title', { min: 1, max: 160, required: true });
  if (body.description !== undefined) card.description = cleanString(body.description, 'description', { max: 2000 });
  if (body.priority !== undefined) card.priority = cleanPriority(body.priority);
  if (body.dueDate !== undefined) card.dueDate = cleanDueDate(body.dueDate);
  if (body.labels !== undefined) card.labels = cleanLabels(body.labels);
  if (body.points !== undefined) card.points = cleanPoints(body.points);
  if (body.columnId !== undefined && body.columnId !== card.columnId) {
    const target = findColumn(board.id, body.columnId);
    const oldColumnId = card.columnId;
    const maxPos = cards.filter((c) => c.columnId === target.id).reduce((m, c) => Math.max(m, c.position), 0);
    card.columnId = target.id;
    card.position = maxPos + 1024;
    renormalizeCards(oldColumnId);
  }
  card.updatedAt = now();
  touchBoard(board);
  ok(res, boardDetail(board));
}));

app.delete('/api/boards/:boardId/cards/:cardId', authenticate, (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const card = findCard(board.id, req.params.cardId);
  const columnId = card.columnId;
  removeCardData(card);
  renormalizeCards(columnId);
  touchBoard(board);
  ok(res, boardDetail(board));
});

app.post('/api/boards/:boardId/cards/:cardId/duplicate', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const source = findCard(board.id, req.params.cardId);
  const copy = makeCard(board.id, source.columnId, {
    title: `${source.title} (copy)`.slice(0, 160),
    description: source.description,
    priority: source.priority,
    dueDate: source.dueDate,
    labels: source.labels || [],
    points: source.points || 0,
  }, source.position);
  const ordered = cards.filter((c) => c.columnId === source.columnId && c.id !== copy.id).sort(byPosition);
  const at = ordered.findIndex((c) => c.id === source.id);
  ordered.splice(at + 1, 0, copy);
  ordered.forEach((c, i) => { c.position = (i + 1) * 1024; });
  touchBoard(board);
  ok(res, boardDetail(board), 201);
}));

app.get('/api/boards/:boardId/cards/:cardId/comments', authenticate, (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const card = findCard(board.id, req.params.cardId);
  ok(res, comments.filter((c) => c.cardId === card.id).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))));
});

app.post('/api/boards/:boardId/cards/:cardId/comments', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const card = findCard(board.id, req.params.cardId);
  const body = cleanString(req.body?.body, 'body', { min: 1, max: 500, required: true });
  const comment = { id: uid(), boardId: board.id, cardId: card.id, authorId: req.user.id, authorName: req.user.name, body, createdAt: now() };
  comments.push(comment);
  ok(res, comment, 201);
}));

app.delete('/api/boards/:boardId/cards/:cardId/comments/:commentId', authenticate, (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const card = findCard(board.id, req.params.cardId);
  const comment = comments.find((c) => c.id === req.params.commentId && c.boardId === board.id && c.cardId === card.id);
  if (!comment) fail(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  if (comment.authorId !== req.user.id) fail(403, 'FORBIDDEN', 'Only the author can delete this comment');
  comments.splice(comments.indexOf(comment), 1);
  ok(res, { deleted: true });
});

app.post('/api/boards/:boardId/cards/:cardId/move', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const card = findCard(board.id, req.params.cardId);
  const target = findColumn(board.id, req.body?.targetColumnId);
  const targetIndexRaw = Number(req.body?.targetIndex);
  if (!Number.isInteger(targetIndexRaw)) fail(400, 'VALIDATION_FAILED', 'targetIndex must be an integer');
  const sourceColumnId = card.columnId;
  const sameColumn = sourceColumnId === target.id;
  const targetList = cards.filter((c) => c.columnId === target.id && c.id !== card.id).sort(byPosition);
  const clamped = Math.max(0, Math.min(targetIndexRaw, targetList.length));
  targetList.splice(clamped, 0, card);
  card.columnId = target.id;
  targetList.forEach((c, i) => { c.position = (i + 1) * 1024; });
  if (!sameColumn) renormalizeCards(sourceColumnId);
  card.updatedAt = now();
  touchBoard(board);
  ok(res, boardDetail(board));
}));

// ---------- misc ----------
app.get('/api/health', (req, res) => ok(res, { status: 'ok', uptime: process.uptime() }));

app.get('/', (req, res) => {
  if (req.accepts('html')) {
    return res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>FlowBoard API</title><style>body{font-family:system-ui,sans-serif;background:#0A100C;color:#F0F3E4;max-width:720px;margin:40px auto;padding:0 16px;line-height:1.6}code{background:#1B291E;color:#C8F751;padding:2px 6px;border-radius:4px}a{color:#C8F751}</style></head><body><h1>FlowBoard API</h1><p>Kanban demo backend is running. Open the frontend at <a href="http://localhost:5175">http://localhost:5175</a>.</p><ul><li><code>GET /api/health</code></li><li><code>POST /api/auth/register</code> · <code>POST /api/auth/login</code></li><li><code>GET /api/boards</code> (Bearer token)</li></ul></body></html>`);
  }
  return ok(res, { name: 'flowboard-api', status: 'ok' });
});

app.use('/api', (req, res) => res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ success: false, error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' } });
  if (err.type === 'entity.too.large') return res.status(413).json({ success: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  return res.status(status).json({ success: false, error: { code: err.code || 'INTERNAL_ERROR', message: status >= 500 ? 'Internal server error' : err.message } });
});

app.listen(PORT, () => {
  console.log(`🚀 FlowBoard API running at http://localhost:${PORT}`);
  console.log('Demo mode: data is in memory and resets on restart.');
});
