import { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../api';
import type { Accent, BoardDetail, User } from '../types';

const ACCENTS: Array<{ key: Accent; label: string; swatch: string }> = [
  { key: 'lime', label: 'Lime', swatch: '#B9E62E' },
  { key: 'coral', label: 'Coral', swatch: '#FF8A66' },
  { key: 'sky', label: 'Sky', swatch: '#67C7D4' },
  { key: 'amber', label: 'Amber', swatch: '#F2B63D' },
];

function memberSince(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function SettingsPage({
  user,
  theme,
  accent,
  onThemeChange,
  onAccentChange,
  onNameSaved,
  onResetDone,
  onLogout,
  notify,
}: {
  user: User;
  theme: string;
  accent: Accent;
  onThemeChange: (t: string) => void;
  onAccentChange: (a: Accent) => void;
  onNameSaved: (u: User) => void;
  onResetDone: (d: BoardDetail) => void;
  onLogout: () => void;
  notify: (message: string, type?: 'ok' | 'error') => void;
}) {
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);

  async function saveName(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true);
    try {
      const updated = await api.updateMe(name.trim());
      onNameSaved(updated);
      notify('Profile updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update profile', 'error');
    } finally { setBusy(false); }
  }

  async function resetDemo() {
    if (!window.confirm('Reset your demo data? All your boards will be replaced with the sample board.')) return;
    setBusy(true);
    try {
      const detail = await api.resetDemo();
      onResetDone(detail);
      notify('Demo data reset — fresh sample board ready');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reset failed', 'error');
    } finally { setBusy(false); }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 20 }}>
      <div className="page-head">
        <div>
          <span className="section-eyebrow">Settings</span>
          <h1>Make FlowBoard yours.</h1>
          <p>Profile, appearance and demo utilities — all in one quiet place.</p>
        </div>
      </div>

      <div className="settings-grid">
        <motion.section className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 130, damping: 19 }}>
          <h2>Profile</h2>
          <form onSubmit={saveName}>
            <div className="field">
              <label htmlFor="settings-name">Display name</label>
              <input id="settings-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} minLength={2} required />
            </div>
            <button type="submit" className="btn btn-primary btn-small" disabled={busy || name.trim() === user.name}>Save name</button>
          </form>
          <dl className="fact-list">
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            <div><dt>Member since</dt><dd>{memberSince(user.createdAt)}</dd></div>
            <div><dt>Theme</dt><dd>{theme === 'dark' ? 'Dark (forest)' : 'Light (cream)'}</dd></div>
          </dl>
        </motion.section>

        <motion.section className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, type: 'spring', stiffness: 130, damping: 19 }}>
          <h2>Appearance</h2>
          <p className="filter-note" style={{ marginTop: -4 }}>Theme</p>
          <div className="seg-row" role="group" aria-label="Theme">
            {(['light', 'dark'] as const).map((t) => (
              <button key={t} type="button" className={`btn btn-small${theme === t ? ' btn-primary' : ' btn-ghost'}`} onClick={() => onThemeChange(t)} aria-pressed={theme === t}>
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          <p className="filter-note" style={{ marginTop: 18 }}>Accent colour</p>
          <div className="accent-row" role="group" aria-label="Accent colour">
            {ACCENTS.map((a) => (
              <button
                key={a.key} type="button"
                className={`accent-choice${accent === a.key ? ' active' : ''}`}
                onClick={() => onAccentChange(a.key)} aria-pressed={accent === a.key}
              >
                <span className="accent-dot" style={{ background: a.swatch }} aria-hidden="true" />
                {a.label}
              </button>
            ))}
          </div>
          <p className="filter-note" style={{ marginTop: 14 }}>Stored in this browser only — account data stays on the demo server.</p>
        </motion.section>

        <motion.section className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, type: 'spring', stiffness: 130, damping: 19 }}>
          <h2>Demo utilities</h2>
          <p className="filter-note" style={{ marginTop: -4 }}>
            Board data lives in server memory. Reset any time to get the clean sample board back.
          </p>
          <div className="settings-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={resetDemo} disabled={busy}>Reset my demo data</button>
            <button type="button" className="btn btn-danger btn-small" onClick={onLogout}>Log out</button>
          </div>
        </motion.section>
      </div>
    </motion.div>
  );
}
