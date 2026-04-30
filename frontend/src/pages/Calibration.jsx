import React, { useState, useEffect, useRef, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFaceMesh } from '../hooks/useFaceMesh';
import { AuthContext } from '../contexts/AuthContext';
import { SettingsContext } from '../contexts/SettingsContext';

// 5 calibration points: corners + center
const CALIBRATION_POINTS = [
  { id: 0, x: 10, y: 10, label: 'Top-Left' },
  { id: 1, x: 50, y: 10, label: 'Top-Center' },
  { id: 2, x: 90, y: 10, label: 'Top-Right' },
  { id: 3, x: 10, y: 50, label: 'Middle-Left' },
  { id: 4, x: 50, y: 50, label: 'Center' },
  { id: 5, x: 90, y: 50, label: 'Middle-Right' },
  { id: 6, x: 10, y: 90, label: 'Bottom-Left' },
  { id: 7, x: 50, y: 90, label: 'Bottom-Center' },
  { id: 8, x: 90, y: 90, label: 'Bottom-Right' },
];

function Calibration() {
  const { videoRef, canvasRef, irisPathsRef, earRef, status, errorMsg } = useFaceMesh();
  const { api } = useContext(AuthContext);
  const { setBlinkThreshold, setIsBlinkCalibrated } = useContext(SettingsContext);
  const navigate = useNavigate();

  const [phase, setPhase] = useState('blink'); // 'blink' | 'gaze'
  const [blinkCalibrationProgress, setBlinkCalibrationProgress] = useState(0);
  const blinkSamplesRef = useRef([]);

  const [currentPoint, setCurrentPoint] = useState(0);
  const [completed, setCompleted] = useState([]);    // array of recorded { irisX, irisY, ptX, ptY }
  const [isSampling, setIsSampling] = useState(false);
  const [samplesCollected, setSamplesCollected] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDone, setIsDone] = useState(false);
  
  const samplesRef = useRef([]);
  const samplingIntervalRef = useRef(null);

  // Research 1.3: Adaptive, Personalized EAR Threshold
  useEffect(() => {
    if (phase === 'blink' && status === 'active') {
      const duration = 2500; // 2.5 seconds
      const startTime = Date.now();
      
      const interval = setInterval(() => {
        const now = Date.now();
        const elapsed = now - startTime;
        setBlinkCalibrationProgress(Math.min(100, (elapsed / duration) * 100));

        // Collect EAR samples
        blinkSamplesRef.current.push(earRef.current);

        if (elapsed >= duration) {
          clearInterval(interval);
          
          // Calculate personalized threshold
          const avgOpenEAR = blinkSamplesRef.current.reduce((a, b) => a + b, 0) / blinkSamplesRef.current.length;
          const personalizedThreshold = avgOpenEAR * 0.75; // 75% heuristic (Research 1.3)
          
          setBlinkThreshold(personalizedThreshold);
          setIsBlinkCalibrated(true);
          setPhase('gaze');
        }
      }, 50);

      return () => clearInterval(interval);
    }
  }, [phase, status, setBlinkThreshold, setIsBlinkCalibrated, earRef]);

  // On mount, clear any old calibration so Tracker doesn't skip us
  useEffect(() => {
    localStorage.removeItem('calibration');
  }, []);

  const handleDotClick = () => {
    if (currentPoint >= CALIBRATION_POINTS.length) return;
    if (isSampling || animating) return;

    setIsSampling(true);
    setSamplesCollected(0);
    samplesRef.current = [];

    // Research 3.2: Multi-Sample Per Point
    // Collect 15 samples over ~500ms
    const totalSamples = 15;
    const intervalTime = 30; // ~33ms per sample (30fps)

    samplingIntervalRef.current = setInterval(() => {
      const iris = irisPathsRef.current;
      samplesRef.current.push({ x: iris.x, y: iris.y });
      setSamplesCollected(prev => prev + 1);

      if (samplesRef.current.length >= totalSamples) {
        clearInterval(samplingIntervalRef.current);
        
        // Average the samples
        const avgX = samplesRef.current.reduce((acc, s) => acc + s.x, 0) / totalSamples;
        const avgY = samplesRef.current.reduce((acc, s) => acc + s.y, 0) / totalSamples;
        
        const pt = CALIBRATION_POINTS[currentPoint];
        const record = {
          irisX: avgX,
          irisY: avgY,
          ptX: pt.x / 100,
          ptY: pt.y / 100,
        };

        const newCompleted = [...completed, record];
        setCompleted(newCompleted);
        setIsSampling(false);
        setAnimating(true);

        setTimeout(() => {
          setAnimating(false);
          if (currentPoint + 1 >= CALIBRATION_POINTS.length) {
            finishCalibration(newCompleted);
          } else {
            setCurrentPoint(currentPoint + 1);
          }
        }, 400);
      }
    }, intervalTime);
  };

  const finishCalibration = async (records) => {
    setSaving(true);
    setIsDone(true);

    const irisXs = records.map(r => r.irisX);
    const irisYs = records.map(r => r.irisY);

    const transformFunction = {
      minX: Math.min(...irisXs),
      maxX: Math.max(...irisXs),
      minY: Math.min(...irisYs),
      maxY: Math.max(...irisYs),
      screenW: window.innerWidth,
      screenH: window.innerHeight,
    };

    localStorage.setItem('calibration', JSON.stringify(transformFunction));

    try {
      await api.post('/calibration', { transformFunction });
    } catch (err) {
      console.warn('Could not save calibration to server, localStorage only:', err);
    }

    setSaving(false);
    setTimeout(() => navigate('/tracker'), 1200);
  };

  const pt = CALIBRATION_POINTS[currentPoint];

  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ background: 'radial-gradient(ellipse at center, #1e1b4b 0%, #0f172a 100%)' }}
    >
      {/* ── Camera preview (top-left corner) ── */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          width: 240,
          height: 180,
          borderRadius: 12,
          overflow: 'hidden',
          border: `2px solid ${status === 'active' ? '#22c55e' : '#475569'}`,
          zIndex: 20,
          background: '#000',
          boxShadow: '0 4px 24px rgba(0,0,0,0.6)',
        }}
      >
        {/* Video always rendered so camera feed visible immediately */}
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scaleX(-1)',
            display: 'block',
          }}
        />
        {/* Canvas overlaid for mesh dots */}
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        />
        {/* Status overlay */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          padding: '4px 8px',
          background: 'rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 11,
          fontWeight: 600,
          color: status === 'active' ? '#22c55e' : status === 'error' ? '#ef4444' : '#f59e0b',
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor', display: 'inline-block', animation: 'pulse 1.2s infinite' }}></span>
          {status === 'idle' && 'Starting camera...'}
          {status === 'requesting' && 'Loading AI model...'}
          {status === 'active' && 'Face tracking active'}
          {status === 'error' && 'Camera error'}
        </div>
      </div>

      {/* ── Error message ── */}
      {status === 'error' && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'rgba(239,68,68,0.15)',
          border: '1px solid rgba(239,68,68,0.4)',
          borderRadius: 12,
          padding: '24px 36px',
          color: '#f87171',
          textAlign: 'center',
          zIndex: 50,
          maxWidth: 400,
        }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📷</div>
          <h2 style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>Camera Access Required</h2>
          <p style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 16, color: '#fca5a5' }}>{errorMsg}</p>
          <button
            onClick={() => window.location.reload()}
            className="btn-primary"
            style={{ margin: '0 auto' }}
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Progress & Instructions ── */}
      {!isDone && (
        <div style={{
          position: 'absolute',
          top: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 20,
          textAlign: 'center',
          width: '100%',
          maxWidth: 400,
        }}>
          {phase === 'blink' ? (
            <>
              <h1 style={{ color: 'white', fontWeight: 700, fontSize: 24, marginBottom: 8 }}>
                Blink Calibration
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 15, marginBottom: 16 }}>
                Look at the screen and keep your eyes <span style={{ color: '#22c55e', fontWeight: 700 }}>open</span>.
              </p>
              <div style={{ width: '100%', height: 6, background: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ width: `${blinkCalibrationProgress}%`, height: '100%', background: '#22c55e', transition: 'width 0.1s linear' }} />
              </div>
            </>
          ) : (
            <>
              <h1 style={{ color: 'white', fontWeight: 700, fontSize: 22, marginBottom: 6 }}>
                Gaze Calibration
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14, marginBottom: 12 }}>
                Look at the <span style={{ color: '#f87171', fontWeight: 700 }}>red dot</span> and{' '}
                <span style={{ color: '#6366f1', fontWeight: 700 }}>click it</span>
              </p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                {CALIBRATION_POINTS.map((p, i) => (
                  <div
                    key={i}
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: i < completed.length ? '#22c55e' : i === currentPoint ? '#6366f1' : 'rgba(255,255,255,0.2)',
                      transition: 'background 0.3s',
                    }}
                  />
                ))}
              </div>
              <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 6 }}>
                Point {Math.min(currentPoint + 1, CALIBRATION_POINTS.length)} of {CALIBRATION_POINTS.length} — {pt.label}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Calibration dots ── */}
      {!isDone && phase === 'gaze' && CALIBRATION_POINTS.map((p) => {
        const isCurrent = p.id === currentPoint;

        if (!isCurrent && p.id >= completed.length) return null;
        if (p.id < completed.length) {
          // Completed dot — show green tick
          return (
            <div
              key={p.id}
              style={{
                position: 'absolute',
                left: `${p.x}%`,
                top: `${p.y}%`,
                transform: 'translate(-50%, -50%)',
                width: 24,
                height: 24,
                borderRadius: '50%',
                background: '#22c55e',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                fontSize: 14,
                fontWeight: 700,
                zIndex: 10,
                opacity: 0.8,
              }}
            >
              ✓
            </div>
          );
        }

        // Active dot
        return (
          <div
            key={p.id}
            onClick={handleDotClick}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              top: `${p.y}%`,
              transform: `translate(-50%, -50%) scale(${animating ? 0.5 : 1})`,
              width: 50,
              height: 50,
              borderRadius: '50%',
              background: 'radial-gradient(circle, #ff4444 0%, #cc0000 100%)',
              cursor: isSampling ? 'wait' : 'pointer',
              zIndex: 30,
              boxShadow: '0 0 0 8px rgba(255,68,68,0.2), 0 0 30px rgba(255,68,68,0.5)',
              animation: animating || isSampling ? 'none' : 'pulse 1.2s ease-in-out infinite',
              transition: 'transform 0.3s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isSampling && (
              <svg width="100%" height="100%" viewBox="0 0 50 50">
                <circle
                  cx="25"
                  cy="25"
                  r="22"
                  fill="none"
                  stroke="rgba(255,255,255,0.3)"
                  strokeWidth="4"
                />
                <circle
                  cx="25"
                  cy="25"
                  r="22"
                  fill="none"
                  stroke="white"
                  strokeWidth="4"
                  strokeDasharray={`${(samplesCollected / 15) * 138} 138`}
                  transform="rotate(-90 25 25)"
                />
              </svg>
            )}
          </div>
        );
      })}

      {/* ── Done overlay ── */}
      {isDone && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50,
        }}>
          <div style={{
            background: 'rgba(34,197,94,0.15)',
            border: '1px solid rgba(34,197,94,0.4)',
            borderRadius: 16,
            padding: '40px 60px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: 60, marginBottom: 16 }}>✅</div>
            <h2 style={{ color: '#22c55e', fontWeight: 800, fontSize: 28, marginBottom: 8 }}>
              Calibration Complete!
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16 }}>
              {saving ? 'Saving to server...' : 'Opening your eye keyboard...'}
            </p>
            {saving && (
              <div className="spinner" style={{ margin: '16px auto 0', borderTopColor: '#22c55e' }}></div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Calibration;