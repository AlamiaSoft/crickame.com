import { describe, it, expect } from 'vitest';
import worker from '../src/worker';

describe('GAMEPAD.win Edge Worker Domain & Route Guarding', () => {
  const mockEnv = {
    ASSETS: {
      fetch: async (req: Request | string) => {
        const urlStr = typeof req === 'string' ? req : req.url;
        return new Response(`Mock asset for ${urlStr}`, { status: 200, headers: { 'Content-Type': 'text/html' } });
      },
    },
  };

  it('serves landing.html on gamepad.win root / and /landing', async () => {
    const res1 = await worker.fetch(new Request('https://gamepad.win/'), mockEnv);
    expect(res1.status).toBe(200);
    expect(res1.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');

    const res2 = await worker.fetch(new Request('https://www.gamepad.win/landing'), mockEnv);
    expect(res2.status).toBe(200);
  });

  it('serves privacy.html and terms.html on gamepad.win', async () => {
    const resPrivacy = await worker.fetch(new Request('https://gamepad.win/privacy'), mockEnv);
    expect(resPrivacy.status).toBe(200);

    const resTerms = await worker.fetch(new Request('https://gamepad.win/terms'), mockEnv);
    expect(resTerms.status).toBe(200);
  });

  it('redirects /play on gamepad.win to https://play.gamepad.win/', async () => {
    const res = await worker.fetch(new Request('https://gamepad.win/play'), mockEnv);
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://play.gamepad.win/');
  });

  it('redirects game routes like /cosmic-dash on gamepad.win to https://play.gamepad.win/cosmic-dash', async () => {
    const res = await worker.fetch(new Request('https://gamepad.win/cosmic-dash'), mockEnv);
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://play.gamepad.win/cosmic-dash');
  });

  it('redirects category routes like /arcade and /cards on gamepad.win to play.gamepad.win', async () => {
    const resArcade = await worker.fetch(new Request('https://gamepad.win/arcade'), mockEnv);
    expect(resArcade.status).toBe(302);
    expect(resArcade.headers.get('Location')).toBe('https://play.gamepad.win/arcade');

    const resCards = await worker.fetch(new Request('https://www.gamepad.win/cards'), mockEnv);
    expect(resCards.status).toBe(302);
    expect(resCards.headers.get('Location')).toBe('https://play.gamepad.win/cards');
  });

  it('serves index.html on play.gamepad.win root /', async () => {
    const res = await worker.fetch(new Request('https://play.gamepad.win/'), mockEnv);
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
  });

  it('serves cosmic-dash.html on play.gamepad.win/cosmic-dash', async () => {
    const res = await worker.fetch(new Request('https://play.gamepad.win/cosmic-dash'), mockEnv);
    expect(res.status).toBe(200);
  });
});
