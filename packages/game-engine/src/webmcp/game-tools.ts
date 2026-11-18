import { WebMcpRegistry } from './registry';
import type { IGameReducer, CommandEnvelope } from '@crickiq/shared';

export interface ActiveGameSession<TState, TAction, TEvent = unknown, TPublicState = TState> {
  gameSlug: string;
  category: 'card' | 'puzzle' | 'kids';
  reducer: IGameReducer<TState, TAction, TEvent>;
  getState: () => TState;
  toPublicState?: (state: TState) => TPublicState;
  dispatch: (command: CommandEnvelope<TAction>) => { success: boolean; error?: string };
  restart?: () => void;
  getValidActions?: () => string[];
}

/**
 * Register game-specific MCP tools dynamically when a game is loaded into the Game Arena
 */
export function registerActiveGameMcpTools<TState, TAction, TEvent = unknown, TPublicState = TState>(
  session: ActiveGameSession<TState, TAction, TEvent, TPublicState>,
  registry: WebMcpRegistry = WebMcpRegistry.getInstance()
): void {
  const { gameSlug, category, getState, toPublicState, dispatch, restart, getValidActions } = session;

  // 1. Get current public state
  registry.registerTool(
    {
      name: `${gameSlug}_get_state`,
      description: `Get the current board state, score, and progress for ${gameSlug}. Hidden server data is stripped.`,
      tier: 'game',
      category,
      gameSlug,
      inputSchema: {
        type: 'object',
        properties: {}
      }
    },
    async () => {
      const state = getState();
      return toPublicState ? toPublicState(state) : state;
    }
  );

  // 2. Dispatch game action
  registry.registerTool(
    {
      name: `${gameSlug}_dispatch_action`,
      description: `Dispatch a gameplay action (e.g. slide tile, play card, submit answer) to ${gameSlug}.`,
      tier: 'game',
      category,
      gameSlug,
      inputSchema: {
        type: 'object',
        properties: {
          actionType: {
            type: 'string',
            description: 'The action type identifier'
          },
          payload: {
            type: 'object',
            description: 'Action parameters'
          }
        },
        required: ['actionType']
      }
    },
    async (args, context) => {
      const command: CommandEnvelope<TAction> = {
        id: `cmd_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        correlationId: `corr_${Date.now()}`,
        roomId: `local_room_${gameSlug}`,
        matchId: `match_${Date.now()}`,
        actorSeatIndex: context?.seatId ? parseInt(context.seatId, 10) : 0,
        type: args.actionType as string,
        payload: (args.payload || {}) as TAction,
        clientTimestamp: Date.now()
      };

      const result = dispatch(command);
      if (!result.success) {
        throw new Error(result.error || `Action "${args.actionType}" was rejected by ${gameSlug} engine.`);
      }
      const updatedState = getState();
      return {
        success: true,
        state: toPublicState ? toPublicState(updatedState) : updatedState
      };
    }
  );

  // 3. Get legal moves (if supported)
  if (getValidActions) {
    registry.registerTool(
      {
        name: `${gameSlug}_get_legal_actions`,
        description: `Get a list of all currently legal moves for ${gameSlug}.`,
        tier: 'game',
        category,
        gameSlug,
        inputSchema: {
          type: 'object',
          properties: {}
        }
      },
      async () => {
        return {
          legalActions: getValidActions()
        };
      }
    );
  }

  // 4. Restart game
  if (restart) {
    registry.registerTool(
      {
        name: `${gameSlug}_restart`,
        description: `Restart the current ${gameSlug} game session.`,
        tier: 'game',
        category,
        gameSlug,
        inputSchema: {
          type: 'object',
          properties: {}
        }
      },
      async () => {
        restart();
        const freshState = getState();
        return {
          restarted: true,
          state: toPublicState ? toPublicState(freshState) : freshState
        };
      }
    );
  }
}
