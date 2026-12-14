import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SoloPocketGame } from '../components/SoloPocketGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="solo-pocket"
        bestScoreKey="gamepad_solo_pocket_best"
        mode="arcade"
      >
        {({ onBackToHub }) => <SoloPocketGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
