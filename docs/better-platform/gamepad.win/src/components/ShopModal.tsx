import { Check, Coins, Play, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import {
  AD_FREE_PASS_PRICE,
  COSMETIC_CATALOG,
  CosmeticItem,
  REWARDED_SHOP_COINS,
} from '../game/cosmetics';
import { getGameLabel } from '../game/duel';
import { GameId, SavedProgress } from '../game/types';

interface ShopModalProps {
  progress: SavedProgress;
  onClose: () => void;
  onWatchRewardCoins: () => Promise<void>;
  onBuyOrEquipCosmetic: (item: CosmeticItem) => void;
  onUnlockAdFreePass: () => void;
}

const GAME_TABS: Array<{ id: 'all' | GameId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'slice', label: 'Slice' },
  { id: 'merge', label: 'Drop' },
  { id: 'flip', label: 'Flip' },
  { id: 'golf', label: 'Golf' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'horde', label: 'Horde' },
  { id: 'signal', label: 'Signal' },
  { id: 'stack', label: 'Stack' },
];

export function ShopModal({
  progress,
  onClose,
  onWatchRewardCoins,
  onBuyOrEquipCosmetic,
  onUnlockAdFreePass,
}: ShopModalProps) {
  const [tab, setTab] = useState<'all' | GameId>('all');
  const [adBusy, setAdBusy] = useState(false);

  const visibleItems =
    tab === 'all'
      ? COSMETIC_CATALOG
      : COSMETIC_CATALOG.filter((item) => item.game === tab);

  const handleWatchClip = async () => {
    if (adBusy) return;
    setAdBusy(true);
    try {
      await onWatchRewardCoins();
    } finally {
      setAdBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Arcade Cosmetic Shop"
    >
      <div
        className="w-full max-w-2xl bg-[#0D1426] border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90dvh]"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        {/* Header */}
        <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white">Arcade Shop</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Cosmetics work across Daily, Endless, and 1v1 Duels
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-amber-300 font-mono-tabular text-sm font-bold">
              <Coins className="w-4 h-4" />
              <span>{progress.arcadeCoins.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close shop"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="px-5 sm:px-7 py-5 overflow-y-auto space-y-5">
          {/* Earn Coins & Ad-Free Pass Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#080E1E] border border-white/10 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">Free Coin Drop</div>
                <div className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
                  Watch 5s clip · +{REWARDED_SHOP_COINS} Coins
                </div>
              </div>
              <button
                type="button"
                disabled={adBusy}
                onClick={handleWatchClip}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>+{REWARDED_SHOP_COINS}</span>
              </button>
            </div>

            <div className="rounded-2xl bg-[#080E1E] border border-white/10 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Ad-Free Pass</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {progress.adFreePass
                    ? 'Active · Interstitial breaks disabled'
                    : 'Removes between-run ad breaks'}
                </div>
              </div>

              {progress.adFreePass ? (
                <span className="text-xs font-bold text-emerald-400 inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                  <Check className="w-4 h-4" />
                  <span>Active</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={progress.arcadeCoins < AD_FREE_PASS_PRICE}
                  onClick={onUnlockAdFreePass}
                  className={`min-h-[44px] px-4 py-2 rounded-xl font-display font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors whitespace-nowrap ${
                    progress.arcadeCoins >= AD_FREE_PASS_PRICE
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>{AD_FREE_PASS_PRICE}</span>
                </button>
              )}
            </div>
          </div>

          {/* Game Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {GAME_TABS.map((g) => {
              const active = tab === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setTab(g.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-white/5'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>

          {/* Cosmetics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleItems.map((item) => {
              const unlocked = (progress.unlockedCosmetics[item.game] ?? []).includes(item.id);
              const equipped = progress.equippedCosmetics[item.game] === item.id;
              const canAfford = progress.arcadeCoins >= item.price;

              return (
                <div
                  key={`${item.game}-${item.id}`}
                  className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
                    equipped
                      ? 'bg-[#101C36] border-cyan-400/50'
                      : 'bg-[#080E1E] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl shrink-0 border border-white/20"
                      style={{ backgroundColor: item.swatch }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-400">
                        {getGameLabel(item.game)}
                      </div>
                      <div className="text-sm font-bold text-white truncate">{item.name}</div>
                      <div className="text-xs text-slate-400 truncate">{item.description}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={equipped || (!unlocked && !canAfford)}
                    onClick={() => onBuyOrEquipCosmetic(item)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                      equipped
                        ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/40 cursor-default'
                        : unlocked
                        ? 'bg-slate-800 hover:bg-slate-700 text-white cursor-pointer'
                        : canAfford
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : 'bg-slate-900 text-slate-500 border border-white/5 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Equipped</span>
                      </>
                    ) : unlocked ? (
                      <span>Equip</span>
                    ) : (
                      <>
                        <Coins className="w-3.5 h-3.5" />
                        <span>{item.price}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
