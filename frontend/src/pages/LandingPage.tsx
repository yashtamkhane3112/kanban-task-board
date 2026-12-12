import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import TiltCard from '../components/TiltCard';
import CubeDecor from '../components/CubeDecor';

const FEATURES = [
  { title: 'Drag, drop, done', body: 'Cards glide between columns with spring physics — and every card also has move buttons, so dragging is never the only way.', visual: 'drag' },
  { title: 'Priority that pops', body: 'Low to urgent colour-coded badges, due dates and overdue warnings you cannot miss.', visual: 'priority' },
  { title: 'Stats that sing', body: 'Overview and Insights turn your boards into progress bars, priority mixes and what is due next.', visual: 'bars' },
  { title: 'Yours, privately', body: 'Register an account and every board stays yours. Other users get a friendly 404, never a peek.', visual: 'lock' },
  { title: 'Templates in one click', body: 'Blank, Study, Project or Content pipelines — pick a shape and start filling it.', visual: 'templates' },
  { title: 'Make it yours', body: 'Dark mode plus switchable accent colours — mint pop, pink punch, teal or amber.', visual: 'palette' },
] as const;

const STEPS = [
  { n: '01', title: 'Register', body: 'Name, email, password. A sample board appears instantly so you can play right away.' },
  { n: '02', title: 'Shape your flow', body: 'Rename columns, add your own, drop a template board when a new project starts.' },
  { n: '03', title: 'Move to Done', body: 'Drag cards (or tap the arrows), watch the stats move, export a board as JSON anytime.' },
];

const SWATCHES = [
  { name: 'Ink', hex: '#0C2432', cls: 'sw-ink' },
  { name: 'Mint pop', hex: '#2EFFC0', cls: 'sw-accent' },
  { name: 'Deep teal', hex: '#0A6C7D', cls: 'sw-peach' },
  { name: 'Pink punch', hex: '#FF5A7A', cls: 'sw-pink' },
  { name: 'Teal bright', hex: '#12A5BC', cls: 'sw-mint' },
  { name: 'Foam', hex: '#EAF6F2', cls: 'sw-cream' },
];

function FeatureVisual({ kind }: { kind: string }) {
  if (kind === 'priority') {
    return (
      <div className="bento-demo">
        <span className="badge priority-low">Low</span>
        <span className="badge priority-medium">Medium</span>
        <span className="badge priority-high">High</span>
        <span className="badge priority-urgent">Urgent</span>
      </div>
    );
  }
  if (kind === 'bars') {
    return (
      <div className="bento-demo bars">
        {[82, 54, 96, 34].map((w, i) => (
          <span key={i} className="bar-track"><motion.span className="bar-fill" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ delay: 0.15 + i * 0.12, type: 'spring', stiffness: 90, damping: 20 }} style={{ width: `${w}%`, transformOrigin: 'left' }} /></span>
        ))}
      </div>
    );
  }
  if (kind === 'palette') {
    return (
      <div className="bento-demo">
        <span className="dot-demo" style={{ background: '#2EFFC0' }} />
        <span className="dot-demo" style={{ background: '#FF5A7A' }} />
        <span className="dot-demo" style={{ background: '#12A5BC' }} />
        <span className="dot-demo" style={{ background: '#F2B63D' }} />
      </div>
    );
  }
  if (kind === 'drag') {
    return (
      <div className="bento-demo arenas">
        <span className="arena">To Do</span><span className="arena-arrow">→</span><span className="arena filled">Done</span>
      </div>
    );
  }
  if (kind === 'templates') {
    return (
      <div className="bento-demo">
        <span className="mini-pill">Blank</span><span className="mini-pill">Study</span><span className="mini-pill">Project</span><span className="mini-pill">Content</span>
      </div>
    );
  }
  return (
    <div className="bento-demo">
      <span className="mini-pill lock-pill">Private per user</span>
    </div>
  );
}

