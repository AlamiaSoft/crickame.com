import './arcade-pack/arcade-pack.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TrickshotGameApp } from './trickshot-core/TrickshotGameApp';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <TrickshotGameApp
        gameId="prism"
        catalogId="prism-splitter"
        ariaLabel="Prism Splitter laser diffraction trick-shot arena"
      />
    </StrictMode>
  );
}
