import React, { useContext } from 'react';
import { SettingsContext } from '../contexts/SettingsContext';
import { AuthContext } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const Section = ({ title, subtitle, children }) => (
  <div
    style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: 'var(--space-6)',
    }}
  >
    <h2
      style={{
        fontFamily: 'var(--font-body)',
        fontWeight: 700,
        fontSize: 15,
        color: 'var(--text-primary)',
        margin: '0 0 var(--space-1)',
      }}
    >
      {title}
    </h2>
    {subtitle && (
      <p
        style={{
          fontSize: 13,
          color: 'var(--text-secondary)',
          margin: '0 0 var(--space-5)',
          lineHeight: 1.6,
          maxWidth: '62ch',
        }}
      >
        {subtitle}
      </p>
    )}
    {children}
  </div>
);

function Settings() {
  const { scanSpeed, setScanSpeed, blinkThreshold, setBlinkThreshold, theme, setTheme } = useContext(SettingsContext);
  const { logout, user } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const themes = [
    {
      value: 'theme-default',
      label: 'Dark Mode',
      bg: 'oklch(0.14 0.012 220)',
      surface: 'oklch(0.22 0.010 218)',
      accent: 'oklch(0.72 0.13 198)',
      textPrimary: 'oklch(0.93 0.008 210)',
    },
    {
      value: 'theme-high-contrast',
      label: 'High Contrast',
      bg: 'oklch(0.06 0 0)',
      surface: 'oklch(0.10 0 0)',
      accent: 'oklch(0.97 0.20 100)',
      textPrimary: 'oklch(0.97 0.20 100)',
    },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-body)',
      }}
    >
      {/* ── Header ── */}
      <header
        style={{
          padding: 'var(--space-4) var(--space-6)',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-raised)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          <button onClick={() => navigate('/tracker')} className="btn-ghost" style={{ fontSize: 13 }}>
            ← Back
          </button>
          <h1 style={{ fontWeight: 800, fontSize: 20, margin: 0 }}>Settings</h1>
        </div>
        {user && (
          <span style={{ fontSize: 12, color: 'var(--text-disabled)', fontFamily: 'var(--font-mono)' }}>
            {user.email}
          </span>
        )}
      </header>

      <div
        className="animate-fade-up"
        style={{
          maxWidth: 620,
          margin: '0 auto',
          padding: 'var(--space-6) var(--space-5)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-4)',
        }}
      >

        {/* ── Scan Speed ── */}
        <Section
          title="⏱ Scan Speed"
          subtitle="How long the scanner waits on each row or letter. Shorter = faster typing, longer = more time to blink."
        >
          <input
            type="range"
            id="scan-slider"
            aria-label="Scan speed in milliseconds"
            min="500"
            max="3000"
            step="100"
            value={scanSpeed}
            onChange={(e) => setScanSpeed(Number(e.target.value))}
            style={{ marginBottom: 'var(--space-4)' }}
          />
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)' }}>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  fontSize: 28,
                  color: 'var(--accent)',
                  lineHeight: 1,
                }}
              >
                {scanSpeed}
              </span>
              <span style={{ fontSize: 14, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>ms</span>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                fontFamily: 'var(--font-mono)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: scanSpeed >= 1200 ? 'var(--success)' : 'var(--text-disabled)',
              }}
            >
              {scanSpeed <= 800 ? 'Fast' : scanSpeed <= 1500 ? 'Normal' : 'Slow'}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: 'var(--space-2)',
              fontSize: 11,
              color: 'var(--text-disabled)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span>500ms</span>
            <span>3000ms</span>
          </div>
        </Section>

        {/* ── Blink Sensitivity ── */}
        <Section
          title="👁 Blink Sensitivity"
          subtitle="Adjust the threshold for detecting a blink. Lower = eyes must be closed tighter. Higher = more sensitive."
        >
          <input
            type="range"
            id="blink-slider"
            aria-label="Blink Sensitivity Threshold"
            min="0.10"
            max="0.35"
            step="0.01"
            value={blinkThreshold}
            onChange={(e) => setBlinkThreshold(Number(e.target.value))}
            style={{ marginBottom: 'var(--space-4)' }}
          />
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)' }}>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  fontSize: 28,
                  color: 'var(--accent)',
                  lineHeight: 1,
                }}
              >
                {blinkThreshold.toFixed(2)}
              </span>
              <span style={{ fontSize: 14, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>EAR</span>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                fontFamily: 'var(--font-mono)',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: blinkThreshold >= 0.25 ? 'var(--success)' : 'var(--text-disabled)',
              }}
            >
              {blinkThreshold <= 0.15 ? 'Low' : blinkThreshold <= 0.25 ? 'Normal' : 'High'}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: 'var(--space-2)',
              fontSize: 11,
              color: 'var(--text-disabled)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span>0.10</span>
            <span>0.35</span>
          </div>
        </Section>

        {/* ── Theme ── */}
        <Section
          title="🎨 Theme"
          subtitle="High Contrast uses yellow-on-black for maximum visibility. Ideal for users with visual impairments."
        >
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            {themes.map((opt) => {
              const isActive = theme === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => setTheme(opt.value)}
                  aria-pressed={isActive}
                  aria-label={`Select ${opt.label} theme`}
                  style={{
                    flex: 1,
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-md)',
                    border: `2px solid ${isActive ? opt.accent : 'var(--border)'}`,
                    background: opt.bg,
                    cursor: 'pointer',
                    transition: 'border-color 0.18s ease, box-shadow 0.18s ease',
                    textAlign: 'left',
                    boxShadow: isActive ? `0 0 0 1px ${opt.accent}20, 0 4px 16px ${opt.accent}15` : 'none',
                  }}
                >
                  {/* Preview strip */}
                  <div
                    style={{
                      height: 6,
                      borderRadius: 3,
                      background: opt.accent,
                      marginBottom: 'var(--space-3)',
                      opacity: 0.9,
                    }}
                  />
                  <div style={{ display: 'flex', gap: 4, marginBottom: 'var(--space-3)' }}>
                    {[opt.surface, opt.accent + '30', opt.surface].map((c, i) => (
                      <div key={i} style={{ flex: 1, height: 20, borderRadius: 3, background: c }} />
                    ))}
                  </div>
                  <span style={{ fontWeight: 700, fontSize: 13, color: opt.textPrimary, display: 'block', marginBottom: 2 }}>
                    {opt.label}
                  </span>
                  {isActive && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        fontFamily: 'var(--font-mono)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: opt.accent,
                      }}
                    >
                      ACTIVE
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Section>

        {/* ── Calibration ── */}
        <Section
          title="🎯 Calibration"
          subtitle="Re-run the eye calibration if the gaze cursor feels off or you've changed your position."
        >
          <button
            onClick={() => { localStorage.removeItem('calibration'); navigate('/calibration'); }}
            className="btn-outline"
          >
            Run Calibration
          </button>
        </Section>

        {/* ── Account — restrained, not a danger-red card ── */}
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: 'var(--space-6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-5)',
          }}
        >
          <div>
            <p style={{ fontWeight: 700, fontSize: 15, margin: '0 0 var(--space-1)' }}>Account</p>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Sign out and return to the home page.</p>
          </div>
          <button
            onClick={handleLogout}
            style={{
              padding: '9px 20px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--danger-surface)',
              border: '1px solid var(--danger-border)',
              color: 'var(--danger)',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
              fontFamily: 'var(--font-body)',
              whiteSpace: 'nowrap',
              transition: 'background 0.15s ease',
            }}
          >
            Sign Out
          </button>
        </div>

      </div>
    </div>
  );
}

export default Settings;