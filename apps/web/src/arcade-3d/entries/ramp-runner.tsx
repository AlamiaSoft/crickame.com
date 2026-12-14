import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RampRunnerGame } from '../components/RampRunnerGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper gameId="ramp-runner" bestScoreKey="gamepad_ramp_best" mode="arcade">
        {({ onBackToHub }) => <RampRunnerGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
