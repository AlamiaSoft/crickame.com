import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { StackSnapGame } from '../components/StackSnapGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper gameId="stack-snap" bestScoreKey="gamepad_stack_snap_best" mode="arcade">
        {({ onBackToHub }) => <StackSnapGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
