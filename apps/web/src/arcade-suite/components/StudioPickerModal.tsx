import type { UgcGameId } from '../game/arcadeUgc';
import { getGameLabel } from '../game/duel';

const STUDIO_GAMES: Array<{ id: UgcGameId; subtitle: string }> = [
  { id: 'ricochet', subtitle: 'Puzzle Maker' },
  { id: 'horde', subtitle: 'Sector Architect' },
  { id: 'carrom', subtitle: 'Trickshot Maker' },
  { id: 'orbit', subtitle: 'Constellation Editor' },
  { id: 'slice', subtitle: 'Shape Studio' },
  { id: 'classic_ludo', subtitle: 'House Rules Lab' },
  { id: 'ludo', subtitle: 'House Rules Lab' },
  { id: 'merge', subtitle: 'Challenge Designer' },
  { id: 'stack', subtitle: 'Challenge Designer' },
];

export interface StudioPickerModalProps {
  onClose: () => void;
  onSelectGolfMaker: () => void;
  onSelectArcadeStudio: (game: UgcGameId) => void;
}

export function StudioPickerModal({
  onClose,
  onSelectGolfMaker,
  onSelectArcadeStudio,
}: StudioPickerModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#0D1426] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">Creator Studio</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Design, test, and share custom levels or house rules across 10 games.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
          >
            Close
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectGolfMaker();
            }}
            className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/30 text-left cursor-pointer transition-colors"
          >
            <div className="text-sm font-bold text-white">Pocket Golf — Course Maker</div>
            <div className="text-xs text-slate-400 mt-0.5">Rails, bumpers, portals &amp; par targets</div>
          </button>
          {STUDIO_GAMES.map(({ id, subtitle }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onClose();
                onSelectArcadeStudio(id);
              }}
              className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer transition-colors"
            >
              <div className="text-sm font-bold text-white">{getGameLabel(id)}</div>
              <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
