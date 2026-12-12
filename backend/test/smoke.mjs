#!/usr/bin/env node
/**
 * Backend smoke tests: spawns the real server on a test port and exercises
 * auth, privacy, CRUD, templates, duplicate, stats and reset-demo utilities.
 * Run with: npm test   (in backend/)
 */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, '..');
const PORT = 3217;
const BASE = `http://localhost:${PORT}/api`;

const child = spawn(process.execPath, ['src/server.js'], {
  cwd: backendDir,
  env: { ...process.env, PORT: String(PORT), JWT_SECRET: 'test-secret-at-least-32-chars-long!!', BCRYPT_SALT_ROUNDS: '4' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let childLog = '';
child.stdout.on('data', (d) => { childLog += d; });
child.stderr.on('data', (d) => { childLog += d; });

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

async function req(method, url, { token, body } = {}) {
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function waitForHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`server did not start.\n${childLog}`);
}

try {
  await waitForHealth();
  console.log('FlowBoard backend smoke tests');

  const email = `smoke-${Date.now()}@flowboard.local`;
  let r = await req('GET', '/health');
  check('health ok', () => assert.equal(r.status, 200));

  r = await req('POST', '/auth/register', { body: { name: 'Smoke User', email, password: 'short' } });
  check('weak password rejected (400)', () => assert.equal(r.status, 400));

  r = await req('POST', '/auth/register', { body: { name: 'Smoke User', email, password: 'smoke1234' } });
  check('register works (201 + token)', () => {
    assert.equal(r.status, 201);
    assert.ok(r.json.data.accessToken);
    assert.equal(r.json.data.user.email, email);
  });
  const token = r.json.data.accessToken;
  const userId = r.json.data.user.id;

  r = await req('POST', '/auth/register', { body: { name: 'Smoke User', email, password: 'smoke1234' } });
  check('duplicate email blocked (409)', () => assert.equal(r.status, 409));

  r = await req('POST', '/auth/login', { body: { email, password: 'wrong-pass-1' } });
  check('wrong password rejected (401)', () => assert.equal(r.status, 401));

  r = await req('GET', '/boards');
  check('boards require token (401)', () => assert.equal(r.status, 401));

  r = await req('GET', '/boards', { token });
  check('sample board auto-created on register', () => {
    assert.equal(r.status, 200);
    assert.equal(r.json.data.length, 1);
    assert.equal(r.json.data[0].name, 'Getting Started');
    assert.equal(r.json.data[0].cardCount, 6);
  });
  const sampleBoardId = r.json.data[0].id;

  r = await req('PATCH', '/auth/me', { token, body: { name: 'Renamed User' } });
  check('PATCH /auth/me renames user', () => {
    assert.equal(r.status, 200);
    assert.equal(r.json.data.name, 'Renamed User');
    assert.equal(r.json.data.id, userId);
  });

  r = await req('POST', '/boards', { token, body: { name: 'Study Plan', template: 'study' } });
  check('template board created with 4 columns', () => {
    assert.equal(r.status, 201);
    assert.equal(r.json.data.columns.length, 4);
    assert.equal(r.json.data.columns[0].title, 'Backlog');
    const total = r.json.data.columns.reduce((n, c) => n + c.cards.length, 0);
    assert.ok(total >= 4, `expected template cards, got ${total}`);
  });
  const studyBoard = r.json.data;
  const firstCol = studyBoard.columns[0];
  const firstCard = firstCol.cards[0];

  r = await req('POST', `/boards/${studyBoard.id}/cards/${firstCard.id}/duplicate`, { token });
  check('duplicate card inserted after original', () => {
    assert.equal(r.status, 201);
    const col = r.json.data.columns.find((c) => c.id === firstCol.id);
    assert.equal(col.cards[0].id, firstCard.id);
    assert.equal(col.cards[1].title, `${firstCard.title} (copy)`);
  });

  r = await req('PATCH', `/boards/${studyBoard.id}/cards/${firstCard.id}`, { token, body: { priority: 'banana' } });
  check('invalid priority rejected (400)', () => assert.equal(r.status, 400));

  r = await req('DELETE', `/boards/${studyBoard.id}/columns/${firstCol.id}`, { token });
  check('non-empty column delete blocked (409)', () => assert.equal(r.status, 409));

  r = await req('POST', `/boards/${studyBoard.id}/columns`, { token, body: { title: 'Temp Col' } });
  const tempCol = r.json.data.columns.find((c) => c.title === 'Temp Col');
  check('create column works', () => assert.ok(tempCol));
  r = await req('DELETE', `/boards/${studyBoard.id}/columns/${tempCol.id}`, { token });
  check('empty column delete works (200)', () => {
    assert.equal(r.status, 200);
    assert.ok(!r.json.data.columns.some((c) => c.id === tempCol.id));
  });

  r = await req('GET', '/stats', { token });
  check('stats aggregate has counts + upcoming', () => {
    assert.equal(r.status, 200);
    assert.equal(r.json.data.totalBoards, 2);
    assert.ok(r.json.data.totalCards >= 10);
    assert.ok(r.json.data.byPriority.high >= 1);
    assert.ok(Array.isArray(r.json.data.upcoming));
    assert.ok(Array.isArray(r.json.data.byColumn));
  });

  const email2 = `other-${Date.now()}@flowboard.local`;
  r = await req('POST', '/auth/register', { body: { name: 'Other User', email: email2, password: 'smoke1234' } });
  const token2 = r.json.data.accessToken;
  r = await req('GET', `/boards/${sampleBoardId}`, { token: token2 });
  check('other user cannot see private board (404)', () => assert.equal(r.status, 404));
  r = await req('GET', '/stats', { token: token2 });
  check('stats are per-user (other user sees only own sample)', () => {
    assert.equal(r.status, 200);
    assert.equal(r.json.data.totalBoards, 1);
  });

  r = await req('POST', '/auth/me/reset-demo', { token });
  check('reset-demo restores single sample board', () => {
    assert.equal(r.status, 200);
    assert.equal(r.json.data.name, 'Getting Started');
    assert.equal(r.json.data.columns.reduce((n, c) => n + c.cards.length, 0), 6);
  });
  r = await req('GET', '/boards', { token });
  check('after reset only one board remains', () => assert.equal(r.json.data.length, 1));

  console.log(`\nAll ${passed} backend checks passed.`);
} finally {
  child.kill();
}

process.exit(0);
