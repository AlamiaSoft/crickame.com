import { describe, expect, it } from 'vitest';
import app from '../src/index';

const TEST_ENV = { ADMIN_KEY: 'test-vi-admin-key' } as any;

describe('Visual Identity Studio API & MCP Tools', () => {
  it('lists all starter visual identities via GET /api/studio/visual-identities', async () => {
    const res = await app.request('/api/studio/visual-identities', {}, TEST_ENV);
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(Array.isArray(data.identities)).toBe(true);
    expect(data.identities.some((i: any) => i.gameId === 'critterlink')).toBe(true);
    expect(Array.isArray(data.recipes)).toBe(true);
  });

  it('compiles a prompt via POST /api/studio/visual-identities/compile-prompt', async () => {
    const res = await app.request(
      '/api/studio/visual-identities/compile-prompt',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: 'critterlink',
          recipe: 'expression_strip',
          subject: 'Bramble the Baby Owl',
        }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.gameId).toBe('critterlink');
    expect(data.positivePrompt).toContain('Bramble the Baby Owl');
    expect(data.chromaBackgroundHex).toBe('#FF00FF');
    expect(data.comfySettings.precision).toBe('fp16');
  });

  it('exposes studio_list_visual_identities and studio_compile_asset_prompt via MCP', async () => {
    const listRes = await app.request(
      '/api/mcp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Key': TEST_ENV.ADMIN_KEY,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'studio_list_visual_identities', arguments: {} },
        }),
      },
      TEST_ENV,
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as any;
    const listText = listJson?.result?.content?.[0]?.text ?? '';
    expect(listText).toContain('critterlink');

    const compRes = await app.request(
      '/api/mcp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Key': TEST_ENV.ADMIN_KEY,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'studio_compile_asset_prompt',
            arguments: {
              gameId: 'critterlink',
              recipe: 'expression_strip',
              subject: 'Clover the Meadow Bunny',
            },
          },
        }),
      },
      TEST_ENV,
    );
    expect(compRes.status).toBe(200);
    const compJson = (await compRes.json()) as any;
    const compText = compJson?.result?.content?.[0]?.text ?? '';
    expect(compText).toContain('Clover the Meadow Bunny');
    expect(compText).toContain('#FF00FF');
  });

  it('designs, verifies, and publishes multi-zone Critterlink stories via MCP & fetches via UGC GET /:id', async () => {
    const designRes = await app.request(
      '/api/mcp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': TEST_ENV.ADMIN_KEY },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 10,
          method: 'tools/call',
          params: {
            name: 'studio_design_journey_stage',
            arguments: {
              prompt: 'Hazel the hen crossing a 2-zone river ferry to reach her baby chicks',
              seed: 7777,
            },
          },
        }),
      },
      TEST_ENV,
    );
    expect(designRes.status).toBe(200);
    const designJson = (await designRes.json()) as any;
    const designPayload = JSON.parse(designJson.result.content[0].text);
    expect(designPayload.stage.zones.length).toBe(2);

    const verifyRes = await app.request(
      '/api/mcp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': TEST_ENV.ADMIN_KEY },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 11,
          method: 'tools/call',
          params: {
            name: 'studio_verify_journey_stage',
            arguments: { stage: designPayload.stage },
          },
        }),
      },
      TEST_ENV,
    );
    const verifyJson = (await verifyRes.json()) as any;
    const verifyPayload = JSON.parse(verifyJson.result.content[0].text);
    expect(verifyPayload.valid).toBe(true);

    const pubRes = await app.request(
      '/api/mcp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': TEST_ENV.ADMIN_KEY },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 12,
          method: 'tools/call',
          params: {
            name: 'studio_publish_journey_story',
            arguments: { stage: designPayload.stage, authorName: 'Test Director' },
          },
        }),
      },
      TEST_ENV,
    );
    const pubJson = (await pubRes.json()) as any;
    const pubPayload = JSON.parse(pubJson.result.content[0].text);
    expect(pubPayload.verified).toBe(true);
    expect(pubPayload.playUrl).toContain('/puzzles/critterlink?story=');

    const getRes = await app.request(`/api/ugc/levels/${pubPayload.id}`, {}, TEST_ENV);
    expect(getRes.status).toBe(200);
    const getData = (await getRes.json()) as any;
    expect(getData.level.gameId).toBe('critterlink');
    expect(getData.level.verified).toBe(true);
  });

  it('seeds multi-zone critterlink stages via automated stage-seeding endpoint', async () => {
    const seedRes = await app.request(
      '/api/admin/stages/seed',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': TEST_ENV.ADMIN_KEY },
        body: JSON.stringify({ gameId: 'critterlink', mode: 'practice', count: 2, triggeredBy: 'vitest' }),
      },
      TEST_ENV,
    );
    expect(seedRes.status).toBe(201);
    const data = (await seedRes.json()) as any;
    expect(data.insertedCount).toBe(2);
    expect(data.stages[0].payload.zones.length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(data.stages[0].solution)).toBe(true);
  });
});
