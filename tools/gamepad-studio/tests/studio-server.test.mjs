/**
 * Tests for GAMEPAD Game Studio server, game scanner, and procedural audio synthesis.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  discoverPlayableGames,
  resolveWorkspaceInfo,
  CANONICAL_GAMEPAD_GAMES,
  getDefaultWorkspace,
} from '../server/services/game-scanner.mjs';
import { synthesizePreset, SOUND_PRESETS } from '../scripts/sfx-synth.mjs';
import { buildRunnerHtml } from '../server/index.mjs';

describe('GAMEPAD Game Studio - Game Scanner', () => {
  test('resolves default workspace correctly', () => {
    const ws = getDefaultWorkspace();
    assert.ok(ws, 'Should return a valid workspace string');
  });

  test('discovers canonical games and calibration scene', () => {
    const ws = getDefaultWorkspace();
    const games = discoverPlayableGames(ws);
    assert.ok(games.length >= 5, `Expected at least 5 games, found ${games.length}`);

    const cal = games.find((g) => g.id === '__calibration__');
    assert.ok(cal, 'Calibration scene must be available');
    assert.equal(cal.type, 'calibration');

    const gridlock = games.find((g) => g.id === 'gridlock');
    assert.ok(gridlock, 'GridLock must be discovered');

    const piano = games.find((g) => g.id === 'piano');
    assert.ok(piano, 'Piano Safari must be discovered');
  });

  test('resolveWorkspaceInfo produces valid packages list and game list', () => {
    const ws = getDefaultWorkspace();
    const info = resolveWorkspaceInfo(ws);
    assert.ok(info.workspace);
    assert.ok(Array.isArray(info.packages));
    assert.ok(info.packages.length > 0);
    assert.ok(Array.isArray(info.games));
  });
});

describe('GAMEPAD Game Studio - Procedural Audio Synthesis', () => {
  test('lists all sound presets', () => {
    assert.ok(SOUND_PRESETS.length >= 8);
    const coin = SOUND_PRESETS.find((p) => p.id === 'coin');
    assert.ok(coin);
  });

  test('synthesizes valid WAV header and PCM audio samples', () => {
    const wav = synthesizePreset('coin');
    assert.ok(wav instanceof Buffer);
    assert.ok(wav.length > 1000);

    // Validate RIFF header
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
    assert.equal(wav.toString('ascii', 12, 16), 'fmt ');
    assert.equal(wav.toString('ascii', 36, 40), 'data');

    // Sample rate: 44100
    assert.equal(wav.readUInt32LE(24), 44100);
    // Bits per sample: 16
    assert.equal(wav.readUInt16LE(34), 16);
  });

  test('synthesizes multiple sound archetypes without throwing', () => {
    for (const p of ['jump', 'laser', 'explosion', 'bell', 'click', 'victory']) {
      const buf = synthesizePreset(p);
      assert.ok(buf.length > 100, `Preset ${p} should produce non-empty audio`);
    }
  });
});

describe('GAMEPAD Game Studio - Runner HTML Generation', () => {
  test('builds calibration scene when requested', () => {
    const html = buildRunnerHtml({ game: '__calibration__', runnerId: 42 });
    assert.ok(html.includes('GAMEPAD QA Calibration Scene'));
    assert.ok(html.includes('runnerId = 42'));
    assert.ok(html.includes('__PLAYTEST_GET_DVR_FRAMES__'));
    assert.ok(html.includes('preserveDrawingBuffer'));
  });

  test('injects DVR harness into game HTML', () => {
    const html = buildRunnerHtml({ buildId: 'gridlock', runnerId: 7 });
    assert.ok(html.includes('runnerId = 7'));
    assert.ok(html.includes('preserveDrawingBuffer'));
    assert.ok(html.includes('__PLAYTEST_GET_DVR_FRAMES__'));
  });
});
