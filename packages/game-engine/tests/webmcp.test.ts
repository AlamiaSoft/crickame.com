import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  WebMcpRegistry,
  registerPlatformMcpTools,
  registerActiveGameMcpTools
} from '../src/webmcp';
import { BaseEngineRegistry } from '../src/gdk-registry';
import { TOKEN_MATCH_MANIFEST, tokenMatchReducer } from '../src/reference-game';

describe('GamePad Agent-Native WebMCP Platform (P7/P8 Architecture)', () => {
  let mcpRegistry: WebMcpRegistry;
  let engineRegistry: BaseEngineRegistry;

  beforeEach(() => {
    mcpRegistry = new WebMcpRegistry();
    engineRegistry = new BaseEngineRegistry();
    engineRegistry.register({
      manifest: TOKEN_MATCH_MANIFEST,
      reducer: tokenMatchReducer
    });
    registerPlatformMcpTools(mcpRegistry, engineRegistry);
  });

  describe('Base Engine Platform Tools', () => {
    it('lists registered platform tools with JSON schemas', () => {
      const tools = mcpRegistry.listTools();
      const names = tools.map(t => t.name);
      expect(names).toContain('gamepad_platform_get_session');
      expect(names).toContain('gamepad_platform_list_games');
      expect(names).toContain('gamepad_platform_get_game_manifest');
    });

    it('executes gamepad_platform_get_session returning profile and streaks', async () => {
      const res = await mcpRegistry.callTool({
        name: 'gamepad_platform_get_session',
        arguments: {},
        context: { playerId: 'agent_player_01', authToken: 'bearer_token_xyz' }
      });

      expect(res.isError).toBe(false);
      const data = res.content[0].data as Record<string, any>;
      expect(data.playerId).toBe('agent_player_01');
      expect(data.authenticated).toBe(true);
      expect(data.streaks.current).toBe(5);
    });

    it('executes gamepad_platform_list_games with category filtering', async () => {
      const res = await mcpRegistry.callTool({
        name: 'gamepad_platform_list_games',
        arguments: { category: 'all' }
      });

      expect(res.isError).toBe(false);
      const games = res.content[0].data as Array<{ id: string }>;
      expect(games.length).toBeGreaterThan(0);
      expect(games.some(g => g.id === 'token-match')).toBe(true);
    });

    it('validates required parameters for gamepad_platform_get_game_manifest', async () => {
      // Missing required gameId
      const resMissing = await mcpRegistry.callTool({
        name: 'gamepad_platform_get_game_manifest',
        arguments: {}
      });

      expect(resMissing.isError).toBe(true);
      expect(resMissing.content[0].text).toContain('Missing required parameter "gameId"');

      // Valid gameId
      const resValid = await mcpRegistry.callTool({
        name: 'gamepad_platform_get_game_manifest',
        arguments: { gameId: 'token-match' }
      });

      expect(resValid.isError).toBe(false);
      const manifest = resValid.content[0].data as { name: string };
      expect(manifest.name).toBe('Token Match');
    });
  });

  describe('Game-Specific Active Arena Tools', () => {
    interface TestGameState {
      board: number[][];
      score: number;
      secretServerSeed: string; // Should be stripped from public view
    }

    interface TestPublicState {
      board: number[][];
      score: number;
    }

    type TestAction = { type: 'SLIDE'; direction: 'up' | 'down' | 'left' | 'right' };

    it('registers and executes game-specific tools through reducer with security projection', async () => {
      let state: TestGameState = {
        board: [[2, 0], [0, 2]],
        score: 0,
        secretServerSeed: 'SUPER_SECRET_SALT_DO_NOT_LEAK'
      };

      const dispatchMock = vi.fn((cmd) => {
        if (cmd.type === 'INVALID_MOVE') {
          return { success: false, error: 'Illegal move direction' };
        }
        state = {
          ...state,
          score: state.score + 4,
          board: [[4, 0], [0, 0]]
        };
        return { success: true };
      });

      registerActiveGameMcpTools<TestGameState, TestAction, unknown, TestPublicState>(
        {
          gameSlug: 'merge-rush',
          category: 'puzzle',
          reducer: {
            reduce: (s) => ({ newState: s, emittedEvents: [] }),
            getInitialState: () => state,
            validateCommand: () => ({ isValid: true })
          },
          getState: () => state,
          toPublicState: (s) => ({ board: s.board, score: s.score }),
          dispatch: dispatchMock,
          restart: () => {
            state = { board: [[2, 0], [0, 2]], score: 0, secretServerSeed: 'SUPER_SECRET_SALT_DO_NOT_LEAK' };
          },
          getValidActions: () => ['UP', 'DOWN', 'LEFT', 'RIGHT']
        },
        mcpRegistry
      );

      // Verify tools registered
      const tools = mcpRegistry.listTools();
      const names = tools.map(t => t.name);
      expect(names).toContain('merge-rush_get_state');
      expect(names).toContain('merge-rush_dispatch_action');
      expect(names).toContain('merge-rush_get_legal_actions');
      expect(names).toContain('merge-rush_restart');

      // 1. Check get_state strips secret server data
      const stateRes = await mcpRegistry.callTool({
        name: 'merge-rush_get_state',
        arguments: {}
      });
      expect(stateRes.isError).toBe(false);
      const publicData = stateRes.content[0].data as Record<string, any>;
      expect(publicData.board).toEqual([[2, 0], [0, 2]]);
      expect(publicData.score).toBe(0);
      expect(publicData.secretServerSeed).toBeUndefined(); // Security invariant verified!

      // 2. Check get_legal_actions
      const legalRes = await mcpRegistry.callTool({
        name: 'merge-rush_get_legal_actions',
        arguments: {}
      });
      expect(legalRes.isError).toBe(false);
      const legalData = legalRes.content[0].data as { legalActions: string[] };
      expect(legalData.legalActions).toEqual(['UP', 'DOWN', 'LEFT', 'RIGHT']);

      // 3. Dispatch valid action
      const actionRes = await mcpRegistry.callTool({
        name: 'merge-rush_dispatch_action',
        arguments: {
          actionType: 'SLIDE',
          payload: { direction: 'left' }
        }
      });
      expect(actionRes.isError).toBe(false);
      expect(dispatchMock).toHaveBeenCalledTimes(1);
      const updatedData = actionRes.content[0].data as { success: boolean; state: TestPublicState };
      expect(updatedData.success).toBe(true);
      expect(updatedData.state.score).toBe(4);

      // 4. Dispatch invalid action
      const invalidRes = await mcpRegistry.callTool({
        name: 'merge-rush_dispatch_action',
        arguments: {
          actionType: 'INVALID_MOVE'
        }
      });
      expect(invalidRes.isError).toBe(true);
      expect(invalidRes.content[0].text).toContain('Illegal move direction');

      // 5. Restart game
      const restartRes = await mcpRegistry.callTool({
        name: 'merge-rush_restart',
        arguments: {}
      });
      expect(restartRes.isError).toBe(false);
      const restartData = restartRes.content[0].data as { restarted: boolean; state: TestPublicState };
      expect(restartData.restarted).toBe(true);
      expect(restartData.state.score).toBe(0);

      // 6. Clean unregister
      mcpRegistry.unregisterGameTools('merge-rush');
      const postCleanupTools = mcpRegistry.listTools().map(t => t.name);
      expect(postCleanupTools).not.toContain('merge-rush_get_state');
    });
  });
});
