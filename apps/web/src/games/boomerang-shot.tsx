import './arcade-pack/arcade-pack.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TrickshotGameApp } from './trickshot-core/TrickshotGameApp';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <TrickshotGameApp
        gameId="boomerang"
        catalogId="boomerang-shot"
        ariaLabel="Boomerang Shot curved trick-shot arena"
      />
    </StrictMode>
  );
}
