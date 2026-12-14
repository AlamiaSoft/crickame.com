import React from 'react';
import { createRoot } from 'react-dom/client';
import { HellfireRiderArena } from './hellfire/HellfireRiderArena';
import type { HellfireMode } from './hellfire/hellfireEngine';
import '../index.css';

function resolveInitialParams(): {
  mode: HellfireMode;
  challengeTarget: number | null;
} {
  const params = new URLSearchParams(window.location.search);
  const rawMode = params.get('mode');
  const mode: HellfireMode =
    rawMode === 'daily' || rawMode === 'campaign' || rawMode === 'endless' ? rawMode : 'daily';

  const rawChallenge = params.get('challenge');
  let challengeTarget: number | null = null;
  if (rawChallenge) {
    const parsed = Number.parseInt(rawChallenge, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      challengeTarget = parsed;
    }
  }
  return { mode, challengeTarget };
}

const { mode, challengeTarget } = resolveInitialParams();
const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <HellfireRiderArena
        initialMode={mode}
        initialChallengeTarget={challengeTarget}
        onBack={() => {
          window.location.href = '/arcade';
        }}
      />
    </React.StrictMode>,
  );
}
