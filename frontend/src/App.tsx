import { useEffect, useMemo, useRef, useState } from 'react';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { api, ApiError, getToken, setToken } from './api';
import type { Accent, AppView, BoardDetail, BoardSummary, Card, ColumnWithCards, DarkBg, Priority, Stats, User } from './types';
import LandingPage from './pages/LandingPage';
import OverviewPage from './pages/OverviewPage';
import InsightsPage from './pages/InsightsPage';
import SettingsPage from './pages/SettingsPage';
import CatSticker from './components/CatSticker';

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'urgent'];
const FILTERS: Array<'all' | Priority> = ['all', ...PRIORITIES];

function todayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function datePlusLocal(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function isDoneTitle(title: string) {
  return title.trim().toLowerCase() === 'done';
}
function dueInfo(card: Card, columnTitle: string): { label: string; overdue: boolean } | null {
  if (!card.dueDate) return null;
  const diff = Math.round((new Date(card.dueDate + 'T00:00:00').getTime() - new Date(todayStr() + 'T00:00:00').getTime()) / 86400000);
  const overdue = diff < 0 && !isDoneTitle(columnTitle);
  const pretty = new Date(card.dueDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const label = diff < 0 ? (isDoneTitle(columnTitle) ? `Due ${pretty}` : `${-diff}d overdue`) : diff === 0 ? 'Due today' : diff === 1 ? 'Due tomorrow' : `Due ${pretty}`;
  return { label, overdue };
}
function initials(name: string) {
  return name.split(/\s+/).map((p) => p[0] || '').slice(0, 2).join('').toUpperCase() || '?';
}
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
function moveCardLocal(detail: BoardDetail, cardId: string, targetColumnId: string, targetIndex: number): BoardDetail {
  const next = structuredClone(detail);
  let moved: Card | undefined;
  for (const col of next.columns) {
    const idx = col.cards.findIndex((c) => c.id === cardId);
    if (idx >= 0) { [moved] = col.cards.splice(idx, 1); break; }
  }
  if (!moved) return next;
  const target = next.columns.find((c) => c.id === targetColumnId);
  if (!target) return next;
  moved.columnId = targetColumnId;
  target.cards.splice(Math.max(0, Math.min(targetIndex, target.cards.length)), 0, moved);
  for (const col of next.columns) col.cards.forEach((c, i) => { c.position = (i + 1) * 1024; });
  return next;
}

function LogoMark() {
  return (
    <svg className="brand-mark" width="38" height="38" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0C2432" />
      <rect x="10" y="12" width="12" height="34" rx="3" fill="#2EFFC0" />
      <rect x="26" y="12" width="12" height="24" rx="3" fill="#FF5A7A" />
      <rect x="42" y="12" width="12" height="40" rx="3" fill="#12A5BC" />
      <rect x="13" y="17" width="6" height="8" rx="1.5" fill="#0C2432" />
      <rect x="45" y="17" width="6" height="8" rx="1.5" fill="#0C2432" />
    </svg>
  );
}

/* ---------------- Login / Register with 3D tilt hero ---------------- */

function LoginScreen({
  onAuthed,
  initialMode = 'register',
  onBack,
}: {
  onAuthed: (user: User) => void;
  initialMode?: 'login' | 'register';
  onBack?: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // 3D tilt: mouse position -> spring-smoothed rotateX/rotateY (no WebGL needed).
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [9, -9]), { stiffness: 140, damping: 18 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-11, 11]), { stiffness: 140, damping: 18 });
  const orbX = useTransform(mx, (v) => v * 52);
  const orbY = useTransform(my, (v) => v * 36);
  const orbX2 = useTransform(mx, (v) => v * -30);

  function handleHeroMouse(e: React.MouseEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = mode === 'register' ? await api.register(name, email, password) : await api.login(email, password);
      onAuthed(data.user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <section className="login-hero" onMouseMove={handleHeroMouse} aria-label="FlowBoard introduction">
        <motion.div className="orb orb-a" style={{ x: orbX, y: orbY }} />
        <motion.div className="orb orb-b" style={{ x: orbX2 }} />
        <motion.div className="orb orb-c" style={{ x: orbY, y: orbX2 }} />
        <div className="hero-copy">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <LogoMark />
            <div>
              <div className="brand-name">FlowBoard</div>
              <div className="brand-tag">kanban in motion</div>
            </div>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, type: 'spring', stiffness: 90, damping: 16 }}>
            Work moves in <span className="hl">flow</span>, not in folders.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, type: 'spring', stiffness: 90, damping: 16 }}>
            A practice Kanban board with a twist — springy cards, a
            ink-teal and mint palette, and a board that feels alive when you drag, filter and finish things.
          </motion.p>
          <div className="hero-points">
            <span>Drag &amp; drop</span><span>Due dates</span><span>Priority power</span><span>Dark mode</span>
          </div>
          <div style={{ marginTop: 18 }}>
            <span className="hand-note">made by a human — probably. drag stuff, break stuff, fix stuff.</span>
          </div>
        </div>

        <div className="stage" aria-hidden="true">
          <motion.div className="tilt-panel" style={{ rotateX, rotateY }}>
            <div className="float-chip a">Done feels great</div>
            <div className="float-chip b">Drag. Drop. Done.</div>
            <div className="tilt-label">Live demo board — move your mouse</div>
            <div className="mini-board">
              <div className="mini-col">
                <h5>To Do</h5>
                <motion.div
                  className="mini-card moving"
                  animate={{ x: [0, 0, 118, 118, 0], rotate: [0, 0, 2, 2, 0] }}
                  transition={{ duration: 4.6, repeat: Infinity, repeatDelay: 0.5, ease: 'easeInOut' }}
                >
                  Drag me anywhere
                </motion.div>
                <div className="mini-card faded">Plan the week</div>
              </div>
              <div className="mini-col">
                <h5>In Progress</h5>
                <div className="mini-card">Adding animations</div>
                <div className="mini-card faded">Review palette</div>
              </div>
              <div className="mini-col">
                <h5>Done</h5>
                <div className="mini-card">Shipped v1</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="login-side">
        <motion.div
          className="login-card"
          initial={{ opacity: 0, y: 26, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 110, damping: 18 }}
        >
          <div className="cat-on-card cat-peek" aria-hidden="true"><CatSticker /></div>
          {onBack && (
            <button type="button" className="text-btn" onClick={onBack} style={{ marginBottom: 8 }}>← Back to home</button>
          )}
          <h2>{mode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
          <p className="sub">
            {mode === 'register'
              ? 'Register in seconds — we will prepare a sample board for you automatically.'
              : 'Log in to pick up right where your boards left off.'}
          </p>
          <div className="auth-tabs" role="tablist" aria-label="Login or register">
            <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>
              {mode === 'login' && <motion.span layoutId="auth-tab-pill" className="auth-tab-pill" transition={{ type: 'spring', stiffness: 320, damping: 28 }} />}
              Log in
            </button>
            <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>
              {mode === 'register' && <motion.span layoutId="auth-tab-pill" className="auth-tab-pill" transition={{ type: 'spring', stiffness: 320, damping: 28 }} />}
              Register
            </button>
          </div>

          <form onSubmit={submit} noValidate>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Name</label>
                <input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Yash" autoComplete="name" required />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
            </div>
            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required />
            </div>
            <AnimatePresence>
              {error && (
                <motion.div className="form-error" role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  {error}
                </motion.div>
              )}
            </AnimatePresence>
            <motion.button className="btn btn-primary" type="submit" disabled={busy} whileTap={{ scale: 0.97 }}>
              {busy ? 'Please wait…' : mode === 'register' ? 'Create account + sample board' : 'Log in'}
            </motion.button>
          </form>
          <p className="login-note">
            Practice demo: accounts and boards live in server memory and reset when the server restarts.
            Passwords are bcrypt-hashed (we are not animals); your token lives in this browser only.
          </p>
        </motion.div>
      </section>
    </div>
  );
}

