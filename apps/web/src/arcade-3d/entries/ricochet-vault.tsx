import '../arcade-3d.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Platform3DWrapper } from '../components/Platform3DWrapper';
import { RicochetVaultGame } from '../components/RicochetVaultGame';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Platform3DWrapper
        gameId="ricochet-vault"
        bestScoreKey="gamepad_ricochet_vault_best"
        mode="arcade"
      >
        {({ onBackToHub }) => <RicochetVaultGame onBackToHub={onBackToHub} />}
      </Platform3DWrapper>
    </StrictMode>
  );
}
