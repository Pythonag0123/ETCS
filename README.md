# ETCS (Eye Tracker Communication System)

Imagine someone with ALS — they can't move their hands, but their eyes work perfectly. ETCS lets them type and speak using only their eyes.

The system watches your eyes through a webcam, figures out where you're looking, and when you stare at a letter long enough — it types it. Then a robot voice reads it out loud!

## Project Structure
This repository contains a full-stack monorepo application:
- **`frontend/`**: The React (Vite) application utilizing Tailwind CSS, React Router, and Google's MediaPipe Face Mesh.
- **`backend/`**: The Node.js/Express REST API securely managing JWT authentication, and MongoDB persistence for calibration maps and user phrases.

## Core Features
1. **Real-time Gaze Tracking**: Uses `@mediapipe/face_mesh` and `@mediapipe/camera_utils` for highly accurate, continuously streaming 478-point facial landmarks right in the browser (no data leaves your machine).
2. **Dynamic Calibration**: A 5-point calibration suite dynamically maps your iris movements to scaled screen bounds.
3. **Virtual Dwell-Keyboard**: QWERTY keyboard with visually filling "dwell-time" keys for typing.
4. **Text-To-Speech (TTS)**: Built-in `window.speechSynthesis` speaks typed buffers using the "SPEAK" key. 
5. **Customizable Accessibility**: Configurable dwell-time thresholds (e.g., 600ms vs 1200ms) and High-Contrast Themes via a dedicated settings menu.
6. **Phrase Management**: Users can save and retrieve customized phrases for quick access.

## Prerequisites
- Node.js (v18+)
- MongoDB running locally on `mongodb://127.0.0.1:27017/etcs` (or adjust `.env` appropriately)
- A Webcam (mandatory for MediaPipe)

## 🚀 Quick Start

### 1. Setup Backend
```bash
cd backend
npm install
npm run dev
# Server will start on http://localhost:5000 (default)
```

### 2. Setup Frontend
```bash
cd frontend
npm install
npm run dev
# Vite will serve the React app on http://localhost:5173
```

## Data Flow & Architecture
1. **User Auth**: Users register/login via `/api/auth`. JWT is cached on the frontend and sent via `x-auth-token` header using Axios.
2. **Calibration Phase**: A matrix records real-world iris (X/Y) maximum bounds against screen space. Calculates an interpolation object -> POSTs to `/api/calibration`.
3. **Tracker Matrix**: The `requestAnimationFrame` polling checks bounding-box collisions against the keyboard flex divs.
4. **Persistent Sync**: Settings like high-contrast/dwell-time are cached instantly into `localStorage` while major profile properties and phrases sync to MongoDB via `/api/phrases`.