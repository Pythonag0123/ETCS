import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// StrictMode is intentionally removed — it causes useEffect to run twice
// which double-initialises the camera stream and breaks MediaPipe's WASM state.
createRoot(document.getElementById('root')).render(<App />)
