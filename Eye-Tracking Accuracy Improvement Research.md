# Eye-Tracking Accuracy Improvement: Research & Recommendations

## Executive Summary

The current implementation achieves roughly 20% practical accuracy primarily due to four compounding issues: single-eye EAR measurement with no smoothing, a hardcoded threshold that ignores per-user anatomy, a rudimentary min/max gaze calibration that can't model the nonlinearity of the iris-to-screen mapping, and an absence of head-pose compensation. Research across peer-reviewed computer vision literature identifies specific, implementable fixes for each layer — EAR blink detection, gaze coordinate estimation, calibration, and selection UX — that can collectively push typing accuracy above 90%.[^1][^2]

***

## Part 1: Blink Detection Fixes (High Priority — Immediate Gains)

### 1.1 Use Bilateral EAR (Both Eyes Averaged)

The most well-cited fix in blink-detection literature is simple: **always average the EAR from both eyes**. The original EAR algorithm by Soukupová and Čech explicitly states that "since eye blinking is performed by both eyes synchronously, the EAR of both eyes is averaged". Using only the right eye (as in `lm, lm, lm[^33], lm`) creates brittleness whenever that eye is partially occluded, lit unevenly, or blinks fractionally asynchronous. Computing bilateral mean EAR is a one-line change that immediately reduces false-positive and false-negative rates.[^3]

The formula to implement is:

\[
\text{EAR}_{bilateral} = \frac{\text{EAR}_{left} + \text{EAR}_{right}}{2}
\]

where each per-eye EAR is:

\[
\text{EAR} = \frac{\|p_2 - p_6\| + \|p_3 - p_5\|}{2 \cdot \|p_1 - p_4\|}
\]

with points \(p_1\)–\(p_6\) being the six MediaPipe eyelid landmarks. For the left eye, use MediaPipe points `lm, lm` (horizontal) and `lm, lm` (vertical). For the right eye, use `lm[^33], lm` (horizontal) and `lm, lm` (vertical).[^4]

### 1.2 Apply an Exponential Moving Average (EMA) Filter

Raw MediaPipe landmark data jitters on every frame. Without smoothing, a single frame of facial noise can dip the EAR below threshold and fire an unintended blink. An **Exponential Moving Average** applied to the EAR signal is the standard fix, confirmed by multiple studies:[^5]

\[
\text{EAR\_smooth}[n] = \alpha \cdot \text{EAR}[n] + (1 - \alpha) \cdot \text{EAR\_smooth}[n-1]
\]

A smoothing coefficient of **α = 0.1** (i.e., 10% new data, 90% prior) is well-supported as an effective noise suppressor. This should be stored in a `useRef` so it persists across React renders without triggering re-renders. Tighter α (e.g., 0.05) gives more smoothing at the cost of lag; looser α (e.g., 0.2) is more reactive but noisier.[^5]

### 1.3 Adaptive, Personalized EAR Threshold

A hardcoded 0.15 threshold is the single biggest contributor to per-user unreliability. People with deep-set eyes, glasses, or certain face geometries may have a baseline open-eye EAR of 0.20, while someone else might sit at 0.28. A one-size threshold fails both.[^6]

**The recommended approach** is a short calibration phase at startup:
1. Capture 5 seconds of baseline EAR while the user keeps eyes open and looks at the screen.
2. Compute `mean_EAR_open`.
3. Set the blink threshold as `threshold = 0.75 × mean_EAR_open`.

Research on drowsiness detection validated this 75% heuristic to be robust across diverse face shapes. Store this personalized threshold in `localStorage` alongside the gaze calibration data. Optionally let the user recalibrate if lighting changes.[^6]

### 1.4 Require Consecutive Frames (Frame Gating)

Beyond EMA, requiring the EAR to stay below threshold for a **minimum consecutive frame count** (typically 2–3 frames at 30fps ≈ 66–100ms) before firing a blink event virtually eliminates single-frame false positives. A blink duration of 100–400ms is the physiologically normal range, so the guard logic should be:[^7]

