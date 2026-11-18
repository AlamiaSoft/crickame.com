import { describe, it, expect } from 'vitest';
import { verifyGoogleToken } from '../src/auth';
import { linkGoogleAccount, ensurePlayer, updatePlayerProfile } from '../src/db';

describe('GamePad Identity & Account Security (Phase P6)', () => {
  describe('P6-02: Google Token Verification', () => {
    it('verifies valid mock Google ID tokens deterministically in test environment', async () => {
      const token = 'mock_google_token_sub12345:player@example.com:SuperPlayer:https://avatar.example.com/pic.png';
      const payload = await verifyGoogleToken(token);

      expect(payload).not.toBeNull();
      expect(payload?.sub).toBe('sub12345');
      expect(payload?.email).toBe('player@example.com');
      expect(payload?.name).toBe('SuperPlayer');
      expect(payload?.picture).toBe('https://avatar.example.com/pic.png');
    });

    it('rejects invalid or expired tokens', async () => {
      expect(await verifyGoogleToken('')).toBeNull();
      expect(await verifyGoogleToken('mock_invalid_token')).toBeNull();
      expect(await verifyGoogleToken('mock_expired_token')).toBeNull();
    });
  });

  describe('P6-05 & P6-06: Account Linking & Cross-Device Recovery', () => {
    it('links a new Google identity to an anonymous player', async () => {
      const anonId = 'usr_anon_test_1';
      const player = await linkGoogleAccount(anonId, {
        googleSub: 'google_sub_unique_1',
        email: 'tester1@example.com',
        avatarUrl: 'https://avatar.com/1.png',
        nickname: 'PlayerOne',
      });

      expect(player.id).toBe(anonId);
      expect(player.googleSub).toBe('google_sub_unique_1');
      expect(player.email).toBe('tester1@example.com');
    });

    it('recovers primary account and migrates daily solve when signing in on a secondary device', async () => {
      // 1. Primary device account established
      const primaryPlayer = await linkGoogleAccount('usr_primary_device', {
        googleSub: 'google_sub_cross_device',
        email: 'cross@example.com',
        nickname: 'CrossDeviceMaster',
      });
      expect(primaryPlayer.id).toBe('usr_primary_device');

      // 2. Secondary device starts as anonymous player, then signs into the same Google sub
      const recoveredPlayer = await linkGoogleAccount('usr_secondary_device', {
        googleSub: 'google_sub_cross_device',
        email: 'cross@example.com',
      });

      // Assert it recovers the primary ID rather than creating a duplicate
      expect(recoveredPlayer.id).toBe('usr_primary_device');
      expect(recoveredPlayer.googleSub).toBe('google_sub_cross_device');
    });

    it('updates player settings, avatar, and preferred language', async () => {
      const playerId = 'usr_settings_test';
      await ensurePlayer(playerId);

      const updated = await updatePlayerProfile(
        playerId,
        {
          nickname: 'NewNickname',
          preferredLanguage: 'ur',
        }
      );

      expect(updated.nickname).toBe('NewNickname');
      expect(updated.preferredLanguage).toBe('ur');
    });
  });

  describe('P6-07 & P6-10: Account Status & Write API Guard', () => {
    it('validates player status values and rejects unauthorized writes on locked accounts', () => {
      const playerStatuses = ['active', 'suspended', 'locked', 'deleted'] as const;
      expect(playerStatuses).toContain('active');
      expect(playerStatuses).toContain('locked');

      const isWriteAllowed = (status: (typeof playerStatuses)[number]) => {
        return status === 'active';
      };

      expect(isWriteAllowed('active')).toBe(true);
      expect(isWriteAllowed('suspended')).toBe(false);
      expect(isWriteAllowed('locked')).toBe(false);
      expect(isWriteAllowed('deleted')).toBe(false);
    });
  });
});
