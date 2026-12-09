import { Coins, Crosshair, Play, Sparkles } from 'lucide-react';
import { ENDLESS_BOOST_COIN_COST } from '../game/cosmetics';
import { BLADE_OPTIONS, BOOST_LABELS } from '../game/hudDefaults';
import type { SliceHudSnapshot } from '../game/sliceEngine';
import type { BladeSkin, GameId } from '../game/types';

const CONTROL_HINTS: Record<GameId, string> = {
  orbit: 'Tap anywhere or press Space to launch toward Planet 1',
  horde: 'Drag anywhere on screen or use WASD to steer · Auto-fire active',
  ricochet: 'Drag on the arena to aim your laser bank shot · Release to fire',
  stack: 'Tap anywhere or press Space to drop slab · Align edges for Crush combos',
  merge: 'Drag or move to aim · Tap / Release or press Space to drop',
  slice: 'Swipe straight across the object to slice off the target weight',
  flip: 'Tap anywhere or press Space to flip gravity between floor & ceiling',
  golf: 'Drag back anywhere to aim & putt · Bank shots earn bonus points',
  carrom: 'Tap baseline or slide tray to place Striker · Pull back to flick',
  classic_ludo: 'Tap Roll Die deck (or Space) · Roll 6 to exit yard · ★ Stars block captures',
  ludo: 'Tap the Roll Die deck (or Space) · Capture rivals for bonus rolls',
};

export interface ArcadeControlBarProps {
  activeGame: GameId;
  showToolbar: boolean;
  showHint: boolean;
  showEndlessBoostBar: boolean;
  adActionBusy: boolean;
  arcadeCoins: number;
  sliceHud: SliceHudSnapshot;
  sliceUnlockedBlades: BladeSkin[];
  sliceBladeSkin: BladeSkin;
  onToggleLaserGuide: () => void;
  onSelectBladeSkin: (skin: BladeSkin) => void;
  onBoostWithAd: () => void;
  onBoostWithCoins: () => void;
}

export function ArcadeControlBar({
  activeGame,
  showToolbar,
  showHint,
  showEndlessBoostBar,
  adActionBusy,
  arcadeCoins,
  sliceHud,
  sliceUnlockedBlades,
  sliceBladeSkin,
  onToggleLaserGuide,
  onSelectBladeSkin,
  onBoostWithAd,
  onBoostWithCoins,
}: ArcadeControlBarProps) {
  return (
    <>
      {showToolbar && (
        <div
          className="fixed bottom-3 left-0 right-0 z-20 px-3 sm:px-4 pointer-events-none"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="max-w-lg mx-auto flex flex-wrap items-center justify-between gap-2">
            {activeGame === 'slice' ? (
              <>
                <div
                  className="flex items-center gap-1.5 pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={onToggleLaserGuide}
                    disabled={!sliceHud.laserActive && sliceHud.laserGuides <= 0}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                      sliceHud.laserActive
                        ? 'bg-rose-500 text-white border-rose-400 cursor-pointer'
                        : sliceHud.laserGuides > 0
                        ? 'bg-[#0D1426]/90 text-slate-200 border-white/15 hover:bg-slate-800 cursor-pointer'
                        : 'bg-[#0D1426]/60 text-slate-500 border-white/5 cursor-not-allowed'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>
                      {sliceHud.laserActive
                        ? 'Laser On'
                        : `Laser (${sliceHud.laserGuides})`}
                    </span>
                  </button>

                  {showEndlessBoostBar && (
                    <button
                      type="button"
                      disabled={adActionBusy}
                      onClick={onBoostWithAd}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>+2 Guides</span>
                    </button>
                  )}
                </div>

                <div
                  className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1426]/90 border border-white/10 pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {BLADE_OPTIONS.map((b) => {
                    const unlocked = sliceUnlockedBlades.includes(b.id);
                    const selected = sliceBladeSkin === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectBladeSkin(b.id)}
                        title={
                          unlocked
                            ? b.label
                            : 'Unlock in Shop or via Slice milestones'
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-cyan-400 text-slate-950 font-bold'
                            : unlocked
                            ? 'text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer'
                            : 'text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#0D1426]/92 border border-white/10 pointer-events-auto shadow-lg"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span className="text-xs font-semibold text-cyan-300 inline-flex items-center gap-1.5 truncate">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{BOOST_LABELS[activeGame]}</span>
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={adActionBusy}
                    onClick={onBoostWithAd}
                    className="min-h-[36px] px-3 py-1 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Clip</span>
                  </button>

                  <button
                    type="button"
                    disabled={adActionBusy || arcadeCoins < ENDLESS_BOOST_COIN_COST}
                    onClick={onBoostWithCoins}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                      arcadeCoins >= ENDLESS_BOOST_COIN_COST && !adActionBusy
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="w-3 h-3" />
                    <span>{ENDLESS_BOOST_COIN_COST}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showHint && (
        <div
          className={`fixed left-0 right-0 z-10 text-center pointer-events-none px-4 ${
            showToolbar ? 'bottom-16' : 'bottom-8'
          }`}
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <p className="text-xs sm:text-sm font-medium text-slate-300/80">
            {CONTROL_HINTS[activeGame]}
          </p>
        </div>
      )}
    </>
  );
}