```js
// Pseudo-code for useFaceMesh.js
const MIN_BLINK_FRAMES = 2;   // ~66ms at 30fps
const MAX_BLINK_FRAMES = 15;  // ~500ms at 30fps

if (smoothEAR < personalizedThreshold) {
  blinkFrameCount.current++;
} else {
  if (blinkFrameCount.current >= MIN_BLINK_FRAMES &&
      blinkFrameCount.current <= MAX_BLINK_FRAMES) {
    // Intentional blink confirmed
    dispatchBlink();
  }
  blinkFrameCount.current = 0;
}
```

This replaces the current `isBlinking.current = true` time-window approach with a more robust frame-count guard.[^3]

### 1.5 Distinguish Long vs. Short Blinks for Different Actions

Research on intentional blink control systems found that "double blinks" and prolonged blinks have the best overall action-trigger performance. A system where:[^8]

- **Short blink** (2–3 frames) = navigate / advance
- **Long blink** (≥ 15 frames / ~500ms) = confirm / select
- **Double blink** (two short blinks within 800ms) = secondary action (e.g., backspace)

…significantly reduces the false-activation rate compared to a flat single-blink trigger. One published gaze keyboard used a prolonged blink of ≥2 seconds as the selection signal specifically to avoid unintentional selections from regular reflexive blinks.[^9]

***

## Part 2: Gaze Estimation Overhaul (Critical for Dwell-Targeting Mode)

### 2.1 Why the Current min/max Mapping Fails

The current `Calibration.jsx` maps the iris ratio to screen space using:

```
screenX = ((ratio_x - minX) / (maxX - minX)) * window.innerWidth
```

This is a **linear 1D stretch** over a range defined by only 5 samples. The relationship between iris position ratios and actual gaze-on-screen position is inherently nonlinear — it varies with head distance, head angle, and inter-ocular distance. Linear min/max interpolation cannot capture these effects, which is why the gaze cursor drifts significantly when the head moves even slightly.[^10]

### 2.2 Replace Linear Mapping with Polynomial Regression

The published standard for webcam-based eye tracking calibration is **polynomial regression** that fits a mapping from iris features to screen XY coordinates. This requires fitting two polynomials (one for X, one for Y) from the calibration data. A 2nd-order polynomial fit across 9 calibration points is the widely validated minimum for usable accuracy:[^11][^12][^10]

\[
\hat{x}_{screen} = a_0 + a_1 r_x + a_2 r_y + a_3 r_x^2 + a_4 r_y^2 + a_5 r_x r_y
\]

where \(r_x, r_y\) are the iris ratio coordinates. This can be solved via least-squares in the browser using a simple matrix algebra implementation. Published results show polynomial regression can halve calibration error compared to linear mapping.[^13]

**Minimum calibration points**: Research confirms that 5-point calibration and 9-point calibration produce statistically comparable accuracy within the calibrated range, but 9-point is more robust at screen edges and less prone to polynomial overfitting outside the calibrated region. **14+ calibration points can achieve gaze accuracy down to 0.5° of visual angle**, which corresponds to roughly 15–20px at a typical 60cm viewing distance.[^12][^14]

### 2.3 Normalize by Inter-Ocular Distance

Before computing iris ratios, **normalize landmarks by the inter-ocular distance** (Euclidean distance between the inner corners of both eyes). This makes the feature vector scale-invariant to camera distance changes. If the user leans forward or backward during a session, unnormalized ratios will shift the apparent gaze point. Normalization removes this distance dependency:[^15]

```js
const iod = ptDist(lm, lm); // right inner to left inner corner
const norm_iris_x = (iris_x - eyeCenter_x) / iod;
const norm_iris_y = (iris_y - eyeCenter_y) / iod;
```

### 2.4 Head Pose Compensation (Most Impactful Single Change)

The current head-invariant gaze computation uses eye corner distances, but this geometric approach breaks down under yaw, pitch, and roll head rotations. The research-validated approach is to estimate head pose explicitly via `solvePnP` and subtract the head's rotational contribution from the gaze vector.[^16][^17]

