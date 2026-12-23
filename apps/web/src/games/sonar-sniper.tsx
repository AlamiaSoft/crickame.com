import './arcade-pack/arcade-pack.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TrickshotGameApp } from './trickshot-core/TrickshotGameApp';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <TrickshotGameApp
        gameId="sonar"
        catalogId="sonar-sniper"
        ariaLabel="Sonar Sniper stealth ping trick-shot arena"
      />
    </StrictMode>
  );
}