export default function LandingPage({
  theme,
  onToggleTheme,
  onStart,
  hasToken,
}: {
  theme: string;
  onToggleTheme: () => void;
  onStart: (mode: 'login' | 'register') => void;
  hasToken: boolean;
}) {
  const { scrollYProgress, scrollY } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });
  const heroParallax = useTransform(scrollY, [0, 700], [0, -70]);
  const orbParallax = useTransform(scrollY, [0, 700], [0, 90]);

  return (
    <div className="landing">
      <motion.div className="scroll-progress" style={{ scaleX: progress }} aria-hidden="true" />

      <header className="landing-nav">
        <a className="brand landing-brand" href="#top" aria-label="FlowBoard home">
          <svg className="brand-mark" width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="14" fill="#0C2432" />
            <rect x="10" y="12" width="12" height="34" rx="3" fill="#2EFFC0" />
            <rect x="26" y="12" width="12" height="24" rx="3" fill="#FF5A7A" />
            <rect x="42" y="12" width="12" height="40" rx="3" fill="#12A5BC" />
            <rect x="13" y="17" width="6" height="8" rx="1.5" fill="#0C2432" />
            <rect x="45" y="17" width="6" height="8" rx="1.5" fill="#0C2432" />
          </svg>
          <span><span className="brand-name">FlowBoard</span><br /><span className="brand-tag">kanban in motion</span></span>
        </a>
        <nav className="landing-links" aria-label="Landing sections">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#palette">Palette</a>
        </nav>
        <div className="landing-nav-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={onToggleTheme}>{theme === 'dark' ? 'Light' : 'Dark'}</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onStart('login')}>{hasToken ? 'Continue' : 'Log in'}</button>
          <button type="button" className="btn btn-primary btn-small" onClick={() => onStart('register')}>Get started</button>
        </div>
      </header>

      <main id="top">
        <section className="landing-hero">
          <motion.div className="orb orb-a" style={{ x: orbParallax }} aria-hidden="true" />
          <motion.div className="orb orb-b" style={{ y: heroParallax }} aria-hidden="true" />
          <div className="landing-hero-grid">
            <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
              <span className="hero-eyebrow">A practice project with production manners</span>
              <h1>Boards that move <span className="hl">like you think.</span></h1>
              <p>
                FlowBoard is a Kanban demo built to be felt, not just used — springy drag and drop,
                an ink-teal and mint palette, 3D-tilting cards and stats that update as you work.
              </p>
              <div className="hero-ctas">
                <motion.button type="button" className="btn btn-primary hero-cta-main" onClick={() => onStart('register')} whileHover={{ scale: 1.03, rotate: -0.5 }} whileTap={{ scale: 0.97 }}>
                  Start with a free board
                </motion.button>
                <button type="button" className="btn hero-cta-ghost" onClick={() => onStart('login')}>I already have an account</button>
              </div>
              <div className="hero-points">
                <span>No setup</span><span>Sample board included</span><span>Works on mobile</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 20 }}>
                <CubeDecor className="cube-inline" />
                <span className="hand-note">yes, that cube spins in pure CSS.<br />no WebGL was harmed.</span>
              </div>
            </motion.div>

            <motion.div style={{ y: heroParallax }} initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, type: 'spring', stiffness: 90, damping: 17 }}>
              <TiltCard maxTilt={9} className="landing-tilt">
                <div className="float-chip a">Due today</div>
                <div className="float-chip b">Flow state: on</div>
                <div className="tilt-label">Sprint board — hover to tilt</div>
                <div className="mini-board">
                  <div className="mini-col">
                    <h5>To Do</h5>
                    <motion.div className="mini-card moving" animate={{ x: [0, 0, 112, 112, 0], rotate: [0, 0, 2, 2, 0] }} transition={{ duration: 4.6, repeat: Infinity, repeatDelay: 0.5, ease: 'easeInOut' }}>
                      Ship the landing
                    </motion.div>
                    <div className="mini-card faded">Sketch palette</div>
                  </div>
                  <div className="mini-col">
                    <h5>Doing</h5>
                    <div className="mini-card">Spring animations</div>
                    <div className="mini-card faded">Write tests</div>
                  </div>
                  <div className="mini-col">
                    <h5>Done</h5>
                    <div className="mini-card">Research trends</div>
                  </div>
                </div>
              </TiltCard>
            </motion.div>
          </div>
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((copy) => (
              <span key={copy}>
                Drag&nbsp;·&nbsp;Drop&nbsp;·&nbsp;Done&nbsp;·&nbsp;FlowBoard&nbsp;·&nbsp;Due dates&nbsp;·&nbsp;Priorities&nbsp;·&nbsp;Dark mode&nbsp;·&nbsp;
              </span>
            ))}
          </div>
        </div>

        <section id="features" className="landing-section">
          <motion.div initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
            <span className="section-eyebrow">Why it feels different</span>
            <h2>Small features, <span className="hl">big feel.</span></h2>
            <p className="section-sub">Everything here is a practice-grade feature, finished to a standard you would be proud to show.</p>
          </motion.div>
          <div className="bento-grid">
            {FEATURES.map((f, i) => (
              <motion.article
                key={f.title}
                className="bento-card"
                initial={{ opacity: 0, y: 30, rotateX: 6 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: (i % 3) * 0.08, type: 'spring', stiffness: 120, damping: 19 }}
                whileHover={{ y: -5 }}
              >
                <FeatureVisual kind={f.visual} />
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section id="how" className="landing-section">
          <motion.div initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
            <span className="section-eyebrow">How it works</span>
            <h2>Three steps to <span className="hl">your flow.</span></h2>
          </motion.div>
          <div className="steps-grid">
            {STEPS.map((s, i) => (
              <motion.article
                key={s.n} className="step-card"
                initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.12, type: 'spring', stiffness: 110, damping: 18 }}
              >
                <span className="step-num">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section id="palette" className="landing-section">
          <motion.div initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
            <span className="section-eyebrow">The palette</span>
            <h2>Ink, mint &amp; <span className="hl">pink punch.</span></h2>
            <p className="section-sub">Taken straight from a creative-code moodboard: deep ink, electric mint, bright teal and one loud pink. Switch the accent any time in Settings.</p>
          </motion.div>
          <div className="swatch-grid">
            {SWATCHES.map((s, i) => (
              <motion.div
                key={s.name} className={`swatch ${s.cls}`}
                initial={{ opacity: 0, scale: 0.9, y: 18 }} whileInView={{ opacity: 1, scale: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.06, type: 'spring', stiffness: 160, damping: 18 }}
                whileHover={{ y: -5, rotate: -1 }}
              >
                <strong>{s.name}</strong>
                <span>{s.hex}</span>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="landing-cta">
          <motion.div initial={{ opacity: 0, y: 30, scale: 0.98 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 100, damping: 17 }}>
            <h2>Ready to feel your board move?</h2>
            <p>Register in seconds — your sample board is waiting, cards and all.</p>
            <button type="button" className="btn hero-cta-main" onClick={() => onStart('register')}>Create my board</button>
          </motion.div>
        </section>

        <footer className="landing-footer">
          <span>FlowBoard — a practice Kanban project.</span>
          <span>React · Express · Motion · Drag &amp; Drop</span>
        </footer>
      </main>
    </div>
  );
}
