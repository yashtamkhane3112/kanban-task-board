import { motion } from 'motion/react';
import type { Priority, Stats } from '../types';

const ORDER: Priority[] = ['urgent', 'high', 'medium', 'low'];

function fmtDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function InsightsPage({
  stats,
  onOpenBoard,
}: {
  stats: Stats | null;
  onOpenBoard: (id: string) => void;
}) {
  if (!stats) {
    return (
      <div className="loading-screen">
        <div className="spinner" aria-hidden="true" />
        <span>Crunching your boards…</span>
      </div>
    );
  }

  const maxPriority = Math.max(1, ...ORDER.map((p) => stats.byPriority[p] || 0));
  const maxColumn = Math.max(1, ...stats.byColumn.map((c) => c.count));
  const completion = stats.totalCards ? Math.round((stats.doneCount / stats.totalCards) * 100) : 0;

  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 20 }}>
      <div className="page-head">
        <div>
          <span className="section-eyebrow">Insights</span>
          <h1>Where your work stands.</h1>
          <p>Live numbers from all of your boards — they refresh whenever you change a card.</p>
        </div>
        <span className="stat-chip stat-done"><span className="dot" /><span className="stat-value">{completion}%</span><span className="stat-label">complete</span></span>
      </div>

      <div className="insights-grid">
        <motion.section className="panel" style={{ transformPerspective: 900 }} initial={{ opacity: 0, y: 22, rotateX: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 19 }}>
          <h2>Cards by priority</h2>
          <div className="bar-list">
            {ORDER.map((p, i) => {
              const count = stats.byPriority[p] || 0;
              const pct = Math.round((count / maxPriority) * 100);
              return (
                <div key={p} className="bar-row">
                  <span className={`badge priority-${p}`}>{p}</span>
                  <span className="bar-track grow">
                    <motion.span className={`bar-fill bar-${p}`} initial={{ scaleX: 0 }} whileInView={{ scaleX: pct / 100 }} viewport={{ once: true }} transition={{ delay: 0.15 + i * 0.1, type: 'spring', stiffness: 80, damping: 18 }} style={{ transformOrigin: 'left' }} />
                  </span>
                  <strong>{count}</strong>
                </div>
              );
            })}
          </div>
          <p className="filter-note" style={{ marginTop: 12 }}>{stats.overdueCount} overdue card{stats.overdueCount === 1 ? '' : 's'} need attention.</p>
        </motion.section>

        <motion.section className="panel" style={{ transformPerspective: 900 }} initial={{ opacity: 0, y: 22, rotateX: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, type: 'spring', stiffness: 120, damping: 19 }}>
          <h2>Cards by column</h2>
          {stats.byColumn.length === 0 ? <p className="filter-note">No cards yet.</p> : (
            <div className="bar-list">
              {stats.byColumn.map((c, i) => (
                <div key={c.title} className="bar-row">
                  <span className="bar-row-label">{c.title}</span>
                  <span className="bar-track grow">
                    <motion.span className="bar-fill" initial={{ scaleX: 0 }} whileInView={{ scaleX: c.count / maxColumn }} viewport={{ once: true }} transition={{ delay: 0.15 + i * 0.08, type: 'spring', stiffness: 80, damping: 18 }} style={{ transformOrigin: 'left', width: '100%' }} />
                  </span>
                  <strong>{c.count}</strong>
                </div>
              ))}
            </div>
          )}
        </motion.section>

        <motion.section className="panel insight-wide" style={{ transformPerspective: 900 }} initial={{ opacity: 0, y: 22, rotateX: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, type: 'spring', stiffness: 120, damping: 19 }}>
          <h2>Completion by board</h2>
          {stats.boards.length === 0 ? <p className="filter-note">No boards yet — create one from Overview.</p> : (
            <div className="bar-list">
              {stats.boards.map((b, i) => {
                const pct = b.cardCount ? b.doneCount / b.cardCount : 0;
                return (
                  <div key={b.id} className="bar-row">
                    <button type="button" className="bar-row-link" onClick={() => onOpenBoard(b.id)}>{b.name}</button>
                    <span className="bar-track grow">
                      <motion.span className="bar-fill" initial={{ scaleX: 0 }} whileInView={{ scaleX: pct }} viewport={{ once: true }} transition={{ delay: 0.15 + i * 0.08, type: 'spring', stiffness: 80, damping: 18 }} style={{ transformOrigin: 'left', width: '100%' }} />
                    </span>
                    <strong>{Math.round(pct * 100)}%</strong>
                  </div>
                );
              })}
            </div>
          )}
        </motion.section>

        <motion.section className="panel insight-wide" style={{ transformPerspective: 900 }} initial={{ opacity: 0, y: 22, rotateX: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22, type: 'spring', stiffness: 120, damping: 19 }}>
          <h2>Sprint points</h2>
          {stats.totalPoints === 0 ? (
            <p className="filter-note">No points estimated yet. Add points to cards (1, 2, 3, 5, 8…) and this chart fills itself in.</p>
          ) : (
            <div className="bar-list">
              <div className="bar-row">
                <span className="bar-row-label">Done</span>
                <span className="bar-track grow">
                  <motion.span className="bar-fill" initial={{ scaleX: 0 }} whileInView={{ scaleX: stats.totalPoints ? stats.donePoints / stats.totalPoints : 0 }} viewport={{ once: true }} transition={{ delay: 0.15, type: 'spring', stiffness: 80, damping: 18 }} style={{ transformOrigin: 'left', width: '100%' }} />
                </span>
                <strong>{stats.donePoints} pts</strong>
              </div>
              <div className="bar-row">
                <span className="bar-row-label">Remaining</span>
                <span className="bar-track grow">
                  <motion.span className="bar-fill" initial={{ scaleX: 0 }} whileInView={{ scaleX: stats.totalPoints ? (stats.totalPoints - stats.donePoints) / stats.totalPoints : 0 }} viewport={{ once: true }} transition={{ delay: 0.25, type: 'spring', stiffness: 80, damping: 18 }} style={{ transformOrigin: 'left', width: '100%', background: 'var(--tint-1)' }} />
                </span>
                <strong>{stats.totalPoints - stats.donePoints} pts</strong>
              </div>
              <p className="filter-note" style={{ margin: 0 }}>Velocity is just points with a calendar attached.</p>
            </div>
          )}
        </motion.section>

        <motion.section className="panel insight-wide" style={{ transformPerspective: 900 }} initial={{ opacity: 0, y: 22, rotateX: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, type: 'spring', stiffness: 120, damping: 19 }}>
          <h2>Due soon &amp; overdue</h2>
          {stats.upcoming.length === 0 ? <p className="filter-note">Nothing scheduled. Dated cards will line up here.</p> : (
            <div>
              {stats.upcoming.map((u) => (
                <button key={u.id} type="button" className="due-row" onClick={() => onOpenBoard(u.boardId)}>
                  <span className={`badge priority-${u.priority}`}>{u.priority}</span>
                  <span className="due-row-title">{u.title}</span>
                  <span className="due-row-board">{u.boardName} · {u.columnTitle}</span>
                  <span className="due-row-date">{fmtDate(u.dueDate)}</span>
                </button>
              ))}
            </div>
          )}
        </motion.section>
      </div>
    </motion.div>
  );
}
