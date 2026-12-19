import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Platform3DWrapper } from '../components/Platform3DWrapper';
import { RhythmWreckingBallGame } from '../components/RhythmWreckingBallGame';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="rhythm-wrecking-ball"
        bestScoreKey="gamepad_rhythm_wrecking_ball_best"
        mode="arcade"
      >
        {({ onBackToHub }) => <RhythmWreckingBallGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
