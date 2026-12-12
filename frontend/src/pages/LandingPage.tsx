import { lazy, Suspense, useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import TiltCard from '../components/TiltCard';
import { DARK_BGS, type DarkBg } from '../types';
import CatSticker from '../components/CatSticker';

const FEATURES = [
  { title: 'Drag, drop, done', body: 'Cards glide between columns with spring physics — and every card also has move buttons, so dragging is never the only way.', visual: 'drag' },
  { title: 'Priority that pops', body: 'Low to urgent colour-coded badges, due dates and overdue warnings you cannot miss.', visual: 'priority' },
  { title: 'Stats that sing', body: 'Overview and Insights turn your boards into progress bars, priority mixes and what is due next.', visual: 'bars' },
  { title: 'Yours, privately', body: 'Register an account and every board stays yours. Other users get a friendly 404, never a peek.', visual: 'lock' },
  { title: 'Templates in one click', body: 'Blank, Study, Project, Content or Sprint pipelines — pick a shape. Estimation sold separately.', visual: 'templates' },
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
        <span className="mini-pill">Blank</span><span className="mini-pill">Study</span><span className="mini-pill">Project</span><span className="mini-pill">Content</span><span className="mini-pill">Sprint</span>
      </div>
    );
  }
  return (
    <div className="bento-demo">
      <span className="mini-pill lock-pill">Private per user</span>
    </div>
  );
}

const BlobScene = lazy(() => import('../components/BlobScene'));

const CAROUSEL_FACES = [
  { title: 'Sprint', meta: '12 cards · 4 done', bg: 'linear-gradient(150deg, #2effc0, #0e9bb5)', ink: '#06231b' },
  { title: 'Study', meta: 'Revision in progress', bg: 'linear-gradient(150deg, #ff8fa3, #ff5a7a)', ink: '#3a0e1e' },
  { title: 'Launch', meta: 'Due Friday', bg: 'linear-gradient(150deg, #35d3e8, #0a6c7d)', ink: '#04222b' },
  { title: 'Content', meta: 'Editing draft 2', bg: 'linear-gradient(150deg, #f7c948, #ff9a75)', ink: '#3a2805' },
  { title: 'Home', meta: 'Paint the hallway', bg: 'linear-gradient(150deg, #8fd0b2, #17c964)', ink: '#0e2a1c' },
  { title: 'Inbox zero', meta: 'Almost there', bg: 'linear-gradient(150deg, #b8e6ff, #12a5bc)', ink: '#062a33' },
];

const STICKIES = [
  { text: 'standup called.\nit can wait 2 mins', cls: 'sticky-mint', rot: -3, cat: false },
  { text: 'estimate AFTER coffee pls (˶ᵔᵕᵔ˶)', cls: 'sticky-pink', rot: 2, cat: true },
  { text: 'done > perfect.\nship the vibe.', cls: 'sticky-butter', rot: -1.5, cat: false },
  { text: 'that bug?\nnever met her.', cls: 'sticky-sky', rot: 3, cat: false },
];

