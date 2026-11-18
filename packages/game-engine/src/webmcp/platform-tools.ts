import { WebMcpRegistry } from './registry';
import { BaseEngineRegistry } from '../gdk-registry';
import type { GameManifest } from '@crickiq/shared';

const globalBaseEngineRegistry = new BaseEngineRegistry();

export function getBaseEngineRegistry(): BaseEngineRegistry {
  return globalBaseEngineRegistry;
}

export function registerPlatformMcpTools(
  mcpRegistry: WebMcpRegistry = WebMcpRegistry.getInstance(),
  engineRegistry: BaseEngineRegistry = globalBaseEngineRegistry
): void {
  // 1. Session inspection
  mcpRegistry.registerTool(
    {
      name: 'gamepad_platform_get_session',
      description: 'Get the current player profile, wallet balances, active streak counts, and today\'s completion status.',
      tier: 'platform',
      category: 'core',
      inputSchema: {
        type: 'object',
        properties: {
          includeWallet: {
            type: 'boolean',
            description: 'Whether to include balance breakdown for gems/coins/tickets'
          }
        }
      }
    },
    async (_args, context) => {
      return {
        playerId: context?.playerId || 'guest_local',
        authenticated: Boolean(context?.authToken),
        wallet: { coins: 150, gems: 10, tickets: 3 },
        streaks: { current: 5, longest: 14, lastActiveDate: new Date().toISOString().slice(0, 10) },
        todayGrandSlam: { solvedCount: 1, totalCount: 7 }
      };
    }
  );

  // 2. Discover games
  mcpRegistry.registerTool(
    {
      name: 'gamepad_platform_list_games',
      description: 'List all registered games in the GamePad catalogue with their categories, mode, and capabilities.',
      tier: 'platform',
      category: 'core',
      inputSchema: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'Optional filter by category',
            enum: ['all', 'cards', 'puzzles', 'kids']
          }
        }
      }
    },
    async (args) => {
      const all: GameManifest[] = engineRegistry.list();
      const targetCat = (args.category as string) || 'all';
      const filtered = targetCat === 'all'
        ? all
        : all.filter((g: GameManifest) => g.category === targetCat);
      return filtered.map((g: GameManifest) => ({
        id: g.id,
        name: g.name,
        category: g.category,
        version: g.version,
        capabilities: g.capabilities
      }));
    }
  );

  // 3. Inspect game manifest
  mcpRegistry.registerTool(
    {
      name: 'gamepad_platform_get_game_manifest',
      description: 'Get the full validated manifest, supported modes, min/max seats, and capabilities for a specific game.',
      tier: 'platform',
      category: 'core',
      inputSchema: {
        type: 'object',
        properties: {
          gameId: {
            type: 'string',
            description: 'The slug or ID of the game to inspect'
          }
        },
        required: ['gameId']
      }
    },
    async (args) => {
      const gameDef = engineRegistry.get(args.gameId as string);
      if (!gameDef) {
        throw new Error(`Game "${args.gameId}" is not registered in GamePad.`);
      }
      return gameDef.manifest;
    }
  );
}
