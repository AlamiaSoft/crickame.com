import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DominoSparkGame } from '../components/DominoSparkGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="domino-spark"
        bestScoreKey="gamepad_domino_spark_best"
        mode="daily"
      >
        {({ onBackToHub }) => <DominoSparkGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
