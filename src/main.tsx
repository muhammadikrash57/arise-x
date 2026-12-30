import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { wireServiceWorkerUpdates } from './utils/swUpdate';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/pages.css';
import './styles/animations.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support (PWA). Registered only in production builds — in dev the
// Vite server and hot reload handle everything and a stale worker would only
// get in the way.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => wireServiceWorkerUpdates(reg))
      .catch(() => {
        /* Service workers are optional — the app works fully without them. */
      });
    // When the new worker takes over, reload to run the fresh code.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    });
  });
}
