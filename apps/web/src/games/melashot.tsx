import './arcade-pack/arcade-pack.css';
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  maybeShowBetweenRunInterstitial,
  requestRewardedAd,
} from '../services/ad-network';
import { resolveSmartBackHref } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { AudioPanel } from './arcade-pack/AudioPanel';
import { soundEngine, type AudioSettings } from './arcade-pack/soundEngine';
import { MELA_BOARDS } from './melashot/boards';
import { MelaShotEngine, type MelaRoundCompletePayload } from './melashot/melaEngine';
import { MelaShotHud } from './melashot/MelaShotHud';
import {
  addTokens,
  deductBoardFee,
  loadMelaProfile,
  recordMelaRoundResult,
} from './melashot/melaStore';
import type { MelaHudSnapshot, MelaProfile } from './melashot/types';

const INITIAL_MELA_HUD: MelaHudSnapshot = {
  phase: 'STALL_MENU',
  boardId: MELA_BOARDS[0].id,
  boardName: MELA_BOARDS[0].name,
  feeTokens: MELA_BOARDS[0].feeTokens,
  clearTokens: MELA_BOARDS[0].clearTokens,
  pelletsLeft: MELA_BOARDS[0].pellets,
  pelletsMax: MELA_BOARDS[0].pellets,
  targetsRemaining: 9,
  targetsTotal: 9,
  score: 0,
  streak: 0,
  shotsFired: 0,
  shotsHit: 0,
  bonusTokensEarned: 0,
  steadyRatio: 0.65,
  reloading: false,
  extraPelletsUsed: false,
  fullClear: false,
  wonPrize: null,
  prizeWasNew: false,
  payoutTokens: 0,
  bannerText: null,
};

function MelaShotApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MelaShotEngine | null>(null);
  const runStartRef = useRef<number>(Date.now());

  const [hud, setHud] = useState<MelaHudSnapshot>(INITIAL_MELA_HUD);
  const [profile, setProfile] = useState<MelaProfile>(() => loadMelaProfile());
  const profileRef = useRef<MelaProfile>(profile);
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);

  const handleRoundComplete = useCallback((payload: MelaRoundCompletePayload) => {
    const result = recordMelaRoundResult(
      profileRef.current,
      payload.boardId,
      payload.fullClear,
      payload.targetsHit,
      payload.score,
      payload.payoutTokens,
      payload.prizeId
    );
    profileRef.current = result.profile;
    setProfile(result.profile);

    const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
    void reportGameScore({
      gameId: 'melashot',
      rawScore: payload.score,
      won: payload.fullClear,
      mode: 'arcade',
      durationSeconds: dur,
      showToastFallback: true,
    });
    return { prizeWasNew: result.prizeWasNew };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new MelaShotEngine(canvas, (snap) => setHud(snap), handleRoundComplete);
    engineRef.current = engine;
    const unbindLife = soundEngine.bindLifecyclePause();
    return () => {
      unbindLife();
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleRoundComplete]);

  const handlePayAndStartBoard = useCallback((boardId: number) => {
    soundEngine.unlock();
    engineRef.current?.finalizePartialIfPending();
    const board = MELA_BOARDS.find((b) => b.id === boardId) ?? MELA_BOARDS[0];
    const updated = deductBoardFee(profileRef.current, board.feeTokens);
    if (!updated) return;
    profileRef.current = updated;
    setProfile(updated);
    runStartRef.current = Date.now();
    void startTrackedGameRun('melashot', 'arcade');
    void maybeShowBetweenRunInterstitial('melashot', board.id).then(() => {
      engineRef.current?.startBoard(board.id);
    });
  }, []);

  const handleFreeRefill = useCallback(() => {
    const updated = addTokens(profileRef.current, 25);
    profileRef.current = updated;
    setProfile(updated);
  }, []);

  const handleBackToHub = useCallback(() => {
    window.location.href = resolveSmartBackHref('/arcade');
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1120]">
      <canvas
        ref={canvasRef}
        className={`block h-full w-full touch-none ${
          hud.phase === 'PLAYING' ? 'cursor-none' : 'cursor-crosshair'
        }`}
        aria-label="MelaShot carnival balloon and toy shooting gallery"
      />

      <MelaShotHud
        hud={hud}
        profile={profile}
        audio={audio}
        onSelectBoardPreview={(id) => engineRef.current?.previewBoard(id)}
        onPayAndStartBoard={handlePayAndStartBoard}
        onFreeRefill={handleFreeRefill}
        onWatchExtraPellets={() => {
          void requestRewardedAd('rewarded_boost', 'MelaShot Bonus Pellets', '+4 Extra Pellets', 3).then((res) => {
            if (res.completed) engineRef.current?.grantExtraPellets(4);
          });
        }}
        onPauseToggle={() => engineRef.current?.togglePause()}
        onReturnStall={() => engineRef.current?.returnToStall()}
        onOpenAudio={() => {
          soundEngine.unlock();
          setAudioOpen(true);
        }}
        onToggleMute={() => {
          soundEngine.unlock();
          soundEngine.toggleMute();
          setAudio({ ...soundEngine.settings });
        }}
        onBackToHub={handleBackToHub}
      />

      {audioOpen && (
        <AudioPanel
          onClose={() => setAudioOpen(false)}
          onSettingsChange={(next) => setAudio(next)}
        />
      )}
    </main>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <MelaShotApp />
    </StrictMode>
  );
}
