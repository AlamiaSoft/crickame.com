import { HordeUpgradeOption } from '../game/types';

interface HordeUpgradeModalProps {
  level: number;
  options: HordeUpgradeOption[];
  onPick: (upgradeId: string) => void;
}

export function HordeUpgradeModal({ level, options, onPick }: HordeUpgradeModalProps) {
  return (
    <div
      data-horde-upgrade-modal="true"
      className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-md bg-[#0D1426] border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-baseline justify-between mb-4">
          <div>
            <p className="text-xs font-medium text-sky-400">Level {level} reached</p>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">Choose an Upgrade</h2>
          </div>
          <span className="hidden sm:inline text-xs text-slate-500 font-mono-tabular">Keys 1–3</span>
        </div>

        <div className="flex flex-col gap-2.5">
          {options.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              data-horde-upgrade-option={opt.id}
              data-horde-upgrade-index={idx}
              onClick={() => onPick(opt.id)}
              className="w-full min-h-[64px] p-4 rounded-2xl bg-slate-900/90 hover:bg-slate-800/90 border border-white/10 hover:border-white/20 active:scale-[0.99] text-left flex items-center justify-between gap-4 transition-all cursor-pointer"
            >
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-base font-bold text-white">{opt.title}</span>
                  <span className="text-xs font-mono-tabular text-slate-400">Lv.{opt.level}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">{opt.description}</p>
              </div>

              <span
                className="font-mono-tabular text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-950/70 shrink-0"
                style={{ color: opt.accent }}
              >
                {idx + 1}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
