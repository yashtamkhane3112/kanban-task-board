import { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../api';
import { DARK_BGS, type Accent, type BoardDetail, type DarkBg, type User } from '../types';

const ACCENTS: Array<{ key: Accent; label: string; swatch: string }> = [
  { key: 'mint', label: 'Mint', swatch: '#2EFFC0' },
  { key: 'coral', label: 'Pink', swatch: '#FF5A7A' },
  { key: 'sky', label: 'Teal', swatch: '#12A5BC' },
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
  darkBg,
  onThemeChange,
  onAccentChange,
  onDarkBgChange,
  onNameSaved,
  onResetDone,
  onLogout,
  notify,
}: {
  user: User;
  theme: string;
  accent: Accent;
  darkBg: DarkBg;
  onThemeChange: (t: string) => void;
  onAccentChange: (a: Accent) => void;
  onDarkBgChange: (b: DarkBg) => void;
  onNameSaved: (u: User) => void;
  onResetDone: (d: BoardDetail) => void;
  onLogout: () => void;
  notify: (message: string, type?: 'ok' | 'error') => void;
}) {
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  async function changePassword(ev: React.FormEvent) {
    ev.preventDefault();
    if (newPw !== confirmPw) { notify('New passwords do not match', 'error'); return; }
    setPwBusy(true);
    try {
      await api.changePassword(currentPw, newPw);
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
      notify('Password changed — use it next time you log in');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not change password', 'error');
    } finally { setPwBusy(false); }
  }

  async function deleteAccount() {
    if (!window.confirm('Delete your account and ALL your boards? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await api.deleteAccount();
      onLogout();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete account', 'error');
      setDeleting(false);
    }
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
            <div><dt>Theme</dt><dd>{theme === 'dark' ? `Dark · ${DARK_BGS.find((b) => b.key === darkBg)?.label || 'Deep Forest'}` : 'Light (cream)'}</dd></div>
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
          <p className="filter-note" style={{ marginTop: 18 }}>Dark background <span style={{ fontWeight: 500 }}>(applies in Dark mode)</span></p>
          <div className="accent-row" role="group" aria-label="Dark background">
            {DARK_BGS.map((b) => (
              <button
                key={b.key} type="button"
                className={`accent-choice${darkBg === b.key ? ' active' : ''}`}
                onClick={() => onDarkBgChange(b.key)} aria-pressed={darkBg === b.key} title={b.hex}
              >
                <span className="accent-dot" style={{ background: b.hex }} aria-hidden="true" />
                <span>{b.label} <span style={{ opacity: 0.65, fontSize: 11 }}>{b.hex}</span></span>
              </button>
            ))}
          </div>
          <p className="filter-note" style={{ marginTop: 14 }}>Stored in this browser only — account data stays on the demo server.</p>
        </motion.section>

        <motion.section className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16, type: 'spring', stiffness: 130, damping: 19 }}>
          <h2>Security</h2>
          <form onSubmit={changePassword}>
            <div className="field">
              <label htmlFor="pw-current">Current password</label>
              <input id="pw-current" type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} autoComplete="current-password" required />
            </div>
            <div className="field">
              <label htmlFor="pw-new">New password</label>
              <input id="pw-new" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" required />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="pw-confirm">Confirm new password</label>
              <input id="pw-confirm" type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} autoComplete="new-password" required />
            </div>
            <div className="settings-actions">
              <button type="submit" className="btn btn-primary btn-small" disabled={pwBusy || !currentPw || !newPw || !confirmPw}>
                {pwBusy ? 'Changing…' : 'Change password'}
              </button>
            </div>
          </form>
        </motion.section>

        <motion.section className="panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, type: 'spring', stiffness: 130, damping: 19 }}>
          <h2>Demo utilities</h2>
          <p className="filter-note" style={{ marginTop: -4 }}>
            Board data lives in server memory. Reset any time to get the clean sample board back.
          </p>
          <div className="settings-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={resetDemo} disabled={busy}>Reset my demo data</button>
            <button type="button" className="btn btn-ghost btn-small" onClick={onLogout}>Log out</button>
          </div>
          <p className="filter-note" style={{ marginTop: 16 }}>Delete account</p>
          <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 13.5, lineHeight: 1.55 }}>
            Removes your account and every board you own, permanently. <span className="hand-note">no undo button hiding here.</span>
          </p>
          <button type="button" className="btn btn-danger btn-small" onClick={deleteAccount} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </motion.section>
      </div>
    </motion.div>
  );
}
