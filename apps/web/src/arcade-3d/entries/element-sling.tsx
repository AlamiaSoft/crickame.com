import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ElementSlingGame } from '../components/ElementSlingGame';
import { Platform3DWrapper } from '../components/Platform3DWrapper';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="element-sling"
        bestScoreKey="gamepad_element_sling_best"
        mode="arcade"
      >
        {({ onBackToHub }) => <ElementSlingGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
