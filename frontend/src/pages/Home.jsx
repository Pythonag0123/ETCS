import React, { useContext } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';

function Home() {
  const { token, loading } = useContext(AuthContext);
  if (loading) return null;
  if (token) return <Navigate to="/tracker" />;

  const features = [
    {
      num: '01',
      title: 'Real-Time Gaze',
      desc: '478-point facial landmarks tracked at 30fps using Google MediaPipe. All processing happens locally — zero data leaves your device.',
    },
    {
      num: '02',
      title: 'Eye Keyboard',
      desc: 'A full QWERTY keyboard driven by dwell-gaze. Stare at a key for a configurable duration to type it.',
    },
    {
      num: '03',
      title: 'Text-to-Speech',
      desc: "Browser-native speech synthesis reads your typed text aloud with a single gaze — no extra hardware required.",
    },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg)',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-body)',
      }}
    >
      {/* ── Navbar ── */}
      <nav
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--space-4) var(--space-7)',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-raised)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          {/* Logo mark — eye glyph */}
          <div
            aria-hidden="true"
            style={{
              width: 34,
              height: 34,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width="18" height="12" viewBox="0 0 18 12" fill="none" aria-hidden="true">
              <path
                d="M9 0C4 0 1 6 1 6s3 6 8 6 8-6 8-6-3-6-8-6Z"
                stroke="oklch(0.10 0.010 220)"
                strokeWidth="1.8"
                fill="none"
              />
              <circle cx="9" cy="6" r="2.4" fill="oklch(0.10 0.010 220)" />
            </svg>
          </div>
          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 17, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
            ETCS
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Link to="/login" className="btn-ghost">Log In</Link>
          <Link to="/register" className="btn-primary" style={{ padding: '8px 20px' }}>
            Get Started
          </Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--space-9) var(--space-6) var(--space-7)',
          textAlign: 'center',
        }}
      >
        {/* Status badge */}
        <div
          className="animate-fade-up animate-d1"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            padding: '5px 14px',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--accent-surface)',
            border: '1px solid var(--accent-border)',
            color: 'var(--accent)',
            fontSize: 12,
            fontWeight: 600,
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.04em',
            marginBottom: 'var(--space-6)',
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0, animation: 'pulse 2s infinite' }} />
          POWERED BY MEDIAPIPE · RUNS IN YOUR BROWSER
        </div>

        {/* Headline — NO gradient text (Impeccable absolute ban) */}
        <h1
          className="animate-fade-up animate-d2"
          style={{
            fontFamily: 'var(--font-body)',
            fontSize: 'clamp(2.8rem, 7vw, 5.5rem)',
            fontWeight: 900,
            lineHeight: 1.05,
            letterSpacing: '-0.03em',
            color: 'var(--text-primary)',
            marginBottom: 'var(--space-5)',
            maxWidth: '14ch',
          }}
        >
          Type with your{' '}
          <span
            style={{
              color: 'var(--accent)',
              fontStyle: 'italic',
            }}
          >
            eyes.
          </span>
        </h1>

        <p
          className="animate-fade-up animate-d3"
          style={{
            fontSize: 18,
            color: 'var(--text-secondary)',
            maxWidth: '54ch',
            marginBottom: 'var(--space-7)',
            lineHeight: 1.65,
          }}
        >
          An accessibility communication tool for people with ALS and motor disabilities.
          Gaze at letters to type. Use voice to speak. No hands required.
        </p>

        <div
          className="animate-fade-up animate-d4"
          style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', justifyContent: 'center' }}
        >
          <Link to="/register" className="btn-primary" style={{ padding: '13px 36px', fontSize: 15 }}>
            Start for Free →
          </Link>
          <Link to="/login" className="btn-outline" style={{ padding: '13px 36px', fontSize: 15 }}>
            Sign In
          </Link>
        </div>
      </main>

      {/* ── Features — asymmetric layout ── */}
      <section
        style={{
          maxWidth: 1040,
          margin: '0 auto',
          padding: '0 var(--space-6) var(--space-9)',
          width: '100%',
        }}
      >
        {/* Section label */}
        <div
          className="animate-fade-up animate-d5"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: 'var(--text-disabled)',
            marginBottom: 'var(--space-5)',
          }}
        >
          What it does
        </div>

        {/* Horizontal rule divider */}
        <hr className="divider" style={{ marginBottom: 'var(--space-5)' }} />

        {/* Feature rows — numbered list style, not card grid */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {features.map((f, i) => (
            <div
              key={f.num}
              className="animate-fade-up"
              style={{
                display: 'grid',
                gridTemplateColumns: '60px 1fr 2fr',
                gap: 'var(--space-6)',
                alignItems: 'start',
                padding: 'var(--space-5) 0',
                borderBottom: i < features.length - 1 ? '1px solid var(--border)' : 'none',
                animationDelay: `${0.45 + i * 0.08}s`,
              }}
            >
              <span style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--accent)',
                letterSpacing: '0.04em',
                paddingTop: 4,
              }}>
                {f.num}
              </span>
              <h3 style={{
                fontSize: 16,
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
                lineHeight: 1.3,
              }}>
                {f.title}
              </h3>
              <p style={{
                fontSize: 14,
                color: 'var(--text-secondary)',
                margin: 0,
                lineHeight: 1.65,
                maxWidth: '52ch',
              }}>
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer
        style={{
          textAlign: 'center',
          padding: 'var(--space-5)',
          borderTop: '1px solid var(--border)',
          fontSize: 12,
          color: 'var(--text-disabled)',
          fontFamily: 'var(--font-mono)',
          letterSpacing: '0.03em',
        }}
      >
        ETCS — Eye Tracker Communication System · Built for accessibility
      </footer>
    </div>
  );
}

export default Home;