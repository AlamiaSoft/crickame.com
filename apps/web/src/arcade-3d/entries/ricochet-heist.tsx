import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RicochetHeistGame } from '../components/RicochetHeistGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="ricochet-heist"
        bestScoreKey="gamepad_ricochet_heist_best"
        mode="arcade"
      >
        {({ onBackToHub }) => <RicochetHeistGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
