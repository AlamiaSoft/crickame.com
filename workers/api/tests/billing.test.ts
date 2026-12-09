import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/index';
import { computeHmacHex, resetMemoryBillingStore } from '../src/billing';
import { getActivePlayerPasses, resetMemoryWalletStore } from '../src/wallet';

const TEST_STRIPE_SECRET = 'whsec_test_stripe_secret';
const TEST_PADDLE_SECRET = 'pdl_test_webhook_secret';

describe('Fiat Billing Webhook Bridge & Admin Retention Funnel (S14.5)', () => {
  beforeEach(() => {
    resetMemoryBillingStore();
    resetMemoryWalletStore();
  });

  it('rejects unsigned or invalid Stripe and Paddle webhook requests with 401', async () => {
    const stripeBad = await app.request('/api/billing/webhooks/stripe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1700000000,v1=deadbeef' },
      body: JSON.stringify({ id: 'evt_bad_1', type: 'checkout.session.completed', data: { object: {} } }),
    });
    expect(stripeBad.status).toBe(401);

    const paddleBad = await app.request('/api/billing/webhooks/paddle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Paddle-Signature': 'ts=1700000000;h1=deadbeef' },
      body: JSON.stringify({ event_id: 'evt_pad_bad_1', event_type: 'transaction.completed', data: {} }),
    });
    expect(paddleBad.status).toBe(401);
  });

  it('grants & revokes entitlements idempotently from verified Stripe webhooks', async () => {
    const playerId = 'player_stripe_01';
    const ts = '1700000100';
    const grantPayload = JSON.stringify({
      id: 'evt_stripe_checkout_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          mode: 'subscription',
          client_reference_id: playerId,
          metadata: { playerId, passId: 'creator_pass', grantType: 'subscription' },
        },
      },
    });
    const sigGrant = await computeHmacHex(`${ts}.${grantPayload}`, TEST_STRIPE_SECRET);

    const resGrant = await app.request('/api/billing/webhooks/stripe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${ts},v1=${sigGrant}` },
      body: grantPayload,
    });
    expect(resGrant.status).toBe(200);
    expect(((await resGrant.json()) as any).action).toBe('granted');
    expect(await getActivePlayerPasses(playerId)).toContain('creator_pass');

    // Duplicate event replay returns idempotent: true
    const dupRes = await app.request('/api/billing/webhooks/stripe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${ts},v1=${sigGrant}` },
      body: grantPayload,
    });
    expect(dupRes.status).toBe(200);
    expect(((await dupRes.json()) as any).idempotent).toBe(true);

    // Subscription deletion revokes entitlement
    const revokePayload = JSON.stringify({
      id: 'evt_stripe_cancel_1',
      type: 'customer.subscription.deleted',
      data: {
        object: {
          metadata: { playerId, passId: 'creator_pass' },
        },
      },
    });
    const sigRevoke = await computeHmacHex(`${ts}.${revokePayload}`, TEST_STRIPE_SECRET);
    const resRevoke = await app.request('/api/billing/webhooks/stripe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${ts},v1=${sigRevoke}` },
      body: revokePayload,
    });
    expect(resRevoke.status).toBe(200);
    expect(((await resRevoke.json()) as any).action).toBe('revoked');
    expect(await getActivePlayerPasses(playerId)).not.toContain('creator_pass');
  });

  it('grants VIP All-Access pass from verified Paddle webhook and exposes retentionFunnel in Admin analytics', async () => {
    const playerId = 'player_paddle_01';
    const ts = '1700000200';
    const paddleBody = JSON.stringify({
      event_id: 'evt_paddle_tx_1',
      event_type: 'transaction.completed',
      data: {
        custom_data: { playerId, passId: 'vip_all_access', grantType: 'iap' },
      },
    });
    const h1 = await computeHmacHex(`${ts}:${paddleBody}`, TEST_PADDLE_SECRET);

    const paddleRes = await app.request('/api/billing/webhooks/paddle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Paddle-Signature': `ts=${ts};h1=${h1}` },
      body: paddleBody,
    });
    expect(paddleRes.status).toBe(200);
    expect(((await paddleRes.json()) as any).action).toBe('granted');
    expect(await getActivePlayerPasses(playerId)).toContain('vip_all_access');

    // Admin analytics returns real retentionFunnel structure
    const adminRes = await app.request('/api/admin/analytics', {
      headers: { 'X-Admin-Key': 'crickiq-admin-secret-2026' },
    });
    expect(adminRes.status).toBe(200);
    const adminData = (await adminRes.json()) as any;
    expect(adminData.retentionFunnel).toBeDefined();
    expect(typeof adminData.retentionFunnel.d1RetentionPct).toBe('number');
    expect(typeof adminData.retentionFunnel.d7RetentionPct).toBe('number');
    expect(typeof adminData.retentionFunnel.passConversionPct).toBe('number');
    expect(adminData.retentionFunnel.grantsByType).toBeDefined();
    expect(adminData.retentionFunnel.grantsByPass).toBeDefined();
  });
});
