import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TurretGameApp } from './turret-core/TurretGameApp';
import { SKYBURST_WORLD } from './skyburst/skyburstWorld';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <TurretGameApp gameId="skyburst" world={SKYBURST_WORLD} />
    </StrictMode>
  );
}
