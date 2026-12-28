import { Suspense, lazy } from 'react';
import type { CommunityUgcLevelDTO } from '../../services/ugc-cloud';
import type { UgcGameId } from '../game/arcadeUgc';
import type { GameSpecV1 } from '../game/gameSpec';

const StudioWorkspaceShell = lazy(() =>
  import('./StudioWorkspaceShell').then((m) => ({ default: m.StudioWorkspaceShell }))
);

export interface StudioPickerModalProps {
  onClose: () => void;
  onSelectGolfMaker: () => void;
  onSelectArcadeStudio: (game: UgcGameId) => void;
  onPlayCommunityLevel?: (level: CommunityUgcLevelDTO) => void;
  onOpenAiBuilder?: () => void;
  onRemixGameSpec?: (spec: GameSpecV1) => void;
  myAiGamesCount?: number;
}

export function StudioPickerModal(props: StudioPickerModalProps) {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-50 bg-[#070B16] text-cyan-300 flex items-center justify-center text-sm font-bold">
          Loading GAMEPAD Creator Studio...
        </div>
      }
    >
      <StudioWorkspaceShell {...props} />
    </Suspense>
  );
}
