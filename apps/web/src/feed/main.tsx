import './feed.css';
import '../services/session-store';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { isNativeCapacitor } from '../services/native-routes';
import { FeedApp } from './FeedApp';

if (isNativeCapacitor() && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      for (const reg of regs) {
        void reg.unregister();
      }
    })
    .catch(() => {});
}

const isSelfEmbedded =
  typeof window !== 'undefined' &&
  window.self !== window.top &&
  new URLSearchParams(window.location.search).get('embed') === '1';

const rootEl = document.getElementById('feed-root');
if (rootEl) {
  if (isSelfEmbedded) {
    console.warn('[GAMEPAD] Blocked recursive Feed self-embed inside iframe.');
    createRoot(rootEl).render(
      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-[#070B1E] text-[#F8FAFF]">
        <p className="text-sm font-bold mb-1">Game route could not be opened inline.</p>
        <p className="text-xs text-[#9FB0D9]">
          This route tried to load the Feed shell recursively inside a game frame.
        </p>
      </div>
    );
  } else {
    createRoot(rootEl).render(
      <StrictMode>
        <FeedApp />
      </StrictMode>
    );
  }
}