/* ---------------- Modals ---------------- */

function BoardModal({
  initial, onClose, onSaved, onDeleted,
}: {
  initial: BoardSummary | BoardDetail | null;
  onClose: () => void;
  onSaved: (detail: BoardDetail) => void;
  onDeleted: (boardId: string) => void;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [template, setTemplate] = useState<'blank' | 'study' | 'project' | 'content' | 'sprint'>('blank');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setError(''); setBusy(true);
    try {
      const detail = initial ? await api.updateBoard(initial.id, name, description) : await api.createBoard(name, description, template);
      onSaved(detail);
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  }
  async function remove() {
    if (!initial || !window.confirm(`Delete board "${initial.name}" and all its cards? This cannot be undone.`)) return;
    setError(''); setBusy(true);
    try {
      await api.deleteBoard(initial.id);
      onDeleted(initial.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  }

  return (
    <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="modal-panel" role="dialog" aria-modal="true" aria-label={initial ? 'Edit board' : 'Create board'}
        initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{initial ? 'Edit board' : 'Create a board'}</h2>
        <p className="modal-sub">{initial ? 'Rename or update the description for this board.' : 'Pick a template — columns and starter cards appear instantly. Everything stays editable.'}</p>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="board-name">Board name</label>
            <input id="board-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Study plan" maxLength={80} autoFocus required />
          </div>
          {!initial && (
            <div className="field">
              <label htmlFor="board-template">Template</label>
              <select id="board-template" value={template} onChange={(e) => setTemplate(e.target.value as typeof template)}>
                <option value="blank">Blank — To Do / In Progress / Done</option>
                <option value="study">Study — Backlog / Studying / Revision / Done + starter cards</option>
                <option value="project">Project — Backlog / In Progress / Review / Done + starter cards</option>
                <option value="content">Content — Ideas / Drafting / Editing / Published + starter cards</option>
                <option value="sprint">Sprint — Backlog / Sprint Backlog / Review / Done + story points</option>
              </select>
            </div>
          )}
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="board-desc">Description (optional)</label>
            <textarea id="board-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this board for?" maxLength={300} />
          </div>
          {error && <div className="form-error" role="alert" style={{ marginTop: 14 }}>{error}</div>}
          <div className="modal-actions">
            {initial && <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>Delete board</button>}
            <span className="spacer" />
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create board'}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function CardModal({
  detail, card, currentUserId, onClose, onSaved, onDeleted, onDuplicated, onDetailChange,
}: {
  detail: BoardDetail;
  card: Card;
  currentUserId: string;
  onClose: () => void;
  onSaved: (d: BoardDetail) => void;
  onDeleted: (d: BoardDetail) => void;
  onDuplicated?: (d: BoardDetail) => void;
  onDetailChange?: (d: BoardDetail) => void;
}) {
  const column = detail.columns.find((c) => c.id === card.columnId);
  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description);
  const [priority, setPriority] = useState<Priority>(card.priority);
  const [points, setPoints] = useState<number>(card.points || 0);
  const [dueDate, setDueDate] = useState(card.dueDate || '');
  const [columnId, setColumnId] = useState(card.columnId);
  const [labelsText, setLabelsText] = useState((card.labels || []).join(', '));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cardComments, setCardComments] = useState(() => (detail.comments || []).filter((c) => c.cardId === card.id));
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setError(''); setBusy(true);
    try {
      const labels = [...new Set(labelsText.split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 8);
      const saved = await api.updateCard(detail.id, card.id, { title, description, priority, dueDate: dueDate || null, labels, points, columnId });
      onSaved(saved);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  async function remove() {
    if (!window.confirm(`Delete card "${card.title}"?`)) return;
    setError(''); setBusy(true);
    try { onDeleted(await api.deleteCard(detail.id, card.id)); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  async function duplicate() {
    setError(''); setBusy(true);
    try { (onDuplicated || onSaved)(await api.duplicateCard(detail.id, card.id)); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  async function refreshParent() {
    if (!onDetailChange) return;
    try { onDetailChange(await api.getBoard(detail.id)); } catch { /* comment already applied locally */ }
  }
  async function submitComment() {
    const body = commentDraft.trim();
    if (!body) return;
    setCommentBusy(true);
    try {
      const created = await api.createComment(detail.id, card.id, body);
      setCardComments((prev) => [...prev, created]);
      setCommentDraft('');
      void refreshParent();
    } catch (err) { setError(errorMessage(err)); } finally { setCommentBusy(false); }
  }
  async function removeComment(commentId: string) {
    setCommentBusy(true);
    try {
      await api.deleteComment(detail.id, card.id, commentId);
      setCardComments((prev) => prev.filter((c) => c.id !== commentId));
      void refreshParent();
    } catch (err) { setError(errorMessage(err)); } finally { setCommentBusy(false); }
  }

  return (
    <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="modal-panel" role="dialog" aria-modal="true" aria-label="Edit card"
        initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>Edit card</h2>
        <p className="modal-sub">In <strong>{column?.title || '—'}</strong> · priority and dates update the card badge instantly after save.</p>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="card-title">Title</label>
            <input id="card-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} autoFocus required />
          </div>
          <div className="field">
            <label htmlFor="card-desc">Description</label>
            <textarea id="card-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="Add details, links, notes…" />
          </div>
          <div className="field">
            <label htmlFor="card-priority">Priority</label>
            <select id="card-priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="card-points">Story points</label>
            <select id="card-points" value={points} onChange={(e) => setPoints(Number(e.target.value))}>
              {[0, 1, 2, 3, 5, 8, 13, 20].map((n) => (
                <option key={n} value={n}>{n === 0 ? 'Not estimated (0 pts)' : `${n} pts`}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="card-due">Due date</label>
            <input id="card-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            <div className="due-quick" role="group" aria-label="Quick due dates">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setDueDate(datePlusLocal(0))}>Today</button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setDueDate(datePlusLocal(1))}>Tomorrow</button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setDueDate(datePlusLocal(7))}>Next week</button>
              {dueDate && <button type="button" className="btn btn-ghost btn-small" onClick={() => setDueDate('')}>Clear</button>}
            </div>
          </div>
          <div className="field">
            <label htmlFor="card-labels">Labels <span style={{ fontWeight: 500 }}>(comma separated, max 8)</span></label>
            <input id="card-labels" value={labelsText} onChange={(e) => setLabelsText(e.target.value)} maxLength={200} placeholder="qa, design, urgent-fix" />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="card-column">Column</label>
            <select id="card-column" value={columnId} onChange={(e) => setColumnId(e.target.value)}>
              {detail.columns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          {error && <div className="form-error" role="alert" style={{ marginTop: 14 }}>{error}</div>}
          <div className="comments-block">
            <h3>Comments ({cardComments.length})</h3>
            {cardComments.length === 0 && <p className="filter-note" style={{ margin: '0 0 4px' }}>no comments yet. the void is typing… say something unhinged (kindly).</p>}
            {cardComments.map((comment) => (
              <div key={comment.id} className="comment-item">
                <span className="avatar" style={{ width: 30, height: 30, borderRadius: 10, fontSize: 12 }} aria-hidden="true">{initials(comment.authorName)}</span>
                <div className="comment-body-wrap">
                  <div className="comment-head"><strong>{comment.authorName}</strong> · {new Date(comment.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div>
                  <p className="comment-body">{comment.body}</p>
                </div>
                {comment.authorId === currentUserId && (
                  <button type="button" className="text-btn danger" aria-label="Delete comment" disabled={commentBusy} onClick={() => void removeComment(comment.id)}>✕</button>
                )}
              </div>
            ))}
            <div className="comment-form">
              <input
                value={commentDraft} maxLength={500} placeholder="Write a comment…"
                aria-label="Write a comment"
                onChange={(e) => setCommentDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void submitComment(); } }}
              />
              <button type="button" className="btn btn-primary btn-small" disabled={commentBusy || !commentDraft.trim()} onClick={() => void submitComment()}>Post</button>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>Delete card</button>
            <button type="button" className="btn btn-ghost" onClick={duplicate} disabled={busy}>Duplicate</button>
            <span className="spacer" />
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save card'}</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- Column ---------------- */

interface ColumnProps {
  column: ColumnWithCards;
  columnIndex: number;
  totalColumns: number;
  filterActive: boolean;
  prevColumnCardCount: number | null;
  nextColumnCardCount: number | null;
  prevColumnId: string | null;
  nextColumnId: string | null;
  onRename: (column: ColumnWithCards, title: string) => void;
  onDeleteColumn: (column: ColumnWithCards) => void;
  onMoveColumn: (column: ColumnWithCards, direction: -1 | 1) => void;
  onQuickAdd: (column: ColumnWithCards, title: string) => void;
  onEditCard: (card: Card) => void;
  onDeleteCard: (card: Card) => void;
  onMoveCard: (card: Card, targetColumnId: string, targetIndex: number) => void;
  onSort: (column: ColumnWithCards, by: 'dueDate' | 'priority') => void;
  onCyclePriority: (card: Card) => void;
  commentCounts: Record<string, number>;
}

function ColumnView(props: ColumnProps) {
  const { column, columnIndex } = props;
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState(column.title);

  async function submitQuickAdd() {
    const title = draft.trim();
    if (!title) return;
    setDraft('');
    setComposing(false);
    await props.onQuickAdd(column, title);
    setComposing(true); // keep the composer open for the next card
  }

  return (
    <motion.section
      className={`column tint-${columnIndex % 5}`}
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 120, damping: 20, delay: columnIndex * 0.07 }}
      aria-label={`Column ${column.title}`}
    >
      <div className="column-head">
        <span className="col-dot" aria-hidden="true" />
        {renaming ? (
          <input
            className="inline-input" value={renameDraft} autoFocus aria-label="Rename column"
            onChange={(e) => setRenameDraft(e.target.value)}
            onBlur={() => { setRenaming(false); if (renameDraft.trim() && renameDraft.trim() !== column.title) props.onRename(column, renameDraft.trim()); }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(false); }}
          />
        ) : (
          <h3 className="col-title" title={column.title}>{column.title}</h3>
        )}
        <span className="col-count">{column.cards.length}</span>
        <div className="col-actions">
          <button type="button" className="mini-btn" title="Move column left" aria-label={`Move column ${column.title} left`}
            disabled={columnIndex === 0} onClick={() => props.onMoveColumn(column, -1)}>←</button>
          <button type="button" className="mini-btn" title="Move column right" aria-label={`Move column ${column.title} right`}
            disabled={columnIndex === props.totalColumns - 1} onClick={() => props.onMoveColumn(column, 1)}>→</button>
          <button type="button" className="mini-btn sort-btn" title="Sort cards by due date, soonest first" aria-label={`Sort cards in ${column.title} by due date`}
            disabled={column.cards.length < 2} onClick={() => props.onSort(column, 'dueDate')}>Sort</button>
          <button type="button" className="mini-btn" title="Rename column" aria-label={`Rename column ${column.title}`}
            onClick={() => { setRenameDraft(column.title); setRenaming(true); }}>✎</button>
          <button type="button" className="mini-btn" title="Delete column" aria-label={`Delete column ${column.title}`}
            onClick={() => props.onDeleteColumn(column)}>×</button>
        </div>
      </div>

      <Droppable droppableId={column.id}>
        {(provided, snapshot) => (
          <div
            className={`card-list${snapshot.isDraggingOver ? ' drag-over' : ''}`}
            ref={provided.innerRef}
            {...provided.droppableProps}
          >
            {column.cards.map((card, index) => {
              const due = dueInfo(card, column.title);
              return (
                <Draggable key={card.id} draggableId={card.id} index={index} isDragDisabled={props.filterActive}>
                  {(dragProvided, dragSnapshot) => (
                    <div
                      ref={dragProvided.innerRef}
                      {...dragProvided.draggableProps}
                      {...dragProvided.dragHandleProps}
                      className={`card${dragSnapshot.isDragging ? ' dragging' : ''}`}
                      style={dragProvided.draggableProps.style}
                    >
                      <motion.article
                        className={`card-inner priority-${card.priority}`}
                        style={{ transformPerspective: 700 }}
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 220, damping: 22, delay: Math.min(index * 0.035, 0.3) }}
                        whileHover={{ y: -4, rotate: -0.4, rotateX: 3, rotateY: -2 }}
                      >
                        <div className="card-top">
                          <button
                            type="button"
                            className={`badge priority-${card.priority}`}
                            title="Click to cycle priority"
                            aria-label={`Cycle priority for ${card.title} (currently ${card.priority})`}
                            onClick={() => props.onCyclePriority(card)}
                          >
                            {card.priority}
                          </button>
                          {due && <span className={`due-chip${due.overdue ? ' overdue' : ''}`}>{due.label}</span>}
                          {(props.commentCounts[card.id] || 0) > 0 && <span className="due-chip">{props.commentCounts[card.id]} comments</span>}
                          {(card.points || 0) > 0 && <span className="due-chip" title="Story points">{card.points} pts</span>}
                        </div>
                        <h4 className="card-title">{card.title}</h4>
                        {card.description && <p className="card-desc">{card.description}</p>}
                        {(card.labels || []).length > 0 && (
                          <div className="label-chips">
                            {card.labels.map((label) => <span key={label} className="label-chip">{label}</span>)}
                          </div>
                        )}
                        <div className="card-foot">
                          <div className="move-group" role="group" aria-label={`Move card ${card.title}`}>
                            <button type="button" className="mini-btn" aria-label={`Move ${card.title} up`} title="Move up"
                              disabled={props.filterActive || index === 0}
                              onClick={() => props.onMoveCard(card, column.id, index - 1)}>↑</button>
                            <button type="button" className="mini-btn" aria-label={`Move ${card.title} down`} title="Move down"
                              disabled={props.filterActive || index === column.cards.length - 1}
                              onClick={() => props.onMoveCard(card, column.id, index + 1)}>↓</button>
                            <button type="button" className="mini-btn" aria-label={`Move ${card.title} to previous column`} title="Move to previous column"
                              disabled={props.filterActive || !props.prevColumnId}
                              onClick={() => props.prevColumnId && props.onMoveCard(card, props.prevColumnId, props.prevColumnCardCount ?? 0)}>←</button>
                            <button type="button" className="mini-btn" aria-label={`Move ${card.title} to next column`} title="Move to next column"
                              disabled={props.filterActive || !props.nextColumnId}
                              onClick={() => props.nextColumnId && props.onMoveCard(card, props.nextColumnId, props.nextColumnCardCount ?? 0)}>→</button>
                          </div>
                          <button type="button" className="text-btn" onClick={() => props.onEditCard(card)}>Edit</button>
                          <button type="button" className="text-btn danger" aria-label={`Delete ${card.title}`} onClick={() => props.onDeleteCard(card)}>✕</button>
                        </div>
                      </motion.article>
                    </div>
                  )}
                </Draggable>
              );
            })}
            {provided.placeholder}
            {column.cards.length === 0 && <p className="filter-note" style={{ textAlign: 'center', padding: '6px 0' }}>No cards here. Suspiciously quiet.</p>}
          </div>
        )}
      </Droppable>

      <div className="column-foot">
        {composing ? (
          <div className="composer">
            <textarea
              className="composer-input" rows={2} value={draft} autoFocus placeholder="Card title… (tiny cards, big dreams)"
              aria-label={`New card title in ${column.title}`}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submitQuickAdd(); } if (e.key === 'Escape') setComposing(false); }}
            />
            <div className="composer-actions">
              <button type="button" className="btn btn-primary btn-small" onClick={() => void submitQuickAdd()} disabled={!draft.trim()}>Add card</button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => { setComposing(false); setDraft(''); }}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="add-card-btn" onClick={() => setComposing(true)}>+ Add a card</button>
        )}
      </div>
    </motion.section>
  );
}

/* ---------------- Public shared board (read-only) ---------------- */

function PublicBoardView({ detail, onBack }: { detail: BoardDetail; onBack: () => void }) {
  const total = detail.columns.reduce((n, c) => n + c.cards.length, 0);
  return (
    <div className="public-wrap">
      <div className="brand" style={{ marginBottom: 18 }}>
        <LogoMark />
        <div>
          <div className="brand-name">FlowBoard</div>
          <div className="brand-tag">shared board — looking only</div>
        </div>
      </div>
      <div className="public-banner">
        <span className="hand-note">someone shared this with you —</span>
        <span>You can look around, but you cannot move, edit or delete anything here.</span>
        <span className="spacer" />
        <button type="button" className="btn btn-primary btn-small" onClick={onBack}>Make my own board</button>
      </div>
      <h1 style={{ margin: '4px 0 6px', fontSize: 34 }}>{detail.name}</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 18px' }}>{detail.description || 'No description.'} · {total} cards</p>
      <div className="public-columns">
        {detail.columns.map((col, i) => (
          <section key={col.id} className={`column tint-${i % 5}`} aria-label={`Column ${col.title}`}>
            <div className="column-head">
              <span className="col-dot" aria-hidden="true" />
              <h3 className="col-title">{col.title}</h3>
              <span className="col-count">{col.cards.length}</span>
            </div>
            <div className="card-list" style={{ overflow: 'visible', maxHeight: 'none' }}>
              {col.cards.map((card) => {
                const due = dueInfo(card, col.title);
                return (
                  <article key={card.id} className={`card-inner priority-${card.priority}`}>
                    <div className="card-top">
                      <span className={`badge priority-${card.priority}`}>{card.priority}</span>
                      {due && <span className={`due-chip${due.overdue ? ' overdue' : ''}`}>{due.label}</span>}
                    </div>
                    <h4 className="card-title">{card.title}</h4>
                    {card.description && <p className="card-desc" style={{ WebkitLineClamp: 4 }}>{card.description}</p>}
                    {(card.labels || []).length > 0 && (
                      <div className="label-chips">{card.labels.map((label) => <span key={label} className="label-chip">{label}</span>)}</div>
                    )}
                  </article>
                );
              })}
              {col.cards.length === 0 && <p className="filter-note" style={{ textAlign: 'center' }}>No cards here. Suspiciously quiet.</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/* ---------------- App ---------------- */

export default function App() {
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('flowboard-theme') || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const [accent, setAccent] = useState<Accent>(() => {
    const saved = localStorage.getItem('flowboard-accent');
    return saved === 'coral' || saved === 'sky' || saved === 'amber' ? saved : 'mint';
  });
  const [darkBg, setDarkBg] = useState<DarkBg>(() => {
    const saved = localStorage.getItem('flowboard-darkbg');
    return saved === 'midnight' || saved === 'charcoal' || saved === 'black' || saved === 'teal' ? saved : 'forest';
  });
  const [view, setView] = useState<AppView>(() => {
    const saved = localStorage.getItem('flowboard-view');
    return saved === 'board' || saved === 'insights' || saved === 'settings' ? saved : 'overview';
  });
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [serverStats, setServerStats] = useState<Stats | null>(null);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareToken] = useState(() => new URLSearchParams(window.location.search).get('share'));
  const [publicBoard, setPublicBoard] = useState<BoardDetail | null>(null);
  const [publicState, setPublicState] = useState<'loading' | 'ready' | 'error'>(shareToken ? 'loading' : 'ready');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState<boolean>(() => Boolean(getToken()));
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<BoardDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [boardModal, setBoardModal] = useState<null | 'create' | 'edit'>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const [toast, setToast] = useState<{ id: number; message: string; type: 'ok' | 'error' } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('flowboard-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    localStorage.setItem('flowboard-accent', accent);
  }, [accent]);

  useEffect(() => {
    document.documentElement.dataset.darkbg = darkBg;
    localStorage.setItem('flowboard-darkbg', darkBg);
  }, [darkBg]);

  useEffect(() => {
    localStorage.setItem('flowboard-view', view);
  }, [view]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, user]);

  useEffect(() => {
    if (!shareToken) return;
    api.getPublicBoard(shareToken)
      .then((d) => { setPublicBoard(d); setPublicState('ready'); })
      .catch(() => setPublicState('error'));
  }, [shareToken]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || view !== 'board') return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);

  function showToast(message: string, type: 'ok' | 'error' = 'ok') {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, type });
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }
  function handleError(err: unknown) {
    if (err instanceof ApiError && err.status === 401) { logout(); return; }
    showToast(errorMessage(err), 'error');
  }

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then((me) => setUser(me))
      .catch(() => setToken(null))
      .finally(() => setBooting(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadBoards = async (preferredId?: string) => {
    const list = await api.listBoards();
    setBoards(list);
    setSelectedId((prev) => {
      const wanted = preferredId || prev || localStorage.getItem('flowboard-board-id');
      return list.some((b) => b.id === wanted) ? wanted! : list[0]?.id || null;
    });
    return list;
  };

  const refreshStats = async () => {
    try { setServerStats(await api.getStats()); } catch { /* board errors surface via their own handlers */ }
  };

  useEffect(() => {
    if (user) { loadBoards().then(() => refreshStats()).catch(handleError); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (user && (view === 'overview' || view === 'insights')) { void refreshStats(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    if (!user || !selectedId) { setDetail(null); return; }
    localStorage.setItem('flowboard-board-id', selectedId);
    setSearch(''); setPriorityFilter('all'); setShareLink(null);
    setLoadingDetail(true);
    api.getBoard(selectedId)
      .then(setDetail)
      .catch(handleError)
      .finally(() => setLoadingDetail(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, user]);

  function logout() {
    setToken(null);
    localStorage.removeItem('flowboard-board-id');
    setUser(null); setBoards([]); setDetail(null); setSelectedId(null);
    setServerStats(null); setView('overview'); setShowAuth(false);
  }

  const filterActive = search.trim() !== '' || priorityFilter !== 'all';

  const filteredColumns: ColumnWithCards[] = useMemo(() => {
    if (!detail) return [];
    const q = search.trim().toLowerCase();
    return detail.columns.map((col) => ({
      ...col,
      cards: col.cards.filter((card) =>
        (priorityFilter === 'all' || card.priority === priorityFilter) &&
        (!q || card.title.toLowerCase().includes(q) || card.description.toLowerCase().includes(q)),
      ),
    }));
  }, [detail, search, priorityFilter]);

  const boardStats = useMemo(() => {
    if (!detail) return { total: 0, done: 0, overdue: 0, totalPoints: 0, donePoints: 0 };
    let total = 0; let done = 0; let overdue = 0; let totalPoints = 0; let donePoints = 0;
    for (const col of detail.columns) {
      for (const card of col.cards) {
        total += 1;
        totalPoints += card.points || 0;
        if (isDoneTitle(col.title)) { done += 1; donePoints += card.points || 0; }
        else if (card.dueDate && card.dueDate < todayStr()) overdue += 1;
      }
    }
    return { total, done, overdue, totalPoints, donePoints };
  }, [detail]);

  const commentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of detail?.comments || []) counts[c.cardId] = (counts[c.cardId] || 0) + 1;
    return counts;
  }, [detail]);

  function applyDetail(next: BoardDetail) {
    setDetail(next);
    loadBoards(next.id).catch(() => undefined);
    void refreshStats();
  }

  async function moveCardAndApply(card: Card, targetColumnId: string, targetIndex: number) {
    if (!detail) return;
    const snapshot = structuredClone(detail);
    setDetail(moveCardLocal(detail, card.id, targetColumnId, targetIndex));
    try {
      applyDetail(await api.moveCard(detail.id, card.id, targetColumnId, targetIndex));
    } catch (err) {
      setDetail(snapshot);
      handleError(err);
    }
  }

  function onDragEnd(result: DropResult) {
    if (!detail || filterActive || !result.destination) return;
    if (result.destination.droppableId === result.source.droppableId && result.destination.index === result.source.index) return;
    const sourceCol = detail.columns.find((c) => c.id === result.source.droppableId);
    const card = sourceCol?.cards[result.source.index];
    if (!card) return;
    void moveCardAndApply(card, result.destination.droppableId, result.destination.index);
  }

  async function submitNewColumn() {
    if (!detail || !newColumnTitle.trim()) return;
    try {
      const next = await api.createColumn(detail.id, newColumnTitle.trim());
      setNewColumnTitle(''); setAddingColumn(false);
      applyDetail(next);
      showToast('column added. fancy fancy.');
    } catch (err) { handleError(err); }
  }

  if (booting) {
    return (
      <div className="loading-screen">
        <div className="spinner" aria-hidden="true" />
        <span>Loading your boards…</span>
      </div>
    );
  }
  if (shareToken) {
    const goHome = () => window.history.replaceState(null, '', window.location.pathname);
    if (publicState === 'error') {
      return (
        <div className="loading-screen">
          <LogoMark />
          <p>This share link is not live any more — the owner may have turned it off. it ghosted you.</p>
          <button type="button" className="btn btn-primary" onClick={goHome}>Go to FlowBoard home</button>
        </div>
      );
    }
    if (!publicBoard) {
      return (
        <div className="loading-screen">
          <div className="spinner" aria-hidden="true" />
          <span>Opening shared board…</span>
        </div>
      );
    }
    return <PublicBoardView detail={publicBoard} onBack={goHome} />;
  }

  if (!user) {
    if (!showAuth) {
      return (
        <LandingPage
          theme={theme}
          hasToken={Boolean(getToken())}
          darkBg={darkBg}
          onDarkBgChange={setDarkBg}
          onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          onStart={(mode) => { setAuthMode(mode); setShowAuth(true); }}
        />
      );
    }
    return (
      <LoginScreen
        initialMode={authMode}
        onBack={() => setShowAuth(false)}
        onAuthed={(u) => { setUser(u); setShowAuth(false); setView('overview'); }}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand">
            <LogoMark />
            <div>
              <div className="brand-name">FlowBoard</div>
              <div className="brand-tag">kanban in motion</div>
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setBoardModal('create')}>+ New board</button>
          <nav className="side-nav" aria-label="Main pages">
            {([['overview', 'Overview'], ['board', 'Board'], ['insights', 'Insights'], ['settings', 'Settings']] as Array<[AppView, string]>).map(([v, label]) => (
              <button
                key={v} type="button"
                className={`nav-item${view === v ? ' active' : ''}`}
                onClick={() => setView(v)}
                aria-current={view === v ? 'page' : undefined}
              >
                {view === v && (
                  <motion.span layoutId="side-nav-pill" className="nav-pill" transition={{ type: 'spring', stiffness: 320, damping: 28 }} />
                )}
                <span className="nav-dot" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="board-list" aria-label="Your boards">
            <div className="board-list-label">Your boards</div>
            {boards.length === 0 && <p className="filter-note" style={{ padding: '0 6px' }}>No boards yet.</p>}
            {boards.map((b, i) => (
              <motion.button
                key={b.id} type="button"
                className={`board-item${b.id === selectedId ? ' active' : ''}`}
                onClick={() => { setSelectedId(b.id); setView('board'); }}
                initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05, type: 'spring', stiffness: 180, damping: 22 }}
                whileHover={{ x: 4 }} whileTap={{ scale: 0.98 }}
                aria-current={b.id === selectedId ? 'true' : undefined}
              >
                <span className="board-item-name">{b.name}</span>
                <span className="board-item-meta">{b.cardCount} cards · {b.doneCount} done</span>
              </motion.button>
            ))}
          </div>
          <div className="sidebar-footer">
            <div className="user-chip">
              <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
              <span className="user-meta">
                <span className="user-meta-name">{user.name}</span><br />
                <span className="user-meta-email">{user.email}</span>
              </span>
            </div>
            <div className="icon-row">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle dark mode">
                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
              <button type="button" className="btn btn-ghost btn-small" onClick={logout}>Log out</button>
            </div>
          </div>
        </aside>

        <main className="main">
          <div className="mobile-boards">
            <select className="mobile-select" value={selectedId || ''} onChange={(e) => { setSelectedId(e.target.value || null); setView('board'); }} aria-label="Choose board">
              {boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <button type="button" className="btn btn-primary btn-small" onClick={() => setBoardModal('create')}>+ New</button>
          </div>

          {view === 'overview' ? (
            <OverviewPage
              user={user}
              boards={boards}
              stats={serverStats}
              onOpenBoard={(id) => { setSelectedId(id); setView('board'); }}
              onNewBoard={() => setBoardModal('create')}
            />
          ) : view === 'insights' ? (
            <InsightsPage
              stats={serverStats}
              onOpenBoard={(id) => { setSelectedId(id); setView('board'); }}
            />
          ) : view === 'settings' ? (
            <SettingsPage
              user={user}
              theme={theme}
              accent={accent}
              onThemeChange={setTheme}
              onAccentChange={setAccent}
              darkBg={darkBg}
              onDarkBgChange={setDarkBg}
              onNameSaved={(u) => setUser(u)}
              onResetDone={(d) => {
                setDetail(d);
                setSelectedId(d.id);
                loadBoards(d.id).catch(() => undefined);
                void refreshStats();
                setView('overview');
              }}
              onLogout={logout}
              notify={(msg, type) => showToast(msg, type)}
            />
          ) : !selectedId || boards.length === 0 ? (
            <div className="empty-state">
              <LogoMark />
              <h2>No board selected</h2>
              <p>Create your first board — three columns appear instantly, then make it yours.</p>
              <button type="button" className="btn btn-primary" onClick={() => setBoardModal('create')}>Create a board</button>
            </div>
          ) : loadingDetail || !detail ? (
            <div className="loading-screen">
              <div className="spinner" aria-hidden="true" />
              <span>Loading board…</span>
            </div>
          ) : (
            <motion.div key={detail.id} initial={{ opacity: 0, x: 26 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 20 }}>
              <div className="board-header">
                <div className="board-title-block">
                  <h1>{detail.name}</h1>
                  <p>{detail.description || 'No description yet — use Edit board to add one.'}</p>
                  {detail.columns.some((c) => c.title.toLowerCase().includes('sprint')) && (
                    <span className="hand-note" style={{ marginTop: 6 }}>sprint mode: on. standup at 10 — cameras off pls, we’re shy.</span>
                  )}
                  {boardStats.total > 0 && boardStats.done === boardStats.total && (
                    <span className="hand-note" style={{ marginTop: 6 }}>everything done?? screenshot this moment.</span>
                  )}
                </div>
                <div className="board-actions">
                  <button
                    type="button" className="btn btn-ghost" disabled={shareBusy}
                    onClick={async () => {
                      setShareBusy(true);
                      try {
                        const r = await api.setShare(detail.id, true);
                        const link = `${window.location.origin}/?share=${r.shareToken}`;
                        setShareLink(link);
                        setDetail({ ...detail, hasShareLink: true });
                        try {
                          await navigator.clipboard.writeText(link);
                          showToast('Share link copied — anyone with it can view');
                        } catch {
                          showToast('Share link ready below — copy it manually');
                        }
                      } catch (err) { handleError(err); } finally { setShareBusy(false); }
                    }}
                  >
                    Share board
                  </button>
                  <button
                    type="button" className="btn btn-ghost"
                    onClick={async () => {
                      try {
                        const copy = await api.duplicateBoard(detail.id);
                        setSelectedId(copy.id);
                        applyDetail(copy);
                        showToast('Board duplicated');
                      } catch (err) { handleError(err); }
                    }}
                  >
                    Duplicate board
                  </button>
                  {boardStats.done > 0 && (
                    <button
                      type="button" className="btn btn-ghost"
                      onClick={async () => {
                        if (!window.confirm(`Remove all ${boardStats.done} done card${boardStats.done === 1 ? '' : 's'} from this board?`)) return;
                        try { applyDetail(await api.clearDone(detail.id)); showToast('Done cards cleared — tidy!'); }
                        catch (err) { handleError(err); }
                      }}
                    >
                      Clear done ({boardStats.done})
                    </button>
                  )}
                  <button
                    type="button" className="btn btn-ghost"
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(detail, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${detail.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'board'}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      showToast('Board exported as JSON');
                    }}
                  >
                    Export JSON
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => window.print()}>Print board</button>
                  <button type="button" className="btn btn-ghost" onClick={() => setBoardModal('edit')}>Edit board</button>
                </div>
              </div>

              <AnimatePresence>
                {shareLink && (
                  <motion.div
                    className="share-panel"
                    initial={{ opacity: 0, y: -8, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
                    transition={{ type: 'spring', stiffness: 240, damping: 22 }}
                  >
                    <input readOnly value={shareLink} aria-label="Share link" onFocus={(e) => e.target.select()} />
                    <button
                      type="button" className="btn btn-primary btn-small"
                      onClick={async () => {
                        try { await navigator.clipboard.writeText(shareLink); showToast('Link copied'); }
                        catch { showToast('Select the link and copy it manually'); }
                      }}
                    >
                      Copy link
                    </button>
                    <button
                      type="button" className="btn btn-danger btn-small" disabled={shareBusy}
                      onClick={async () => {
                        setShareBusy(true);
                        try {
                          await api.setShare(detail.id, false);
                          setShareLink(null);
                          setDetail({ ...detail, hasShareLink: false });
                          loadBoards(detail.id).catch(() => undefined);
                          showToast('Share link turned off');
                        } catch (err) { handleError(err); } finally { setShareBusy(false); }
                      }}
                    >
                      Turn off link
                    </button>
                    <span className="share-note">Anyone with this link can look at the board — no account, no editing. Turn it off any time.</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="stats-row" aria-label="Board statistics">
                <motion.span className="stat-chip" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.05, type: 'spring', stiffness: 220, damping: 18 }}>
                  <span className="dot" /><span className="stat-value">{boardStats.total}</span><span className="stat-label">cards</span>
                </motion.span>
                <motion.span className="stat-chip stat-done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.12, type: 'spring', stiffness: 220, damping: 18 }}>
                  <span className="dot" /><span className="stat-value">{boardStats.done}</span><span className="stat-label">done</span>
                </motion.span>
                <motion.span className="stat-chip stat-overdue" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.19, type: 'spring', stiffness: 220, damping: 18 }}>
                  <span className="dot" /><span className="stat-value">{boardStats.overdue}</span><span className="stat-label">overdue</span>
                </motion.span>
                {boardStats.totalPoints > 0 && (
                  <motion.span className="stat-chip" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.26, type: 'spring', stiffness: 220, damping: 18 }}>
                    <span className="dot" /><span className="stat-value">{boardStats.donePoints}/{boardStats.totalPoints}</span><span className="stat-label">pts done</span>
                  </motion.span>
                )}
              </div>

              <div className="toolbar">
                <div className="search-box">
                  <input ref={searchInputRef} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search cards by title or description…" aria-label="Search cards" />
                </div>
                <select className="filter-select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as 'all' | Priority)} aria-label="Filter by priority">
                  {FILTERS.map((f) => <option key={f} value={f}>{f === 'all' ? 'All priorities' : f[0].toUpperCase() + f.slice(1)}</option>)}
                </select>
                {filterActive
                  ? <span className="filter-note">Filtering — drag &amp; move buttons are paused so order stays correct. Clear search to reorder.</span>
                  : <span className="filter-note">Tip: press <strong>/</strong> to search · <strong>Esc</strong> closes dialogs</span>}
              </div>

              <DragDropContext onDragEnd={onDragEnd}>
                <div className="columns-scroll">
                  <div className="columns">
                    {filteredColumns.map((col, i) => {
                      const prevCol = detail.columns[i - 1];
                      const nextCol = detail.columns[i + 1];
                      return (
                        <ColumnView
                          key={col.id}
                          column={col}
                          columnIndex={i}
                          totalColumns={detail.columns.length}
                          filterActive={filterActive}
                          prevColumnId={prevCol?.id || null}
                          nextColumnId={nextCol?.id || null}
                          prevColumnCardCount={prevCol ? prevCol.cards.length : null}
                          nextColumnCardCount={nextCol ? nextCol.cards.length : null}
                          onRename={async (column, title) => {
                            try { applyDetail(await api.renameColumn(detail.id, column.id, title)); }
                            catch (err) { handleError(err); }
                          }}
                          onDeleteColumn={async (column) => {
                            if (!window.confirm(`Delete column "${column.title}"? It must be empty.`)) return;
                            try {
                              applyDetail(await api.deleteColumn(detail.id, column.id));
                              showToast('Column deleted');
                            } catch (err) { handleError(err); }
                          }}
                          onMoveColumn={async (column, direction) => {
                            try { applyDetail(await api.moveColumn(detail.id, column.id, direction)); }
                            catch (err) { handleError(err); }
                          }}
                          onQuickAdd={async (column, title) => {
                            try { applyDetail(await api.createCard(detail.id, column.id, title)); }
                            catch (err) { handleError(err); }
                          }}
                          onEditCard={(card) => setEditingCard(card)}
                          onDeleteCard={async (card) => {
                            if (!window.confirm(`Delete card "${card.title}"?`)) return;
                            try { applyDetail(await api.deleteCard(detail.id, card.id)); showToast('yeeted. gone forever.'); }
                            catch (err) { handleError(err); }
                          }}
                          onMoveCard={(card, targetColumnId, targetIndex) => { void moveCardAndApply(card, targetColumnId, targetIndex); }}
                          onSort={async (column, by) => {
                            try { applyDetail(await api.sortColumn(detail.id, column.id, by)); showToast('Column sorted by due date'); }
                            catch (err) { handleError(err); }
                          }}
                          commentCounts={commentCounts}
                          onCyclePriority={async (card) => {
                            const next = PRIORITIES[(PRIORITIES.indexOf(card.priority) + 1) % PRIORITIES.length];
                            try {
                              applyDetail(await api.updateCard(detail.id, card.id, {
                                title: card.title, description: card.description, priority: next,
                                dueDate: card.dueDate, labels: card.labels || [], points: card.points || 0, columnId: card.columnId,
                              }));
                            } catch (err) { handleError(err); }
                          }}
                        />
                      );
                    })}

                    <div className="add-column">
                      {addingColumn ? (
                        <form className="add-column-form" onSubmit={(e) => { e.preventDefault(); void submitNewColumn(); }}>
                          <input
                            className="add-column-input" value={newColumnTitle} autoFocus placeholder="Column name"
                            aria-label="New column name" maxLength={60}
                            onChange={(e) => setNewColumnTitle(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Escape') setAddingColumn(false); }}
                          />
                          <div className="composer-actions">
                            <button type="submit" className="btn btn-primary btn-small" disabled={!newColumnTitle.trim()}>Add column</button>
                            <button type="button" className="btn btn-ghost btn-small" onClick={() => setAddingColumn(false)}>Cancel</button>
                          </div>
                        </form>
                      ) : (
                        <button type="button" className="add-column-btn" onClick={() => setAddingColumn(true)}>+ Add a column</button>
                      )}
                    </div>
                  </div>
                </div>
              </DragDropContext>
            </motion.div>
          )}
        </main>
      </div>

      <AnimatePresence>
        {boardModal && (
          <BoardModal
            key={boardModal + (selectedId || 'none')}
            initial={boardModal === 'edit' ? detail || boards.find((b) => b.id === selectedId) || null : null}
            onClose={() => setBoardModal(null)}
            onSaved={(saved) => {
              setBoardModal(null);
              setSelectedId(saved.id);
              applyDetail(saved);
              showToast(boardModal === 'edit' ? 'Board updated' : 'Board created — go wild');
            }}
            onDeleted={(boardId) => {
              setBoardModal(null);
              setDetail(null);
              setSelectedId(null);
              setBoards((prev) => prev.filter((b) => b.id !== boardId));
              loadBoards().catch(() => undefined);
              showToast('Board deleted');
            }}
          />
        )}
        {editingCard && detail && (
          <CardModal
            key={editingCard.id}
            detail={detail}
            card={detail.columns.flatMap((c) => c.cards).find((c) => c.id === editingCard.id) || editingCard}
            currentUserId={user.id}
            onDetailChange={(d) => applyDetail(d)}
            onClose={() => setEditingCard(null)}
            onSaved={(saved) => { setEditingCard(null); applyDetail(saved); showToast('saved ✓ no thoughts, just vibes'); }}
            onDeleted={(saved) => { setEditingCard(null); applyDetail(saved); showToast('yeeted. gone forever.'); }}
            onDuplicated={(saved) => { setEditingCard(null); applyDetail(saved); showToast('Duplicated. Twinsies.'); }}
          />
        )}
      </AnimatePresence>

      <div className="toast-wrap" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id} className={`toast${toast.type === 'error' ? ' error' : ''}`} role={toast.type === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: 16, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            >
              {toast.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
