import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EightBallLegendGame } from '../components/EightBallLegendGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';
import { decodeStageFromUrl } from '../game/pool/stages';
import type { StageDefinition } from '../game/pool/types';

const params = new URLSearchParams(window.location.search);
const stageParam = params.get('stage');
const initialSharedStage: StageDefinition | undefined = stageParam
  ? decodeStageFromUrl(stageParam) ?? undefined
  : undefined;

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="eight-ball-legend"
        bestScoreKey="gamepad_eight_ball_legend_best"
        mode="arcade"
      >
        {({ onBackToHub }) => (
          <EightBallLegendGame
            onBackToHub={onBackToHub}
            initialSharedStage={initialSharedStage}
          />
        )}
      </Platform3DWrapper>
    </StrictMode>
  );
}
