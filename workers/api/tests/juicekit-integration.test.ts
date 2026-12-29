import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import { resetJuiceKitRegistryCache } from '../src/juicekit';
import { resetMemoryStudioStore } from '../src/creator-studio';

describe('JuiceKit Pro 0.1.2 Integration (/api/studio/juicekit/* & /api/mcp)', () => {
  beforeEach(() => {
    resetMemoryStudioStore();
    resetJuiceKitRegistryCache();
  });

  it('lists all 23 templates (15 Free MIT, 8 Pro) with tier flags and zero Pro leaks', async () => {
    const res = await app.request('/api/studio/juicekit/templates');
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.version).toBe('0.1.2');
    expect(data.total).toBe(23);
    expect(data.freeCount).toBe(15);
    expect(data.proCount).toBe(8);
    expect(data.canUseProTemplates).toBe(false);
    expect(JSON.stringify(data)).not.toContain('jk_live_');
  });

  it('plans side-scroller-runner blueprint with 3 parsed zones from natural language', async () => {
    const res = await app.request('/api/studio/juicekit/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt:
          'Side-scrolling auto-runner with High/Mid/Low routes and 3 zones (Emerald Coast, Neon Foundry, Sky Citadel)',
      }),
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.blueprint.templateId).toBe('side-scroller-runner');
    expect(data.blueprint.tierRequired).toBe('free');
    expect(data.enforcedFreeOnly).toBe(true);
    expect(data.previewUrl).toContain(
      'https://juicekit.gamepad.win/kit/template-previews/side-scroller-runner/?config='
    );
    expect(data.cliCommand).toContain('template create side-scroller-runner');
    const stageNames = data.blueprint.stages.map((s: any) => s.name);
    expect(stageNames).toContain('Emerald Coast');
    expect(stageNames).toContain('Neon Foundry');
    expect(stageNames).toContain('Sky Citadel');
  });

  it('enforces Free MIT fallback for guest/free users requesting a Pro genre', async () => {
    const res = await app.request('/api/studio/juicekit/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Build a tower defense game with waves, turrets, and upgrade shop',
        freeOnly: false,
      }),
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.canUseProTemplates).toBe(false);
    expect(data.enforcedFreeOnly).toBe(true);
    expect(data.blueprint.tierRequired).toBe('free');
    expect(data.blueprint.systems).not.toContain('economy-rewards');
  });

  it('blocks Free/Guest access to Pro template manifest (403, zero Pro JSON leak)', async () => {
    const res = await app.request('/api/studio/juicekit/templates/platformer');
    expect(res.status).toBe(403);
    const data = (await res.json()) as any;
    expect(data.tierRequired).toBe('pro');
    expect(JSON.stringify(data)).not.toContain('jk_live_');
  });

  it('exposes JuiceKit MCP tools for template listing and blueprint planning', async () => {
    const listRes = await app.request('/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'studio_list_juicekit_templates', arguments: { tier: 'pro' } },
      }),
    });
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as any;
    const parsed = JSON.parse(listJson.result.content[0].text);
    expect(parsed.templates.length).toBe(8);
    expect(parsed.templates.every((t: any) => t.tier === 'pro')).toBe(true);

    const planRes = await app.request('/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'studio_plan_juicekit_blueprint',
          arguments: {
            prompt:
              'Side-scrolling auto-runner with High/Mid/Low routes and 3 zones (Emerald Coast, Neon Foundry, Sky Citadel)',
          },
        },
      }),
    });
    expect(planRes.status).toBe(200);
    const planJson = (await planRes.json()) as any;
    const planPayload = JSON.parse(planJson.result.content[0].text);
    expect(planPayload.blueprint.templateId).toBe('side-scroller-runner');
  });
});
