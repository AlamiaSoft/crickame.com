import { beforeEach, describe, expect, it } from 'vitest';
import { GAME_SPEC_PRESETS } from '@crickiq/game-engine';
import app from '../src/index';
import { resetMemoryStudioStore } from '../src/creator-studio';

async function callMcpRpc(body: unknown, headers: Record<string, string> = {}) {
  return app.request('/api/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

describe('Security-First GAMEPAD Platform MCP (/api/mcp)', () => {
  beforeEach(() => {
    resetMemoryStudioStore();
  });

  it('implements initialize and scopes tools/list strictly by admin auth', async () => {
    const initRes = await callMcpRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(initRes.status).toBe(200);
    const initData = (await initRes.json()) as {
      result: { protocolVersion: string; serverInfo: { name: string } };
    };
    expect(initData.result.serverInfo.name).toBe('gamepad-platform');

    const creatorListRes = await callMcpRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    expect(creatorListRes.status).toBe(200);
    const creatorList = (await creatorListRes.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    const creatorNames = creatorList.result.tools.map((t) => t.name);
    expect(creatorNames).toHaveLength(11);
    expect(creatorNames).toContain('studio_get_design_system');
    expect(creatorNames.some((n) => n.startsWith('admin_'))).toBe(false);

    const adminListRes = await callMcpRpc(
      { jsonrpc: '2.0', id: 3, method: 'tools/list' },
      { Authorization: 'Bearer crickiq-admin-secret-2026' }
    );
    expect(adminListRes.status).toBe(200);
    const adminList = (await adminListRes.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    expect(adminList.result.tools).toHaveLength(14);
    expect(adminList.result.tools.some((t) => t.name === 'admin_platform_health')).toBe(true);

    const dsRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 31,
      method: 'tools/call',
      params: { name: 'studio_get_design_system', arguments: {} },
    });
    expect(dsRes.status).toBe(200);
    const dsJson = (await dsRes.json()) as { result: { content: Array<{ text: string }> } };
    const dsPayload = JSON.parse(dsJson.result.content[0]!.text) as {
      palette: { electricCyan: string; bgVoid: string };
      verticals: Record<string, unknown>;
    };
    expect(dsPayload.palette.electricCyan).toBe('#2BE4FF');
    expect(dsPayload.palette.bgVoid).toBe('#07090F');
    expect(Object.keys(dsPayload.verticals)).toEqual(['puzzles', 'arcade', 'tabletop', 'kids']);
  });

  it('blocks unauthenticated admin tool execution and prevents creator system-template escalation', async () => {
    const unauthAdminCall = await callMcpRpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'admin_platform_health', arguments: {} },
    });
    expect(unauthAdminCall.status).toBe(200);
    const unauthJson = (await unauthAdminCall.json()) as { error?: { code: number } };
    expect(unauthJson.error?.code).toBe(-32001);

    // Attempt to save a 'system' game as unauthenticated creator -> clamped to 'user'
    const baseSpec = GAME_SPEC_PRESETS[0]!;
    const escalatedRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: {
        name: 'studio_save_game',
        arguments: {
          templateKind: 'system',
          author: 'CreatorUser',
          spec: { ...baseSpec, id: 'mcp_user_maze_1', title: 'Walking Goat Maze' },
        },
      },
    });
    const escalatedJson = (await escalatedRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const saved = JSON.parse(escalatedJson.result.content[0]!.text) as {
      game: { templateKind: string };
    };
    expect(saved.game.templateKind).toBe('user');

    // Attempt to overwrite existing system slug as non-admin -> rejected cleanly
    const overwriteSystemRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'studio_save_game',
        arguments: {
          slug: 'system-duckling-nest-maze',
          spec: { ...baseSpec, title: 'Hijacked Maze' },
        },
      },
    });
    const overwriteJson = (await overwriteSystemRes.json()) as {
      result: { isError?: boolean; content: Array<{ text: string }> };
    };
    expect(overwriteJson.result.isError).toBe(true);
  });

  it('verifies GameSpecs and uploads sprites cleanly via creator MCP tools', async () => {
    const verifyRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'studio_verify_gamespec',
        arguments: {
          author: 'GoatBuilder',
          spec: {
            title: 'Goat Meadow Hopper',
            mechanic: 'tile_maze',
            visuals: { environment: 'meadow' },
          },
        },
      },
    });
    const verifyJson = (await verifyRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const parsedVerify = JSON.parse(verifyJson.result.content[0]!.text) as {
      passed: boolean;
      checks: string[];
    };
    expect(parsedVerify.passed).toBe(true);
    expect(parsedVerify.checks[0]).toContain('BFS verified');

    const uploadRes = await callMcpRpc({
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: {
        name: 'studio_upload_sprite',
        arguments: {
          dataUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
          width: 64,
          height: 64,
          author: 'GoatArtist',
        },
      },
    });
    const uploadJson = (await uploadRes.json()) as {
      result: { content: Array<{ text: string }> };
    };
    const uploaded = JSON.parse(uploadJson.result.content[0]!.text) as { url: string };
    expect(uploaded.url).toMatch(/^\/api\/studio\/sprites\/spr_/);

    const fetchSprite = await app.request(uploaded.url);
    expect(fetchSprite.status).toBe(200);
  });
});
