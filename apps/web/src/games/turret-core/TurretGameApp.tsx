import '../arcade-pack/arcade-pack.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveSmartBackHref } from '../../services/fullscreen';
import {
  maybeShowBetweenRunInterstitial,
  requestRewardedAd,
} from '../../services/ad-network';
import { reportGameScore, startTrackedGameRun } from '../../services/score-reporter';
import { AudioPanel } from '../arcade-pack/AudioPanel';
import { createInactiveBonusSnapshot } from '../arcade-pack/bonusMode';
import { soundEngine, type AudioSettings } from '../arcade-pack/soundEngine';
import {
  addBonusCoins,
  loadPlayerProfile,
  purchaseWorkshopUpgrade,
  recordStageCompletion,
} from './profileStore';
import { ModularTurretEngine, type StageCompletionPayload } from './turretEngine';
import { TurretHud } from './TurretHud';
import type { PlayerProfile, TurretHudSnapshot, WorldPack, WorkshopLevels } from './types';
import { WorkshopModal } from './WorkshopModal';

export interface TurretGameAppProps {
  gameId: string;
  world: WorldPack;
}

function makeInitialHud(world: WorldPack): TurretHudSnapshot {
  const first = world.stages[0];
  return {
    worldId: world.id,
    worldTitle: world.title,
    phase: 'CAMPAIGN_HUB',
    stageId: first?.id ?? 1,
    stageName: first?.name ?? world.title,
    stageSubtitle: first?.subtitle ?? world.tagline,
    stageProgress: 0,
    quotaTargets: first?.quotaTargets ?? 14,
    isBossStage: Boolean(first?.isBossStage),
    bossName: null,
    bossHpRatio: 0,
    bossEnraged: false,
    score: 0,
    hp: world.rules.defaultMaxHp ?? 5,
    maxHp: world.rules.defaultMaxHp ?? 5,
    ammo: world.rules.defaultMaxAmmo ?? 6,
    maxAmmo: world.rules.defaultMaxAmmo ?? 6,
    ammoReloadProgress: 0,
    streak: 0,
    maxStreak: 0,
    fever: 0,
    feverActive: false,
    activeWeapon: 'standard',
    weaponRemaining: 0,
    shotsFired: 0,
    shotsHit: 0,
    chainBlasts: 0,
    targetsDown: 0,
    bonusMode: createInactiveBonusSnapshot(),
    reviveAvailable: true,
    failReason: null,
    stageBanner: null,
    stageBannerSub: null,
    earnedStars: 0,
    earnedRank: 'B',
    earnedCoins: 0,
    doubleCoinsClaimed: false,
    hasNextStage: world.stages.length > 1,
  };
}

export function TurretGameApp({ gameId, world }: TurretGameAppProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ModularTurretEngine | null>(null);
  const runStartRef = useRef<number>(Date.now());
  const lastEarnedCoinsRef = useRef<number>(0);

  const [hud, setHud] = useState<TurretHudSnapshot>(() => makeInitialHud(world));
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile(world.id));
  const [audio, setAudio] = useState<AudioSettings>(() => ({ ...soundEngine.settings }));
  const [audioOpen, setAudioOpen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);

  const handleStageComplete = useCallback(
    (payload: StageCompletionPayload) => {
      lastEarnedCoinsRef.current = payload.coins;
      setProfile((prev) =>
        recordStageCompletion(
          world.id,
          prev,
          payload.stageId,
          payload.stars,
          payload.score,
          payload.rank,
          payload.coins,
          world.stages.length
        )
      );
      const dur = Math.max(1, Math.round((Date.now() - runStartRef.current) / 1000));
      void reportGameScore({
        gameId,
        rawScore: payload.score,
        won: true,
        mode: 'arcade',
        durationSeconds: dur,
        showToastFallback: true,
      });
    },
    [gameId, world.id, world.stages.length]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const initialProfile = loadPlayerProfile(world.id);
    setProfile(initialProfile);

    const engine = new ModularTurretEngine(
      canvas,
      world,
      initialProfile.workshop,
      (snap) => setHud(snap),
      handleStageComplete
    );
    engineRef.current = engine;

    const unbindLife = soundEngine.bindLifecyclePause();
    return () => {
      unbindLife();
      engine.destroy();
      engineRef.current = null;
    };
  }, [world, handleStageComplete]);

  const handleStartStage = useCallback(
    (stageId: number) => {
      soundEngine.unlock();
      runStartRef.current = Date.now();
      void startTrackedGameRun(gameId, 'arcade');
      engineRef.current?.startStage(stageId);
    },
    [gameId]
  );

  const handleNextStage = useCallback(async () => {
    await maybeShowBetweenRunInterstitial(gameId, hud.stageId);
    handleStartStage(Math.min(world.stages.length, hud.stageId + 1));
  }, [gameId, handleStartStage, hud.stageId, world.stages.length]);

  const handleBuyUpgrade = useCallback(
    (key: keyof WorkshopLevels) => {
      setProfile((prev) => {
        const next = purchaseWorkshopUpgrade(world.id, prev, key, world.rules.workshopUpgrades);
        if (next) {
          engineRef.current?.applyWorkshopStats(next.workshop);
          return next;
        }
        return prev;
      });
    },
    [world.id, world.rules.workshopUpgrades]
  );

  const handleBackToHub = useCallback(() => {
    window.location.href = resolveSmartBackHref('/arcade');
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0b1120]">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />

      <TurretHud
        world={world}
        hud={hud}
        profile={profile}
        audio={audio}
        onStartStage={handleStartStage}
        onNextStage={handleNextStage}
        onPauseToggle={() => engineRef.current?.togglePause()}
        onReturnHub={() => engineRef.current?.returnToHub()}
        onOpenWorkshop={() => setWorkshopOpen(true)}
        onOpenAudio={() => setAudioOpen(true)}
        onToggleMute={() => {
          soundEngine.unlock();
          soundEngine.toggleMute();
          setAudio({ ...soundEngine.settings });
        }}
        onWatchRevive={() => {
          void requestRewardedAd('rewarded_revive', `${world.title} Second Wind`, '+3 Shields / Overtime', 3).then((res) => {
            if (res.completed) engineRef.current?.completeRevive();
            else engineRef.current?.declineRevive();
          });
        }}
        onDeclineRevive={() => engineRef.current?.declineRevive()}
        onWatchDoubleCoins={() => {
          if (lastEarnedCoinsRef.current <= 0 || hud.doubleCoinsClaimed) return;
          const bonus = lastEarnedCoinsRef.current;
          void requestRewardedAd('rewarded_boost', `${world.title} 2x Coins`, `+${bonus} Bonus Coins`, 3).then((res) => {
            if (!res.completed) return;
            engineRef.current?.markDoubleCoinsClaimed();
            setProfile((prev) => addBonusCoins(world.id, prev, bonus));
          });
        }}
        onBackToHub={handleBackToHub}
      />

      {workshopOpen && (
        <WorkshopModal
          profile={profile}
          worldTitle={world.title}
          upgrades={world.rules.workshopUpgrades}
          onBuyUpgrade={handleBuyUpgrade}
          onClose={() => setWorkshopOpen(false)}
        />
      )}

      {audioOpen && (
        <AudioPanel
          onClose={() => setAudioOpen(false)}
          onSettingsChange={(next) => setAudio(next)}
        />
      )}
    </div>
  );
}
