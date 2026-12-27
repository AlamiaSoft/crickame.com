import './feed.css';
import '../services/session-store';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { FeedApp } from './FeedApp';

const rootEl = document.getElementById('feed-root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <FeedApp />
    </StrictMode>
  );
}
