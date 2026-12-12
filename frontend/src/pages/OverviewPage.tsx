import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import TiltCard from '../components/TiltCard';
import { api } from '../api';
import CatSticker from '../components/CatSticker';
import type { BoardSummary, SearchResults, Stats, User } from '../types';

function todayLocalStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fmtDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function progressPct(board: BoardSummary): number {
  if (!board.cardCount) return 0;
  return Math.round((board.doneCount / board.cardCount) * 100);
}

export default function OverviewPage({
  user,
  boards,
  stats,
  onOpenBoard,
  onNewBoard,
}: {
  user: User;
  boards: BoardSummary[];
  stats: Stats | null;
  onOpenBoard: (id: string) => void;
  onNewBoard: () => void;
}) {
  const firstName = user.name.split(/\s+/)[0] || 'there';
  const upcoming = stats?.upcoming || [];
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults(null); return; }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api.search(q).then((r) => { if (!cancelled) setResults(r); }).catch(() => { if (!cancelled) setResults({ cards: [], boards: [] }); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [query]);

  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 20 }}>
      <div className="page-head">
        <div>
          <span className="section-eyebrow">Overview</span>
          <h1>Good to see you, {firstName}.</h1>
          <p>Here is everything moving across your boards right now.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNewBoard}>+ New board</button>
      </div>

      <div className="search-box" style={{ maxWidth: 460, marginBottom: 18 }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search all boards and cards… (2+ letters)" aria-label="Search all boards and cards" />
      </div>
      {query.trim().length >= 2 && results && (
        <div className="panel search-results" style={{ marginBottom: 20 }}>
          {results.boards.length === 0 && results.cards.length === 0 ? (
            <p className="filter-note" style={{ margin: 0 }}>Nothing matched “{query.trim()}”. Try a shorter word.</p>
          ) : (
            <>
              {results.boards.map((b) => (
                <button key={b.id} type="button" className="due-row result-row" onClick={() => onOpenBoard(b.id)}>
                  <span className="badge priority-low">Board</span>
                  <span className="due-row-title">{b.name}</span>
                  <span className="due-row-board">{b.cardCount} cards</span>
                </button>
              ))}
              {results.cards.map((c) => (
                <button key={c.id} type="button" className="due-row result-row" onClick={() => onOpenBoard(c.boardId)}>
                  <span className={`badge priority-${c.priority}`}>{c.priority}</span>
                  <span className="due-row-title">{c.title}</span>
                  <span className="due-row-board">{c.boardName} · {c.columnTitle}</span>
                  {c.dueDate && <span className="due-row-date">{fmtDate(c.dueDate)}</span>}
                </button>
              ))}
            </>
          )}
        </div>
      )}

      <div className="overview-stats">
        {[
          { label: 'Boards', value: stats?.totalBoards ?? boards.length },
          { label: 'Cards', value: stats?.totalCards ?? boards.reduce((n, b) => n + b.cardCount, 0) },
          { label: 'Done', value: stats?.doneCount ?? boards.reduce((n, b) => n + b.doneCount, 0) },
          { label: 'Overdue', value: stats?.overdueCount ?? 0, danger: (stats?.overdueCount ?? 0) > 0 },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: i * 0.07, type: 'spring', stiffness: 160, damping: 19 }}>
            <TiltCard className={`stat-card${s.danger ? ' stat-card-danger' : ''}`} maxTilt={6}>
              <span className="stat-card-value">{s.value}</span>
              <span className="stat-card-label">{s.label}</span>
            </TiltCard>
          </motion.div>
        ))}
      </div>

      <motion.section
        className="panel standup-panel"
        initial={{ opacity: 0, y: 22, rotateX: 6 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ delay: 0.15, type: 'spring', stiffness: 130, damping: 19 }}
        style={{ transformPerspective: 900 }}
        aria-label="Today's standup summary"
      >
        <div className="standup-head">
          <h2>Today's standup</h2>
          <span className="hand-note">two minutes. go.</span>
        </div>
        <div className="standup-grid">
          <div className="standup-cell">
            <strong>{stats?.doneCount ?? boards.reduce((n, b) => n + b.doneCount, 0)}</strong>
            <span>done — hero behaviour</span>
          </div>
          <div className="standup-cell">
            <strong>{upcoming.filter((u) => u.dueDate === todayLocalStr()).length}</strong>
            <span>due today — no pressure (some pressure)</span>
          </div>
          <div className="standup-cell">
            <strong>{stats?.overdueCount ?? 0}</strong>
            <span>overdue — blame the plan, fix the plan</span>
          </div>
        </div>
      </motion.section>

      <div className="section-title-row">
        <h2>Your boards</h2>
        <span className="filter-note">Hover a card — it tilts in 3D. Click to open.</span>
      </div>
      {boards.length === 0 ? (
        <div className="empty-state">
          <div style={{ width: 92, margin: '0 auto' }} aria-hidden="true"><CatSticker /></div>
          <h2>No boards yet. The void stares back.</h2>
          <p>Create one from a template, or start blank and shape the columns yourself.</p>
          <button type="button" className="btn btn-primary" onClick={onNewBoard}>Create your first board</button>
        </div>
      ) : (
        <div className="board-grid">
          {boards.map((b, i) => {
            const pct = progressPct(b);
            return (
              <motion.div key={b.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.06, 0.4), type: 'spring', stiffness: 140, damping: 19 }}>
                <TiltCard className="board-card" onClick={() => onOpenBoard(b.id)} ariaLabel={`Open board ${b.name}`}>
                  <div className="board-card-top">
                    <h3>{b.name}</h3>
                    <span className="board-open-hint">Open →</span>
                  </div>
                  <p className="board-card-desc">{b.description || 'No description yet.'}</p>
                  <div className="progress-track" role="img" aria-label={`${pct}% done`}>
                    <motion.span className="progress-fill" initial={{ scaleX: 0 }} animate={{ scaleX: pct / 100 }} transition={{ delay: 0.2 + i * 0.06, type: 'spring', stiffness: 80, damping: 18 }} style={{ transformOrigin: 'left' }} />
                  </div>
                  <div className="board-card-meta">
                    <span>{b.cardCount} cards</span>
                    <span>{b.doneCount} done · {pct}%</span>
                    <span>{b.columnCount} columns</span>
                  </div>
                </TiltCard>
              </motion.div>
            );
          })}
        </div>
      )}

      <div className="section-title-row" style={{ marginTop: 26 }}>
        <h2>Coming due</h2>
      </div>
      <div className="panel due-panel">
        {upcoming.length === 0 ? (
          <p className="filter-note" style={{ margin: 0 }}>Nothing dated coming up. Quiet. Too quiet. Add due dates and they will gather here.</p>
        ) : (
          upcoming.slice(0, 5).map((u) => (
            <button key={u.id} type="button" className="due-row" onClick={() => onOpenBoard(u.boardId)}>
              <span className={`badge priority-${u.priority}`}>{u.priority}</span>
              <span className="due-row-title">{u.title}</span>
              <span className="due-row-board">{u.boardName}</span>
              <span className="due-row-date">{fmtDate(u.dueDate)}</span>
            </button>
          ))
        )}
      </div>
    </motion.div>
  );
}
