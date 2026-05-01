import { useEffect, useRef, useState } from 'react';

// Iris landmark indices from MediaPipe Face Mesh
const LEFT_IRIS = [468, 469, 470, 471, 472];   // left iris (appears on right side of mirrored feed)
const RIGHT_IRIS = [473, 474, 475, 476, 477];  // right iris

// 3D Euclidean distance helper
function ptDist(p1, p2) {
  return Math.sqrt((p1.x - p2.x)**2 + (p1.y - p2.y)**2 + (p1.z - p2.z)**2);
}

/**
 * Wait for window.FaceMesh to be available (loaded via CDN script tag).
 * Polls every 200ms for up to 15 seconds.
 */
function waitForFaceMesh() {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      if (window.FaceMesh) {
        resolve(window.FaceMesh);
      } else if (attempts > 75) {
        reject(new Error('FaceMesh CDN script did not load in time'));
      } else {
        attempts++;
        setTimeout(check, 200);
      }
    };
    check();
  });
}

export function useFaceMesh() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const irisPathsRef = useRef({ x: 0.5, y: 0.5 });
  const earRef = useRef(1.0);
  const earBaselineRef = useRef(0.25); // Added for 1.3: Adaptive baseline
  const faceMeshRef = useRef(null);
  const streamRef = useRef(null);
  const animFrameRef = useRef(null);

  const [status, setStatus] = useState('idle'); // 'idle' | 'requesting' | 'active' | 'error'
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;

    async function init() {
      setStatus('requesting');

      // --- 1. Get camera stream ---
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
          audio: false,
        });
      } catch (err) {
        console.error('[useFaceMesh] Camera error:', err);
        setStatus('error');
        setErrorMsg('Camera access denied. Please allow camera and refresh.');
        return;
      }

      if (!active) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }

      streamRef.current = stream;

      // Attach stream to video element immediately so user sees themselves
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) videoRef.current.play().catch(() => {});
        };
      }

      // --- 2. Wait for FaceMesh CDN script ---
      let FaceMeshClass;
      try {
        FaceMeshClass = await waitForFaceMesh();
      } catch (err) {
        console.error('[useFaceMesh] FaceMesh load error:', err);
        setStatus('error');
        setErrorMsg('Failed to load AI model. Check your internet connection.');
        return;
      }
      if (!active) return;

      // --- 3. Initialize FaceMesh ---
      const faceMesh = new FaceMeshClass({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`,
      });

      faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,       // REQUIRED for iris tracking (points 468-477)
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      faceMesh.onResults((results) => {
        if (!active || !canvasRef.current || !videoRef.current) return;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;

        canvas.width = vw;
        canvas.height = vh;

        const ctx = canvas.getContext('2d');
        ctx.save();

        // Mirror the canvas so it looks like a selfie mirror
        ctx.translate(vw, 0);
        ctx.scale(-1, 1);

        // Draw camera frame first
        ctx.drawImage(video, 0, 0, vw, vh);

        // Restore for non-mirrored dot drawing
        ctx.restore();

        if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
          const lm = results.multiFaceLandmarks[0];

          // Draw all 468 facial mesh points (small grey dots)
          ctx.fillStyle = 'rgba(0, 255, 100, 0.5)';
          for (let i = 0; i < 468; i++) {
            const pt = lm[i];
            if (!pt) continue;
            // Account for mirroring: flip x
            const px = (1 - pt.x) * vw;
            const py = pt.y * vh;
            ctx.beginPath();
            ctx.arc(px, py, 1, 0, Math.PI * 2);
            ctx.fill();
          }

          // Draw iris points in red/cyan and compute gaze position
          // Calculate Head-Invariant relative iris position
          if (lm[468] && lm[473]) {
            // Draw pure iris centers on preview for feedback
            ctx.fillStyle = '#ff3333';
            ctx.beginPath(); ctx.arc((1 - lm[468].x) * vw, lm[468].y * vh, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc((1 - lm[473].x) * vw, lm[473].y * vh, 2, 0, Math.PI * 2); ctx.fill();

            // Normalize landmarks by Inter-Ocular Distance (IOD) for scale-invariance (Research 2.3)
            const iod = ptDist(lm[133], lm[362]) + 1e-6;

            // Left eye (user's left)
            // inner: 362, outer: 263, top: 386, bottom: 374
            const l_iris = lm[468];
            const d_l_x = (l_iris.x - lm[362].x) / iod;
            const d_l_y = (l_iris.y - (lm[386].y + lm[374].y) / 2) / iod;

            // Right eye (user's right)
            // inner: 133, outer: 33, top: 159, bottom: 145
            const r_iris = lm[473];
            const d_r_x = (lm[133].x - r_iris.x) / iod;
            const d_r_y = (r_iris.y - (lm[159].y + lm[145].y) / 2) / iod;

            const ratio_x = (d_l_x + d_r_x) / 2;
            const ratio_y = (d_l_y + d_r_y) / 2;

            // X = 0 (left), 1 (right) -- Note: These are now relative offsets, but
            // the linear calibration in Tracker.jsx will still map them to screen space.
            irisPathsRef.current = { x: ratio_x, y: ratio_y };
          }

          // Bilateral EAR blink detection + EMA Smoothing (Research Part 1.1 & 1.2)
          try {
            // Standard 6-point EAR calculation for better accuracy
            // Right eye (user's right): 
            // horizontal 33, 133; vertical (160, 144), (158, 153)
            const rH1 = lm[33], rH2 = lm[133];
            const rV1 = lm[160], rV2 = lm[144], rV3 = lm[158], rV4 = lm[153];
            
            // Left eye (user's left): 
            // horizontal 362, 263; vertical (385, 380), (387, 373)
            const lH1 = lm[362], lH2 = lm[263];
            const lV1 = lm[385], lV2 = lm[380], lV3 = lm[387], lV4 = lm[373];

            if (rH1 && rH2 && rV1 && rV2 && rV3 && rV4 && lH1 && lH2 && lV1 && lV2 && lV3 && lV4) {
              const rHDist = ptDist(rH1, rH2);
              const rightEAR = rHDist > 0 ? (ptDist(rV1, rV2) + ptDist(rV3, rV4)) / (2 * rHDist) : 1;

              const lHDist = ptDist(lH1, lH2);
              const leftEAR = lHDist > 0 ? (ptDist(lV1, lV2) + ptDist(lV3, lV4)) / (2 * lHDist) : 1;

              const bilateralEAR = (rightEAR + leftEAR) / 2;

              // Apply Exponential Moving Average (EMA) with alpha = 0.2 for better responsiveness
              if (earRef.current === 1.0) {
                earRef.current = bilateralEAR;
                earBaselineRef.current = bilateralEAR;
              } else {
                earRef.current = 0.2 * bilateralEAR + 0.8 * earRef.current;
              }

              // Update personalized threshold baseline (slowly drift down, instantly jump up)
              if (earRef.current > earBaselineRef.current) {
                // Instantly track peak open eye
                earBaselineRef.current = earRef.current;
              } else if (earRef.current > earBaselineRef.current * 0.75) {
                // If eyes are just resting slightly lower, adapt baseline slowly. 
                // Ignore blinks (drop below 75% of baseline) to not pull baseline down.
                earBaselineRef.current = 0.99 * earBaselineRef.current + 0.01 * earRef.current;
              }
            }
          } catch (_) {}
        }
      });

      faceMeshRef.current = faceMesh;
      setStatus('active');

      // --- 4. Feed frames to FaceMesh ---
      async function sendFrame() {
        if (!active || !videoRef.current) return;
        const video = videoRef.current;
        if (video.readyState >= 2 && !video.paused) {
          try {
            await faceMesh.send({ image: video });
          } catch (e) {
            // Non-fatal — just skip frame
          }
        }
        if (active) {
          animFrameRef.current = requestAnimationFrame(sendFrame);
        }
      }

      // Wait for video to be ready before sending frames
      // Guard flag prevents both canplay + timeout from double-starting the loop
      let frameStarted = false;
      const startFrameLoop = () => {
        if (frameStarted) return;
        frameStarted = true;
        sendFrame();
      };
      if (videoRef.current) {
        videoRef.current.addEventListener('canplay', startFrameLoop, { once: true });
        // Fallback: start anyway after 2 seconds if canplay hasn't fired yet
        setTimeout(() => {
          if (active && videoRef.current && videoRef.current.readyState >= 2) {
            startFrameLoop();
          }
        }, 2000);
      }
    }

    init();

    return () => {
      active = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
      if (faceMeshRef.current) {
        try { faceMeshRef.current.close(); } catch (_) {}
        faceMeshRef.current = null;
      }
    };
  }, []);

  return { videoRef, canvasRef, irisPathsRef, earRef, earBaselineRef, status, errorMsg };
}