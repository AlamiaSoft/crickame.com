import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RingOutGame } from '../components/RingOutGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper gameId="ring-out" bestScoreKey="gamepad_ring_out_best" mode="arcade">
        {({ onBackToHub }) => <RingOutGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
