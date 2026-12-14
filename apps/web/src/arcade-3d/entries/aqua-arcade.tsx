import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AquaArcadeGame } from '../components/AquaArcadeGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';
import type { WaterCartridge } from '../game/waterTypes';

const VALID_CARTRIDGES = new Set<WaterCartridge>([
  'REMIX',
  'PINBALL',
  'RINGS',
  'HOOPS',
  'CLIMB',
  'REEF_RUN',
  'DAILY',
]);

const params = new URLSearchParams(window.location.search);
const cartParam = params.get('cartridge')?.toUpperCase() as WaterCartridge | undefined;
const initialCartridge = cartParam && VALID_CARTRIDGES.has(cartParam) ? cartParam : undefined;

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="aqua-arcade"
        bestScoreKey="gp_aqua_arcade_best_score_v1"
        mode={initialCartridge === 'DAILY' ? 'daily' : 'arcade'}
      >
        {({ onBackToHub }) => (
          <AquaArcadeGame onBackToHub={onBackToHub} initialCartridge={initialCartridge} />
        )}
      </Platform3DWrapper>
    </StrictMode>
  );
}