MediaPipe's Face Mesh provides 468 3D landmarks. Using a subset of stable landmarks (nose tip, eye corners, chin, mouth corners), `solvePnP` computes the rotation matrix \(R\) and translation vector \(t\) describing the head pose. The iris vector in face-relative coordinates is then:

\[
\vec{g}_{corrected} = R^{-1} \cdot (\vec{iris}_{camera} - \vec{t})
\]

The WEBEYETRACK framework (2025) — a browser-native implementation — demonstrated that adding head-pose awareness reduces PoG (Point-of-Gaze) estimation error increase to just **20% over 20 minutes**, versus **49% drift without head pose compensation** using WebGazer's uncorrected approach. This alone can transform an unusable gaze cursor into a functional one.[^18]

For a JavaScript implementation, the MediaPipe Face Mesh returns a face transformation matrix that encodes the head pose. This can be extracted and used for gaze normalization without a separate solvePnP call.

### 2.5 Apply a Kalman Filter to Gaze Coordinates

For gaze cursor smoothing, a **Kalman filter** outperforms simple moving averages because it adapts its noise estimate dynamically based on signal variance. A MediaPipe + Kalman filter integration study achieved **97.5% accuracy in controlled conditions** and 92.3% in low-light conditions.[^19][^1]

A 2D Kalman filter on the gaze (X, Y) coordinates is available as the `kalman-filter` npm package:[^20]

```js
import { KalmanFilter } from 'kalman-filter';
const kf = new KalmanFilter({
  observation: 2,
  dynamic: 'constant-speed'
});
let gazeState = null;
// In the animation loop:
const observed = [[rawGazeX, rawGazeY]];
gazeState = kf.filter({ previousCorrected: gazeState, observed });
const [smoothX, smoothY] = gazeState.mean.map(v => v);
```

A lightweight pure-JavaScript 1D Kalman filter (no dependencies) is also available for minimal bundle overhead.[^21]

***

## Part 3: Calibration UX Improvements

### 3.1 Increase Calibration Point Count to 9

Moving from 5 to 9 calibration points provides significantly better polynomial fit coverage, especially at screen edges. The standard pattern is a 3×3 grid: four corners, four edge midpoints, and center. Research shows 9 points consistently outperform 5-point calibrations for fitting second-order polynomial mappings.[^22][^12]

### 3.2 Multi-Sample Per Point

Instead of recording a single iris position per calibration point, collect **15–20 frames** while the user fixates the target and average them. This dramatically reduces the influence of a single noisy measurement on the polynomial fit coefficients. WebGazer.js uses this same approach — it builds a regression model from multiple samples per click/fixation event.[^23][^24]

### 3.3 Recalibration Trigger

