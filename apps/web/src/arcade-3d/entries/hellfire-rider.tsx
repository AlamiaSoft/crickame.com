import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HellfireRiderGame } from '../components/HellfireRiderGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const params = new URLSearchParams(window.location.search);
const modeParam = params.get('mode');
const initialMode =
  modeParam === 'daily' || modeParam === 'endless' || modeParam === 'campaign'
    ? modeParam
    : undefined;
const challengeNum = Number(params.get('challenge') || '');
const initialChallengeTarget =
  Number.isFinite(challengeNum) && challengeNum > 0 ? Math.floor(challengeNum) : undefined;

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="hellfire-rider"
        bestScoreKey="gamepad_hellfire_best"
        mode={initialMode === 'daily' ? 'daily' : 'arcade'}
      >
        {({ onBackToHub }) => (
          <HellfireRiderGame
            onBackToHub={onBackToHub}
            initialMode={initialMode}
            initialChallengeTarget={initialChallengeTarget}
          />
        )}
      </Platform3DWrapper>
    </StrictMode>
  );
}
