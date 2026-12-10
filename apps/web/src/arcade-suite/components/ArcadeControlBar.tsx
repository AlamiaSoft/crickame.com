import {
  ArrowDown,
  ArrowUpDown,
  Coins,
  Crosshair,
  Dices,
  Hand,
  Move,
  Play,
  Scissors,
  Sparkles,
  Target,
} from 'lucide-react';
import { ENDLESS_BOOST_COIN_COST } from '../game/cosmetics';
import { BLADE_OPTIONS, BOOST_LABELS } from '../game/hudDefaults';
import type { SliceHudSnapshot } from '../game/sliceEngine';
import type { BladeSkin, GameId } from '../game/types';

type GestureGlyph =
  | 'tap'
  | 'drag'
  | 'aim'
  | 'drop'
  | 'slice'
  | 'flip'
  | 'pull'
  | 'flick'
  | 'dice';

interface GestureCueSpec {
  glyph: GestureGlyph;
  label: string;
}

const GESTURE_CUES: Record<GameId, GestureCueSpec> = {
  orbit: { glyph: 'tap', label: 'Tap to Launch' },
  horde: { glyph: 'drag', label: 'Drag to Steer' },
  ricochet: { glyph: 'aim', label: 'Drag & Release' },
  stack: { glyph: 'drop', label: 'Tap to Drop' },
  merge: { glyph: 'drop', label: 'Drag & Drop' },
  slice: { glyph: 'slice', label: 'Swipe to Cut' },
  flip: { glyph: 'flip', label: 'Tap to Flip' },
  golf: { glyph: 'pull', label: 'Pull to Putt' },
  carrom: { glyph: 'flick', label: 'Slide & Flick' },
  classic_ludo: { glyph: 'dice', label: 'Tap Die' },
  ludo: { glyph: 'dice', label: 'Tap Die' },
};

function GestureIcon({ glyph }: { glyph: GestureGlyph }) {
  const cls = 'w-4 h-4 text-cyan-300 shrink-0';
  switch (glyph) {
    case 'tap':
      return <Hand className={`${cls} animate-bounce`} />;
    case 'drag':
      return <Move className={cls} />;
    case 'aim':
    case 'pull':
    case 'flick':
      return <Target className={cls} />;
    case 'drop':
      return <ArrowDown className={`${cls} animate-bounce`} />;
    case 'slice':
      return <Scissors className={cls} />;
    case 'flip':
      return <ArrowUpDown className={cls} />;
    case 'dice':
      return <Dices className={cls} />;
  }
}

export function ArcadeGestureCue({
  activeGame,
  show,
}: {
  activeGame: GameId;
  show: boolean;
}) {
  if (!show) return null;
  const cue = GESTURE_CUES[activeGame];

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center px-4"
      aria-live="polite"
    >
      <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-sm px-3.5 py-2 shadow-lg">
        <GestureIcon glyph={cue.glyph} />
        <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-slate-100 whitespace-nowrap">
          {cue.label}
        </span>
      </div>
    </div>
  );
}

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
      {showHint && !showToolbar && (
        <ArcadeGestureCue activeGame={activeGame} show={showHint} />
      )}

      {showToolbar && (
        <div
          className="relative shrink-0 z-20 w-full bg-[#080D1C]/95 border-t border-white/[0.08] px-3 sm:px-4 pt-2"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
            {activeGame === 'slice' ? (
              <>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleLaserGuide}
                    disabled={!sliceHud.laserActive && sliceHud.laserGuides <= 0}
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                      sliceHud.laserActive
                        ? 'bg-rose-500 text-white border-rose-400 cursor-pointer'
                        : sliceHud.laserGuides > 0
                        ? 'bg-[#0D1426] text-slate-200 border-white/15 hover:bg-slate-800 cursor-pointer'
                        : 'bg-[#0D1426]/60 text-slate-500 border-white/5 cursor-not-allowed'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-tabular">
                      {sliceHud.laserActive
                        ? 'ON'
                        : `${sliceHud.laserGuides}`}
                    </span>
                  </button>

                  {showEndlessBoostBar && (
                    <button
                      type="button"
                      disabled={adActionBusy}
                      onClick={onBoostWithAd}
                      className="min-h-[44px] px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>+2</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D1426] border border-white/10 overflow-x-auto">
                  {BLADE_OPTIONS.map((b) => {
                    const unlocked = sliceUnlockedBlades.includes(b.id);
                    const selected = sliceBladeSkin === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectBladeSkin(b.id)}
                        title={unlocked ? b.label : 'Unlock in Shop'}
                        className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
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
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-cyan-300 inline-flex items-center gap-1.5 truncate">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{BOOST_LABELS[activeGame]}</span>
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={adActionBusy}
                    onClick={onBoostWithAd}
                    className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Clip</span>
                  </button>

                  <button
                    type="button"
                    disabled={adActionBusy || arcadeCoins < ENDLESS_BOOST_COIN_COST}
                    onClick={onBoostWithCoins}
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap font-mono-tabular ${
                      arcadeCoins >= ENDLESS_BOOST_COIN_COST && !adActionBusy
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>{ENDLESS_BOOST_COIN_COST}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