Gaze accuracy drifts over time as the user shifts position. Implement an automatic recalibration prompt if the gaze cursor error exceeds a threshold (detect by checking if the user's estimated gaze never lands near the key they just selected by blink). A 5-point quick recalibration at any time should be offered via a keyboard shortcut.[^18]

***

## Part 4: Selection Mechanism Strategy

### 4.1 Dwell Time vs. Blink Scanning — What Research Says

| Factor | Row-Column Blink Scan | Gaze Dwell (400–500ms) | Gaze + Single Blink Confirm |
|--------|----------------------|------------------------|----------------------------|
| Speed (WPM) | ~5–8 (estimated) | 11–15.2[^25][^26] | 13–15[^27] |
| Error Rate | High (scan timing) | Moderate (Midas touch) | Low[^8] |
| Cognitive Load | High | Medium | Low |
| Requires Gaze Accuracy | No | Yes (±1 key) | Yes (±1 key) |
| Best For | Severe motor impairment | Most AAC users | General use |

The highest usability ratings come from **dwell-time selection with smoothed gaze feedback**, peaking at 500ms dwell for most users. At 400ms, one study achieved 11.65 WPM with a maximum of 14.83 WPM. However, dwell time requires the gaze cursor to be accurate enough to stay on a key — which requires the Part 2 improvements first.[^26][^28][^29]

If gaze accuracy cannot yet be made reliable, the **Gaze + Blink hybrid** ("400ms gaze fixation on a key then single blink to select") was validated as having the best overall performance among blink-triggered methods.[^8]

### 4.2 The Midas Touch Problem and How to Solve It

The "Midas Touch" problem is that users inadvertently trigger dwell selection whenever they look at any UI element. Solutions from research:[^30]

- **Onset delay**: Do not start the dwell timer for the first 100–150ms of fixation (pure look-around time)[^30]
- **Progressive fill indicator**: Show a circular fill animation so the user knows selection is about to fire and can look away[^31][^30]
- **Neutral zone**: Add an off-keyboard "rest zone" gaze target (e.g., bottom corner) that cancels any pending dwell[^30]
- **Blink-to-cancel**: A quick blink cancels a pending dwell selection[^9]

### 4.3 Multi-Stage Hierarchical Keyboard Layout

A 2024 PLOS ONE study proposed a **multi-stage hierarchical gaze keyboard** that divides the QWERTY layout into progressively smaller halves and quarters, guided by eye movements, before row/column scanning begins. The result: **20% faster task completion** and **30% faster half/quarter selection times** compared to single-step scan, with improved usability ratings. This architecture maps well onto the existing row-scan paradigm but adds a gaze-based pre-filtering stage that narrows the search area before blink confirmation.[^25]

### 4.4 Feedback Design

Research is unambiguous that feedback dramatically impacts eye-typing accuracy:[^32]

- **Combined visual + auditory feedback** outperforms either alone[^32]
- Key highlight should change as gaze approaches (proximity coloring) not just on exact fixation[^33]
- Short dwell times (≤ 450ms) require **simple, crisp feedback** (click sound); longer dwell times can afford animated fills[^33]
- A distinct audio tone for "row locked" vs. "letter selected" reduces cognitive ambiguity in row-column scanning[^32]

***

## Part 5: Architectural Roadmap

### Phase 1 — Immediate Fixes (EAR/Blink Layer)

These changes require modifying only `useFaceMesh.js` and carry no risk of breaking the existing scan UI:

1. Compute bilateral EAR from both eyes' MediaPipe landmarks
2. Apply EMA filter (α = 0.1) to the averaged EAR signal
3. Add startup calibration to derive personalized blink threshold (75% of open-eye mean EAR)
4. Replace time-window blink gating with consecutive-frame counting (MIN=2, MAX=15 frames)
5. Implement long-blink (≥500ms) as confirm, short-blink as advance

**Expected outcome**: Near-elimination of false-positive blinks; significantly more reliable intentional blink detection. These changes alone should double effective accuracy in the scan keyboard mode.

### Phase 2 — Gaze Engine Upgrade

1. Increase calibration to 9 points with multi-frame averaging (20 frames per point)
2. Normalize iris coordinates by inter-ocular distance
3. Replace min/max linear mapping with 2nd-order polynomial regression (least-squares fit)
4. Integrate Kalman filter on gaze X,Y output

**Expected outcome**: A functional gaze cursor with ±1 key accuracy in a typical 10-key-wide QWERTY row, sufficient for dwell-based typing.

### Phase 3 — Selection Mode Upgrade

1. Enable dwell-time mode (500ms default, user-configurable) alongside existing blink-scan mode
2. Add head-pose compensation using the MediaPipe transformation matrix
3. Implement Midas Touch mitigations (onset delay, progressive indicator, rest zone)
4. Add combined visual + auditory feedback
5. Consider hierarchical multi-stage keyboard to reduce required gaze precision per key

**Expected outcome**: 90%+ keystroke accuracy, 10–15 WPM — matching published literature benchmarks for webcam-based gaze keyboards.[^2][^25]

### Phase 4 — Advanced Personalization (Optional)

- Integrate **WebEyeTrack** or **WebGazer.js** as alternative gaze backend — both provide browser-native gaze regression with self-improving calibration[^23][^18]
- Implement few-shot personalized gaze adaptation: WebEyeTrack achieves state-of-the-art performance with ≤9 calibration samples and improves continuously[^18]
- Add LLM-based predictive text to reduce required keystrokes by 40–60%[^34]

***

## Summary of Research-Backed Accuracy Benchmarks

| Configuration | Approximate Accuracy | Source |
|---|---|---|
| Current (single-eye EAR, linear calibration) | ~20% (reported) | — |
| Bilateral EAR + EMA + adaptive threshold | ~70–80% (blink detection) | [^35][^3] |
| + 9-point polynomial calibration + IOD normalization | ~85–90% gaze cursor | [^10][^12][^15] |
| + Head pose compensation + Kalman filter | ~92–97% (controlled lighting) | [^1][^18] |
| + Dwell UX + feedback design | 90%+ typing accuracy, 10–15 WPM | [^2][^25] |

---

## References

1. [MediaPipe Iris and Kalman Filter for Robust Eye Gaze ...](https://www.atlantis-press.com/article/126011300.pdf)

2. [[PDF] Gaze-Based Text Entry with Common RGB Cameras](https://summit.sfu.ca/_flysystem/fedora/2024-07/etd23047.pdf)

3. [[PDF] DIPLOMA THESIS Eye Blink Detection Using Facial Landmarks - CMP](https://cmp.felk.cvut.cz/ftp/articles/cech/Soukupova-TR-2016-05.pdf)

4. [Eye blink detection with OpenCV, Python, and dlib - GeeksforGeeks](https://www.geeksforgeeks.org/python/eye-blink-detection-with-opencv-python-and-dlib/) - Your All-in-One Learning Portal: GeeksforGeeks is a comprehensive educational platform that empowers...

5. [MuseTM-based Eye-blink Detection Algorithm Using a Single ...](https://isip.piconepress.com/conferences/ieee_spmb/2022/papers/l01_03.pdf)

6. [Improving Driver Drowsiness Detection via Personalized EAR/MAR ...](https://arxiv.org/html/2604.22479v1) - For personalized threshold–based detection, each participant undergoes a short calibration phase for...

7. [Pushtogithub23/Eye-Blink-Detection-using-MediaPipe-and-OpenCV](https://github.com/Pushtogithub23/Eye-Blink-Detection-using-MediaPipe-and-OpenCV) - This project performs real-time eye blink detection using the Eye Aspect Ratio (EAR) and MediaPipe's...

8. [Research on a spatial–temporal characterisation of blink-triggered ...](https://www.sciencedirect.com/science/article/abs/pii/S1474034623004251) - The study showed that “double blinks” had the best overall performance. In the “gaze + blink” action...

9. [[PDF] Eye Gaze Controlled Keyboard With Predictive Text](https://oeilresearch.com/wp-content/uploads/2025/05/30-ORJ1664.pdf) - A prolonged blink, typically lasting two seconds, is considered a selection signal and inputs the cu...

10. [Improving eye-tracking calibration accuracy using symbolic regression](https://pmc.ncbi.nlm.nih.gov/articles/PMC6420251/) - However, the computation of the mapping function which provides planar gaze positions from pupil fea...

11. [Journal of Eye Movement Research](https://bop.unibe.ch/JEMR/article/download/9261/13257/45758)

12. [Testing different function fitting methods for mobile eye-tracker ...](https://pmc.ncbi.nlm.nih.gov/articles/PMC10966887/) - During calibration, an eye-tracker fits a mapping function from features to a target gaze point ... ...

13. [Study of Polynomial Mapping Functions in Video-Oculography Eye ...](https://www.youtube.com/watch?v=agxAK5UO4u8) - ... calibration functions, we examined over 400000 models and evaluated ... Eye-Tracking Explained! ...

14. [Frontiers | A review on personal calibration issues for video-oculographic-based gaze tracking](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2024.1309047/full) - Personal calibration is a process of obtaining personal gaze-related information by focusing on some...

15. [How to Build Real-Time Eye Tracking in the Browser - Roboflow Blog](https://blog.roboflow.com/build-eye-tracking-in-browser/) - Learn how to build a real-time, privacy-preserving gaze tracker using MediaPipe FaceMesh and TensorF...

16. [https://dspace.vut.cz/server/api/core/bitstreams/f...](https://dspace.vut.cz/server/api/core/bitstreams/fa48a86b-525e-44e9-b73d-491a4753078e/content)

17. [Strange behavior in Head pose estimation algorithm when face is ...](https://stackoverflow.com/questions/76104761/strange-behavior-in-head-pose-estimation-algorithm-when-face-is-moved-away-from) - I am trying to perform head pose estimation (determine the yaw, pitch, and roll of a face image). I ...

18. [[Literature Review] WEBEYETRACK: Scalable Eye-Tracking for the ...](https://www.themoonlight.io/en/review/webeyetrack-scalable-eye-tracking-for-the-browser-via-on-device-few-shot-personalization) - WEBEYETRACK is a novel open-source framework for scalable, real-time, and privacy-preserving eye-tra...

19. [An Analysis of Kalman Filter based Object Tracking Methods for Fast ...](https://arxiv.org/html/2509.18451v1) - The SORT [10] (Simple Online and Realtime Tracking) algorithm established the baseline for modern KF...

20. [Kalman filter in javascript - GitHub](https://github.com/piercus/kalman-filter) - This library implements following features: N-dimensional Kalman Filter (for multivariate Gaussian);...

21. [Lightweight Javascript library for Noise filtering using Kalman filters](https://www.wouterbulten.nl/posts/lightweight-javascript-library-for-noise-filtering/) - A small library implementing the idea of Kalman filters, without any dependencies, to filter out noi...

22. [Estimation of Gaze Detection Accuracy Using the Calibration ... - PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4732093/) - Calibration by selecting five or nine points [9], As the number of calibration points increases, the...

23. [WebGazer.js: Democratizing Webcam Eye Tracking on the Browser](https://webgazer.cs.brown.edu)

24. [[PDF] WebGazer: Scalable Webcam Eye Tracking Using User Interactions](https://par.nsf.gov/servlets/purl/10024076)

25. [Multi-stage gaze-controlled virtual keyboard using eye tracking](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0309832) - The Words per Minute (WPM) rate attained is 15.2 wpm, marking a 20% increase in text entry speed ove...

26. [PressTapFlick: Exploring a gaze and foot-based multimodal ...](https://www.sciencedirect.com/science/article/abs/pii/S1071581922000167) - We found that with dwell-based selection the highest mean typing speed of 11.65 WPM (max 14.83 WPM) ...

27. [Eye-Blink Detection System for Virtual Keyboard | PDF - Slideshare](https://www.slideshare.net/slideshow/eyeblink-detection-system-for-virtual-keyboard/253132817) - This document describes an eye-blink detection system that can be used as a virtual keyboard. It det...

28. [Manuscript Production](https://bop.unibe.ch/JEMR/article/download/2275/3471/8499)

29. [Influences of dwell time and cursor control on the performance in gaze driven typing](https://bop.unibe.ch/JEMR/article/view/2275) - In gaze controlled computer interfaces the dwell time is often used as selection criterion. But this...

30. [Eye-gaze and dwell - Mixed Reality | Microsoft Learn](https://learn.microsoft.com/en-us/windows/mixed-reality/design/gaze-and-dwell-eyes) - Get started with an overview of the eye-gaze and dwell input model, including interaction models, de...

31. [[PDF] Comparing Dwell-time Feedback and Methods for Gaze Input](https://mkhamis.com/data/papers/fernandez2020nordichi.pdf)

32. [Effects of feedback and dwell time on eye typing speed and accuracy](https://www.yorku.ca/mack/uais2006.html) - This paper reports experiments studying the impact of auditory and visual feedback on user performan...

33. [Microsoft Word - ETRA04-cameraready.doc](https://citeseerx.ist.psu.edu/document?doi=c72a50ea192c041a095d2ac0a3e1a12bc84a3705&repid=rep1&type=pdf)

34. [Using large language models to accelerate communication for eye ...](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652/) - This paper presents a large language model-based user interface that enables gaze typing in highly a...

35. [Adjusting eye aspect ratio for strong eye blink detection based on ...](https://pmc.ncbi.nlm.nih.gov/articles/PMC9044337/) - The proposed algorithm estimates the facial landmark positions, extracts a single scalar quantity by...

