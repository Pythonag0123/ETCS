import React, { useEffect, useRef, useState, useContext } from 'react';
import { useFaceMesh } from '../hooks/useFaceMesh';
import { AuthContext } from '../contexts/AuthContext';
import { SettingsContext } from '../contexts/SettingsContext';
import { useNavigate } from 'react-router-dom';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
  ['SPACE', 'BACK', 'CLEAR', 'SPEAK'],
];

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function mapRange(v, inMin, inMax, outMin, outMax) {
  if (inMax === inMin) return (outMin + outMax) / 2;
  return ((v - inMin) / (inMax - inMin)) * (outMax - outMin) + outMin;
}

const KEY_LABEL = { BACK: '⌫', SPACE: 'SPACE', SPEAK: '🔊', CLEAR: '✕' };

function Tracker() {
  const { videoRef, canvasRef, earRef, earBaselineRef, status } = useFaceMesh();
  const { scanSpeed, blinkSensitivity } = useContext(SettingsContext);
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [text, setText] = useState('');
  const textRef      = useRef('');
  const keyEls       = useRef({});
  
  const isTyping       = useRef(false);
  const rafRef         = useRef(null);
  const isBlinking     = useRef(false);
  const blinkFrameCount = useRef(0);

  const scanStateRef    = useRef('row'); // 'row' | 'col'
  const selectedRowRef  = useRef(0);
  const selectedColRef  = useRef(0);
  const lastScanTimeRef = useRef(0);

  const [lastTyped, setLastTyped]     = useState('');

  useEffect(() => { textRef.current = text; }, [text]);

  const triggerKey = (key) => {
    if (isTyping.current) return;
    isTyping.current = true;
    setLastTyped(key);
    setTimeout(() => setLastTyped(''), 550);

    if      (key === 'SPACE') setText(t => t + ' ');
    else if (key === 'BACK')  setText(t => t.slice(0, -1));
    else if (key === 'CLEAR') setText('');
    else if (key === 'SPEAK') {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(
          new SpeechSynthesisUtterance(textRef.current || 'Nothing typed yet')
        );
      }
    } else {
      setText(t => t + key);
    }
    setTimeout(() => { isTyping.current = false; }, 900);
  };

  useEffect(() => {
    const loop = (timestamp) => {
      if (status !== 'active') {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const speed = scanSpeed || 1500;

      // Handle highlighting progression
      if (timestamp - lastScanTimeRef.current > speed && !isTyping.current) {
        if (scanStateRef.current === 'row') {
          selectedRowRef.current = (selectedRowRef.current + 1) % KEYBOARD_ROWS.length;
        } else if (scanStateRef.current === 'col') {
          const rowLen = KEYBOARD_ROWS[selectedRowRef.current].length;
          selectedColRef.current = (selectedColRef.current + 1) % rowLen;
        }
        lastScanTimeRef.current = timestamp;
      }

      // Handle rendering highlights
      KEYBOARD_ROWS.forEach((row, rIdx) => {
        row.forEach((key, cIdx) => {
          const el = keyEls.current[key];
          if (!el) return;

          if (scanStateRef.current === 'row') {
            if (rIdx === selectedRowRef.current) {
              el.style.background = 'var(--bg-overlay)';
              el.style.borderColor = 'var(--accent-border)';
              el.style.boxShadow = '';
            } else {
              el.style.background = 'var(--key-bg)';
              el.style.borderColor = 'var(--key-border)';
              el.style.boxShadow = '';
            }
          } else if (scanStateRef.current === 'col') {
            if (rIdx === selectedRowRef.current && cIdx === selectedColRef.current) {
              el.style.background = 'var(--bg-overlay)';
              el.style.borderColor = 'var(--accent)';
              el.style.boxShadow = '0 0 12px var(--accent-glow)';
            } else if (rIdx === selectedRowRef.current) {
              el.style.background = 'var(--key-bg)';
              el.style.borderColor = 'var(--accent-border)';
              el.style.boxShadow = '';
            } else {
              el.style.background = 'var(--key-bg)';
              el.style.borderColor = 'var(--key-border)';
              el.style.boxShadow = '';
            }
          }
        });
      });

      // Blink detection acts exclusively as "Select"
      const currentEar = earRef.current;
      const baselineEar = earBaselineRef ? earBaselineRef.current : 0.3;
      
      // Calculate personalized threshold dynamically (75% heuristic per Research Part 1.3)
      // Allow user setting `blinkSensitivity` to tune the 75% scalar up or down slightly.
      const scalar = blinkSensitivity || 0.75;
      const EAR_THRESH = baselineEar * scalar;

      const MIN_BLINK_FRAMES = 2;   // min ~66ms
      const MAX_BLINK_FRAMES = 15;  // max ~500ms

      if (currentEar < EAR_THRESH) {
        blinkFrameCount.current++;
        isBlinking.current = true;
      } else {
        if (isBlinking.current) {
          isBlinking.current = false;

          // Intentional blink confirmed! (Research Part 1.4: Frame Gating)
          if (
            blinkFrameCount.current >= MIN_BLINK_FRAMES &&
            blinkFrameCount.current <= MAX_BLINK_FRAMES &&
            !isTyping.current
          ) {
            if (scanStateRef.current === 'row') {
              // Lock into column scan
              scanStateRef.current = 'col';
              selectedColRef.current = 0;
              lastScanTimeRef.current = timestamp; // reset timer so they have full time
            } else if (scanStateRef.current === 'col') {
              // Select letter
              const hitKey = KEYBOARD_ROWS[selectedRowRef.current][selectedColRef.current];
              triggerKey(hitKey);
              
              if (keyEls.current[hitKey]) {
                keyEls.current[hitKey].style.background = 'var(--key-active)';
                setTimeout(() => {
                  if (keyEls.current[hitKey]) keyEls.current[hitKey].style.background = 'var(--key-bg)';
                }, 280);
              }
              
              // Reset to row scan
              scanStateRef.current = 'row';
              selectedRowRef.current = 0;
              lastScanTimeRef.current = timestamp;
            }
          }
          // Reset frames for next blink
          blinkFrameCount.current = 0;
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [scanSpeed, status]);

  const statusColor = status === 'active' ? 'var(--success)' : status === 'error' ? 'var(--danger)' : 'var(--warning)';
  const statusLabel = { active: 'Tracking active', requesting: 'Loading…', error: 'Camera error', initializing: 'Initializing…' }[status] ?? 'Initializing…';

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        overflow: 'hidden',
        background: 'var(--bg)',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-body)',
      }}
    >
      {/* ══ LEFT SIDEBAR ══ */}
      <aside
        style={{
          width: 252,
          minWidth: 252,
          display: 'flex',
          flexDirection: 'column',
          borderRight: '1px solid var(--border)',
          background: 'var(--bg-raised)',
        }}
      >
        {/* Logo strip */}
        <div
          style={{
            padding: 'var(--space-4) var(--space-4)',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
          }}
        >
          <div
            style={{
              width: 30, height: 30,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width="16" height="10" viewBox="0 0 18 12" fill="none" aria-hidden="true">
              <path d="M9 0C4 0 1 6 1 6s3 6 8 6 8-6 8-6-3-6-8-6Z" stroke="oklch(0.10 0.010 220)" strokeWidth="2" fill="none" />
              <circle cx="9" cy="6" r="2.4" fill="oklch(0.10 0.010 220)" />
            </svg>
          </div>
          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 15, letterSpacing: '-0.01em' }}>ETCS</span>
        </div>

        {/* Camera preview */}
        <div style={{ padding: 'var(--space-3) var(--space-4)', flex: '0 0 auto' }}>
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.10em',
              color: 'var(--text-disabled)',
              marginBottom: 'var(--space-2)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            Camera Feed
          </div>
          <div className="camera-container" style={{ aspectRatio: '4/3' }}>
            <video ref={videoRef} playsInline autoPlay muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', display: 'block' }} />
            <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
          </div>

          {/* Status row */}
          <div style={{ marginTop: 'var(--space-2)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <span
              style={{
                width: 7, height: 7,
                borderRadius: '50%',
                background: statusColor,
                display: 'inline-block',
                flexShrink: 0,
                animation: status === 'active' ? 'pulse 2s infinite' : 'none',
              }}
            />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{statusLabel}</span>
          </div>
        </div>

        {/* Blink hint */}
        <div
          style={{
            padding: '0 var(--space-4) var(--space-3)',
            fontSize: 12,
            color: 'var(--text-secondary)',
            lineHeight: 1.5,
          }}
        >
          Wait for your row or letter to highlight, then{' '}
          <strong style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>blink</strong>{' '}
          to select it.
        </div>

        <div style={{ flex: 1 }} />

        {/* Action buttons */}
        <div
          style={{
            padding: 'var(--space-3) var(--space-4)',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
          }}
        >
          <button onClick={() => { localStorage.removeItem('calibration'); navigate('/calibration'); }} className="btn-outline" style={{ padding: '8px 12px', fontSize: 13, justifyContent: 'flex-start' }}>
            🎯 Recalibrate
          </button>
          <button onClick={() => navigate('/settings')} className="btn-outline" style={{ padding: '8px 12px', fontSize: 13, justifyContent: 'flex-start' }}>
            ⚙ Settings
          </button>
          <button
            onClick={() => { logout(); navigate('/'); }}
            style={{
              padding: '8px 12px',
              fontSize: 13,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--danger-border)',
              background: 'var(--danger-surface)',
              color: 'var(--danger)',
              cursor: 'pointer',
              fontFamily: 'var(--font-body)',
              fontWeight: 600,
              textAlign: 'left',
              transition: 'background 0.15s',
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* ══ MAIN ══ */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Text buffer */}
        <div
          style={{
            padding: 'var(--space-4) var(--space-5)',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-raised)',
            minHeight: 96,
            maxHeight: 132,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.10em',
              color: 'var(--text-disabled)',
              marginBottom: 'var(--space-2)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            Text Buffer
          </div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 26,
              fontWeight: 500,
              color: text ? 'var(--text-primary)' : 'var(--text-disabled)',
              wordBreak: 'break-all',
              lineHeight: 1.3,
            }}
          >
            {text || 'Look at keys to start typing…'}
            {text && <span style={{ opacity: 0.4, animation: 'pulse 1.2s infinite' }}>|</span>}
          </div>
        </div>

        {/* Last-typed flash — softened */}
        {lastTyped && (
          <div
            aria-live="assertive"
            aria-atomic="true"
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'var(--accent)',
              color: 'oklch(0.10 0.010 220)',
              fontFamily: 'var(--font-mono)',
              fontSize: 64,
              fontWeight: 700,
              padding: '18px 36px',
              borderRadius: 'var(--radius-lg)',
              zIndex: 100,
              pointerEvents: 'none',
              animation: 'fadeIn 0.08s ease forwards',
            }}
          >
            {KEY_LABEL[lastTyped] ?? lastTyped}
          </div>
        )}

        {/* Keyboard */}
        <div
          style={{
            flex: 1,
            padding: 'var(--space-4) var(--space-5)',
            background: 'var(--keyboard-bg)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-2)',
            overflow: 'hidden',
          }}
        >
          {KEYBOARD_ROWS.map((row, ri) => (
            <div key={ri} style={{ display: 'flex', gap: 'var(--space-1)', flex: 1 }}>
              {row.map((key) => (
                <div
                  key={key}
                  ref={el => { keyEls.current[key] = el; }}
                  role="button"
                  aria-label={key === 'BACK' ? 'Backspace' : key === 'SPEAK' ? 'Speak text' : key}
                  style={{
                    flex: key === 'SPACE' ? 3 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--key-border)',
                    background: 'var(--key-bg)',
                    color: 'var(--key-text)',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 600,
                    fontSize: key.length > 3 ? 12 : key.length > 1 ? 14 : 20,
                    cursor: 'default',
                    userSelect: 'none',
                    transition: 'box-shadow 0.06s ease',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {KEY_LABEL[key] ?? key}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Tracker;