/** Pure-CSS 3D ring carousel: six board cards orbiting in preserve-3d space. Pauses on hover. */
function Carousel3D() {
  return (
    <div className="carousel-scene" aria-label="Rotating showcase of board types" role="img">
      <div className="carousel-ring">
        {CAROUSEL_FACES.map((f, i) => (
          <div
            key={f.title}
            className="carousel-face"
            style={{ transform: `rotateY(${i * 60}deg) translateZ(172px)`, background: f.bg, color: f.ink }}
          >
            <strong>{f.title}</strong>
            <span>{f.meta}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LandingPage({
  theme,
  onToggleTheme,
  onStart,
  hasToken,
  darkBg,
  onDarkBgChange,
}: {
  theme: string;
  onToggleTheme: () => void;
  onStart: (mode: 'login' | 'register') => void;
  hasToken: boolean;
  darkBg: DarkBg;
  onDarkBgChange: (b: DarkBg) => void;
}) {
  const { scrollYProgress, scrollY } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });
  const heroParallax = useTransform(scrollY, [0, 700], [0, -70]);
  const orbParallax = useTransform(scrollY, [0, 700], [0, 90]);
  const heroRotateX = useTransform(scrollY, [0, 700], [0, 22]);
  const heroRotateY = useTransform(scrollY, [0, 700], [0, -12]);
  const hscrollRef = useRef<HTMLElement>(null);
  const { scrollYProgress: hscrollProgress } = useScroll({ target: hscrollRef, offset: ['start start', 'end end'] });
  const hscrollX = useTransform(hscrollProgress, [0, 1], ['0%', '-52%']);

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
          <div className="hero-floor" aria-hidden="true" />
          <div className="landing-hero-grid">
            <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
              <span className="hero-eyebrow">A practice project with production manners</span>
              <h1 aria-label="Boards that move like you think.">
                {[
                  { t: 'Boards', hl: false }, { t: 'that', hl: false }, { t: 'move', hl: false },
                  { t: 'like', hl: true }, { t: 'you', hl: true }, { t: 'think.', hl: true },
                ].map((w, i) => (
                  <motion.span
                    key={i}
                    className={w.hl ? 'hl word' : 'word'}
                    style={{ transformPerspective: 700 }}
                    initial={{ opacity: 0, y: 26, rotateX: 55 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    transition={{ delay: 0.12 + i * 0.07, type: 'spring', stiffness: 160, damping: 17 }}
                  >
                    {w.t}{'\u00A0'}
                  </motion.span>
                ))}
              </h1>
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
              <div style={{ marginTop: 18 }}>
                <span className="hand-note">scroll down — the board travels sideways. trust the process fr</span>
              </div>
            </motion.div>

            <motion.div className="hero-visual" style={{ y: heroParallax, rotateX: heroRotateX, rotateY: heroRotateY, transformPerspective: 1100 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15, duration: 0.4 }}>
              <div className="cat-on-hero cat-peek" aria-hidden="true"><CatSticker /></div>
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
                Drag&nbsp;·&nbsp;Drop&nbsp;·&nbsp;Done&nbsp;·&nbsp;FlowBoard&nbsp;·&nbsp;Standup at 10&nbsp;·&nbsp;Points don&rsquo;t matter&nbsp;·&nbsp;Spike approved&nbsp;·&nbsp;Dark mode&nbsp;·&nbsp;
              </span>
            ))}
          </div>
        </div>

        <section ref={hscrollRef} className="hscroll-section" aria-label="FlowBoard in motion — horizontal scroll showcase">
          <div className="hscroll-sticky">
            <div className="hscroll-head">
              <span className="section-eyebrow">Keep scrolling</span>
              <h2>The board travels <span className="hl">sideways.</span></h2>
            </div>
            <motion.div className="hscroll-track" style={{ x: hscrollX }}>
              {[
                { n: '01', title: 'Drag it', body: 'Cards glide between columns with spring physics. Release mid-air and they settle like they meant it.', visual: 'drag' },
                { n: '02', title: 'Tilt it', body: 'Boards, stats and this very page lean in 3D toward your cursor — pure CSS, no WebGL tax.', visual: 'priority' },
                { n: '03', title: 'Measure it', body: 'Overview and Insights turn raw cards into progress, priority mixes and what is due next.', visual: 'bars' },
                { n: '04', title: 'Share it', body: 'One link, read-only, no account needed. Turn it off when the tour is over.', visual: 'templates' },
              ].map((p) => (
                <article key={p.n} className="hscroll-card">
                  <span className="hscroll-num">{p.n}</span>
                  <h3>{p.title}</h3>
                  <p>{p.body}</p>
                  <FeatureVisual kind={p.visual} />
                </article>
              ))}
            </motion.div>
            <p className="filter-note">Scroll down to travel →</p>
          </div>
        </section>

        <section className="landing-section" aria-label="Sticky notes from the sprint wall">
          <motion.div initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
            <span className="section-eyebrow">Sticky wall</span>
            <h2>Notes from the <span className="hl">sprint wall.</span></h2>
            <p className="section-sub">Half ideas, half reminders. Tape included, permission slips not required.</p>
          </motion.div>
          <div className="sticky-grid">
            {STICKIES.map((s, i) => (
              <motion.article
                key={s.text}
                className={`sticky-note ${s.cls}`}
                style={{ rotate: s.rot, transformPerspective: 800 }}
                initial={{ opacity: 0, y: 28, rotateX: 18 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.09, type: 'spring', stiffness: 150, damping: 18 }}
                whileHover={{ rotate: 0, y: -6, scale: 1.03 }}
              >
                <p>{s.text}</p>
                {s.cat && <div className="sticky-cat" aria-hidden="true"><CatSticker /></div>}
              </motion.article>
            ))}
          </div>
        </section>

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
                whileHover={{ y: -5, rotateY: -2, rotateX: 1 }}
                style={{ transformPerspective: 800 }}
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
          <div className="dark-mood-grid" role="group" aria-label="Dark background moods">
            {DARK_BGS.map((b, i) => (
              <motion.button
                key={b.key} type="button"
                className={`dark-mood${darkBg === b.key && theme === 'dark' ? ' active' : ''}`}
                style={{ background: b.hex }}
                aria-pressed={darkBg === b.key && theme === 'dark'}
                onClick={() => { if (theme !== 'dark') onToggleTheme(); onDarkBgChange(b.key); }}
                initial={{ opacity: 0, y: 22, rotateX: 18 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ delay: i * 0.06, type: 'spring', stiffness: 150, damping: 18 }}
                whileHover={{ y: -5, rotate: -1 }}
                whileTap={{ scale: 0.97 }}
              >
                <strong>{b.label}</strong>
                <span>{b.hex}</span>
              </motion.button>
            ))}
          </div>
          <p className="filter-note" style={{ marginTop: 10 }}>↑ Try them right here — the page flips to that dark mood instantly. The same picker lives in Settings.</p>
          <div className="swatch-grid" style={{ marginTop: 22 }}>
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

        <section className="landing-section" style={{ textAlign: 'center' }}>
          <motion.div initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
            <span className="section-eyebrow">Give it a spin</span>
            <h2>Boards, in <span className="hl">actual 3D.</span></h2>
            <p className="section-sub" style={{ marginInline: 'auto' }}>Six board moods orbiting in pure CSS 3D — hover to pause and read them all.</p>
          </motion.div>
          <Carousel3D />
          <span className="hand-note">no WebGL was harmed making this carousel</span>
        </section>

        <section className="landing-section" style={{ textAlign: 'center' }}>
          <motion.div initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 100, damping: 18 }}>
            <span className="section-eyebrow">And yes — real WebGL</span>
            <h2>A blob with <span className="hl">feelings.</span></h2>
            <p className="section-sub" style={{ marginInline: 'auto' }}>A live Three.js blob, morphing and leaning toward your mouse, with its satellite rings. It pauses when you scroll away.</p>
          </motion.div>
          <Suspense fallback={<div className="blob-fallback"><span className="hand-note">warming up the blob…</span></div>}>
            <BlobScene />
          </Suspense>
          <span className="hand-note">move your mouse — it leans back</span>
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
