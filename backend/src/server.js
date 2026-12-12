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
const cards = []; // { id, boardId, columnId, title, description, priority, dueDate, position, createdAt, updatedAt }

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
  return {
    ...board,
    columns: columns.filter((c) => c.boardId === board.id).sort(byPosition).map((col) => ({
      ...col,
      cards: cards.filter((c) => c.columnId === col.id).sort(byPosition),
    })),
  };
}
function boardSummary(board) {
  const cols = columns.filter((c) => c.boardId === board.id);
  const colCards = cards.filter((c) => c.boardId === board.id);
  return {
    ...board,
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
function makeCard(boardId, columnId, { title, description = '', priority = 'medium', dueDate = null }, position) {
  const card = { id: uid(), boardId, columnId, title, description, priority, dueDate, position, createdAt: now(), updatedAt: now() };
  cards.push(card);
  return card;
}
function createBoard(ownerId, { name, description = '', sample = false }) {
  const board = { id: uid(), ownerId, name, description, createdAt: now(), updatedAt: now() };
  boards.push(board);
  const todo = makeColumn(board.id, 'To Do', 1024);
  const doing = makeColumn(board.id, 'In Progress', 2048);
  const done = makeColumn(board.id, 'Done', 3072);
  if (sample) {
    makeCard(board.id, todo.id, { title: 'Try dragging this card', description: 'Drag me to another column, or use the move buttons on the card.', priority: 'high', dueDate: datePlus(0) }, 1024);
    makeCard(board.id, todo.id, { title: 'Create a new board', description: 'Use the New Board button in the sidebar. Each board gets three fresh columns.', priority: 'medium', dueDate: datePlus(1) }, 2048);
    makeCard(board.id, todo.id, { title: 'Write down a small task', description: 'Press Add card at the bottom of any column.', priority: 'low', dueDate: null }, 3072);
    makeCard(board.id, doing.id, { title: 'Edit a card to see all fields', description: 'Title, description, priority, due date and column can all be changed.', priority: 'medium', dueDate: datePlus(2) }, 1024);
    makeCard(board.id, doing.id, { title: 'Rename or delete a column', description: 'Column headers have rename and delete controls. Non-empty columns cannot be deleted.', priority: 'low', dueDate: null }, 2048);
    makeCard(board.id, done.id, { title: 'Register your account', description: 'Done — you are now logged in and this sample board is yours.', priority: 'low', dueDate: datePlus(-1) }, 1024);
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

// ---------- boards ----------
app.get('/api/boards', authenticate, (req, res) => {
  const mine = boards.filter((b) => b.ownerId === req.user.id).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  ok(res, mine.map(boardSummary));
});

app.post('/api/boards', authenticate, asyncHandler(async (req, res) => {
  const name = cleanString(req.body?.name, 'name', { min: 1, max: 80, required: true });
  const description = cleanString(req.body?.description, 'description', { max: 300 });
  const board = createBoard(req.user.id, { name, description });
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
  boards.splice(boards.indexOf(board), 1);
  for (let i = columns.length - 1; i >= 0; i--) if (columns[i].boardId === board.id) columns.splice(i, 1);
  for (let i = cards.length - 1; i >= 0; i--) if (cards[i].boardId === board.id) cards.splice(i, 1);
  ok(res, { deleted: true });
});

// ---------- columns ----------
app.post('/api/boards/:boardId/columns', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const title = cleanString(req.body?.title, 'title', { min: 1, max: 60, required: true });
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

// ---------- cards ----------
app.post('/api/boards/:boardId/cards', authenticate, asyncHandler(async (req, res) => {
  const board = findOwnBoard(req, req.params.boardId);
  const col = findColumn(board.id, req.body?.columnId);
  const title = cleanString(req.body?.title, 'title', { min: 1, max: 160, required: true });
  const description = cleanString(req.body?.description, 'description', { max: 2000 });
  const priority = cleanPriority(req.body?.priority);
  const dueDate = cleanDueDate(req.body?.dueDate);
  const maxPos = cards.filter((c) => c.columnId === col.id).reduce((m, c) => Math.max(m, c.position), 0);
  makeCard(board.id, col.id, { title, description, priority, dueDate }, maxPos + 1024);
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
  cards.splice(cards.indexOf(card), 1);
  renormalizeCards(columnId);
  touchBoard(board);
  ok(res, boardDetail(board));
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
