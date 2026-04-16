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

            // Left eye (user's left)
            // inner: 362, outer: 263, top: 386, bottom: 374
            const l_iris = lm[468];
            const d_l_inner = ptDist(l_iris, lm[362]);
            const d_l_outer = ptDist(l_iris, lm[263]);
            const ratio_l_x = d_l_outer / (d_l_inner + d_l_outer + 1e-6);

            const d_l_top = ptDist(l_iris, lm[386]);
            const d_l_bot = ptDist(l_iris, lm[374]);
            const ratio_l_y = d_l_top / (d_l_top + d_l_bot + 1e-6);

            // Right eye (user's right)
            // inner: 133, outer: 33, top: 159, bottom: 145
            const r_iris = lm[473];
            const d_r_inner = ptDist(r_iris, lm[133]);
            const d_r_outer = ptDist(r_iris, lm[33]);
            const ratio_r_x = d_r_inner / (d_r_inner + d_r_outer + 1e-6);

            const d_r_top = ptDist(r_iris, lm[159]);
            const d_r_bot = ptDist(r_iris, lm[145]);
            const ratio_r_y = d_r_top / (d_r_top + d_r_bot + 1e-6);

            const ratio_x = (ratio_l_x + ratio_r_x) / 2;
            const ratio_y = (ratio_l_y + ratio_r_y) / 2;

            // X = 0 (left), 1 (right)
            // Y = 0 (up), 1 (down)
            irisPathsRef.current = { x: ratio_x, y: ratio_y };
          }

          // EAR blink detection using eye landmarks 159, 145, 33, 133
          try {
            const p1 = lm[159], p2 = lm[145], p3 = lm[33], p4 = lm[133];
            if (p1 && p2 && p3 && p4) {
              const vDist = Math.abs(p1.y - p2.y);
              const hDist = Math.abs(p3.x - p4.x);
              earRef.current = hDist > 0 ? vDist / hDist : 1;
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
      if (videoRef.current) {
        videoRef.current.addEventListener('canplay', sendFrame, { once: true });
        // Fallback: start anyway after 2 seconds
        setTimeout(() => {
          if (active && videoRef.current && videoRef.current.readyState >= 2) {
            sendFrame();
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

  return { videoRef, canvasRef, irisPathsRef, earRef, status, errorMsg };
}