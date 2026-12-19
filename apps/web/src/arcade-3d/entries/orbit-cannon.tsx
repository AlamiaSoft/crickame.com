import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OrbitCannonGame } from '../components/OrbitCannonGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="orbit-cannon"
        bestScoreKey="gamepad_orbit_cannon_best"
        mode="arcade"
      >
        {({ onBackToHub }) => <OrbitCannonGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
