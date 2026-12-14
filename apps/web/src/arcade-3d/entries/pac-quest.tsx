import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PacQuestGame } from '../components/PacQuestGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper gameId="pac-quest" bestScoreKey="gamepad_pac_quest_best" mode="arcade">
        {({ onBackToHub }) => <PacQuestGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
