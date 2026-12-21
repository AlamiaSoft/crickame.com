import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TurretGameApp } from './turret-core/TurretGameApp';
import { ORBITAL_WORLD } from './orbital-defense/orbitalWorld';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <TurretGameApp gameId="orbital-defense" world={ORBITAL_WORLD} />
    </StrictMode>
  );
}
