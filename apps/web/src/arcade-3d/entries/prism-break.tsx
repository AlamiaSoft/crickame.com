import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PrismBreakGame } from '../components/PrismBreakGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper gameId="prism-break" bestScoreKey="gamepad_prism_best" mode="arcade">
        {({ onBackToHub }) => <PrismBreakGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
