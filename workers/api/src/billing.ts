import { Hono } from 'hono';
import {
  isValidPlatformPassId,
  type EntitlementGrantType,
  type PlatformPassId,
} from '@crickiq/game-engine';
import type { Env } from './db';
import { timingSafeEqual, resolveAllowedCorsOrigin } from './security';
import { resolveVerifiedPlayer } from './session-auth';
import {
  grantPlatformPassEntitlement,
  revokePlatformPassEntitlement,
} from './wallet';

const TEST_STRIPE_WEBHOOK_SECRET = 'whsec_test_stripe_secret';
const TEST_PADDLE_WEBHOOK_SECRET = 'pdl_test_webhook_secret';
const PLAYER_ID_RE = /^[a-zA-Z0-9_-]{6,80}$/;

const STRIPE_PLAN_ALLOWLIST: Record<
  string,
  {
    passId: PlatformPassId;
    mode: 'subscription';
    label: string;
    unitAmountCents: number;
    interval: 'month' | 'year';
    envPriceKey: 'STRIPE_PRICE_CLUB_HOST_MONTHLY' | 'STRIPE_PRICE_CLUB_HOST_ANNUAL';
  }
> = {
  club_host_monthly: {
    passId: 'vip_all_access',
    mode: 'subscription',
    label: 'Card Club Host Pass (Monthly)',
    unitAmountCents: 499,
    interval: 'month',
    envPriceKey: 'STRIPE_PRICE_CLUB_HOST_MONTHLY',
  },
  club_host_annual: {
    passId: 'vip_all_access',
    mode: 'subscription',
    label: 'Card Club Host Pass (Annual)',
    unitAmountCents: 3999,
    interval: 'year',
    envPriceKey: 'STRIPE_PRICE_CLUB_HOST_ANNUAL',
  },
};

function sanitizeReturnUrl(rawUrl: unknown, fallbackOrigin: string, env?: Env): string {
  const safeFallback = fallbackOrigin.replace(/\/+$/, '');
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return safeFallback;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return safeFallback;
    const allowedOrigin = resolveAllowedCorsOrigin(parsed.origin, env);
    if (!allowedOrigin || allowedOrigin !== parsed.origin) return safeFallback;
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return safeFallback;
  }
}

const processedBillingEvents = new Map<string, number>();

export function resetMemoryBillingStore(): void {
  processedBillingEvents.clear();
}

export async function computeHmacHex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function resolveWebhookSecret(provider: 'stripe' | 'paddle', env?: Env): string | null {
  const configured =
    provider === 'stripe'
      ? (env?.STRIPE_WEBHOOK_SECRET || '').trim()
      : (env?.PADDLE_WEBHOOK_SECRET || '').trim();
  if (configured) return configured;
  if (env?.ENVIRONMENT === 'production') return null;
  return provider === 'stripe' ? TEST_STRIPE_WEBHOOK_SECRET : TEST_PADDLE_WEBHOOK_SECRET;
}

export async function verifyStripeWebhookSignature(
  rawBody: string,
  sigHeader: string | undefined,
  secret: string
): Promise<boolean> {
  if (!sigHeader) return false;
  let timestamp = '';
  const signatures: string[] = [];
  for (const part of sigHeader.split(',')) {
    const [k, v] = part.split('=').map((s) => s.trim());
    if (k === 't' && v) timestamp = v;
    if (k === 'v1' && v) signatures.push(v);
  }
  if (!timestamp || signatures.length === 0) return false;
  const expected = await computeHmacHex(`${timestamp}.${rawBody}`, secret);
  return signatures.some((sig) => timingSafeEqual(sig, expected));
}

export async function verifyPaddleWebhookSignature(
  rawBody: string,
  sigHeader: string | undefined,
  secret: string
): Promise<boolean> {
  if (!sigHeader) return false;
  let ts = '';
  let h1 = '';
  for (const part of sigHeader.split(';')) {
    const [k, v] = part.split('=').map((s) => s.trim());
    if (k === 'ts' && v) ts = v;
    if (k === 'h1' && v) h1 = v;
  }
  if (!ts || !h1) return false;
  const expected = await computeHmacHex(`${ts}:${rawBody}`, secret);
  return timingSafeEqual(h1, expected);
}

function markEventProcessed(eventKey: string): boolean {
  if (processedBillingEvents.has(eventKey)) return false;
  if (processedBillingEvents.size > 4000) {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [k, ts] of processedBillingEvents.entries()) {
      if (ts < cutoff) processedBillingEvents.delete(k);
    }
  }
  processedBillingEvents.set(eventKey, Date.now());
  return true;
}

export const billingRouter = new Hono<{ Bindings: Env }>();

// POST /api/billing/checkout - Server-side Stripe Checkout Session creation
billingRouter.post('/checkout', async (c) => {
  const auth = await resolveVerifiedPlayer(c);
  if (!auth.ok) {
    return c.json({ error: auth.error, requiresAuth: auth.requiresAuth }, auth.status);
  }

  const secretKey = (c.env?.STRIPE_SECRET_KEY || '').trim();
  if (!secretKey) {
    return c.json(
      {
        error: 'STRIPE_NOT_CONFIGURED',
        stripeConfigured: false,
        message: 'Set STRIPE_SECRET_KEY in Worker secrets to enable live Stripe Checkout.',
      },
      503
    );
  }

  let body: { planId?: unknown; returnUrl?: unknown };
  try {
    body = (await c.req.json()) as { planId?: unknown; returnUrl?: unknown };
  } catch {
    return c.json({ error: 'INVALID_JSON' }, 400);
  }

  const planId = typeof body.planId === 'string' ? body.planId.trim() : '';
  const plan = STRIPE_PLAN_ALLOWLIST[planId];
  if (!plan) {
    return c.json({ error: 'INVALID_PLAN_ID' }, 400);
  }

  const fallbackOrigin = c.env?.WEB_APP_URL || 'https://play.gamepad.win';
  const baseReturnUrl = sanitizeReturnUrl(body.returnUrl, fallbackOrigin, c.env);
  const configuredPriceId = (c.env?.[plan.envPriceKey] || '').trim();

  const params = new URLSearchParams();
  params.set('mode', plan.mode);
  params.set('client_reference_id', auth.session.playerId);
  params.set('success_url', `${baseReturnUrl}?billing=success&plan=${encodeURIComponent(planId)}`);
  params.set('cancel_url', `${baseReturnUrl}?billing=canceled`);
  params.set('metadata[playerId]', auth.session.playerId);
  params.set('metadata[passId]', plan.passId);
  params.set('metadata[planId]', planId);
  params.set('metadata[grantType]', 'subscription');
  params.set('line_items[0][quantity]', '1');

  if (configuredPriceId) {
    params.set('line_items[0][price]', configuredPriceId);
  } else {
    params.set('line_items[0][price_data][currency]', 'usd');
    params.set('line_items[0][price_data][unit_amount]', String(plan.unitAmountCents));
    params.set('line_items[0][price_data][recurring][interval]', plan.interval);
    params.set('line_items[0][price_data][product_data][name]', plan.label);
  }

  const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  const payload = (await stripeRes.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!stripeRes.ok || !payload.url) {
    return c.json(
      {
        error: 'STRIPE_CHECKOUT_FAILED',
        message: payload?.error?.message || 'Unable to create Stripe Checkout session.',
      },
      502
    );
  }

  return c.json({
    ok: true,
    sessionId: payload.id,
    checkoutUrl: payload.url,
    planId,
  });
});

// POST /api/billing/portal - Server-side Stripe Customer Portal link
billingRouter.post('/portal', async (c) => {
  const auth = await resolveVerifiedPlayer(c);
  if (!auth.ok) {
    return c.json({ error: auth.error, requiresAuth: auth.requiresAuth }, auth.status);
  }

  const secretKey = (c.env?.STRIPE_SECRET_KEY || '').trim();
  if (!secretKey) {
    return c.json({ error: 'STRIPE_NOT_CONFIGURED', stripeConfigured: false }, 503);
  }

  let body: { customerId?: unknown; returnUrl?: unknown };
  try {
    body = (await c.req.json()) as { customerId?: unknown; returnUrl?: unknown };
  } catch {
    return c.json({ error: 'INVALID_JSON' }, 400);
  }

  const customerId = typeof body.customerId === 'string' ? body.customerId.trim() : '';
  if (!/^cus_[A-Za-z0-9]{8,64}$/.test(customerId)) {
    return c.json({ error: 'INVALID_CUSTOMER_ID' }, 400);
  }

  const fallbackOrigin = c.env?.WEB_APP_URL || 'https://play.gamepad.win';
  const returnUrl = sanitizeReturnUrl(body.returnUrl, fallbackOrigin, c.env);

  const params = new URLSearchParams();
  params.set('customer', customerId);
  params.set('return_url', returnUrl);

  const stripeRes = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  const payload = (await stripeRes.json().catch(() => ({}))) as {
    url?: string;
    error?: { message?: string };
  };
  if (!stripeRes.ok || !payload.url) {
    return c.json(
      {
        error: 'STRIPE_PORTAL_FAILED',
        message: payload?.error?.message || 'Unable to open Stripe Billing Portal.',
      },
      502
    );
  }

  return c.json({ ok: true, portalUrl: payload.url });
});

// POST /api/billing/webhooks/stripe - Verified Stripe subscription & IAP webhook bridge (S14.5)
billingRouter.post('/webhooks/stripe', async (c) => {
  const secret = resolveWebhookSecret('stripe', c.env);
  if (!secret) {
    return c.json({ error: 'STRIPE_WEBHOOK_SECRET_NOT_CONFIGURED' }, 503);
  }

  const rawBody = await c.req.text();
  const sigValid = await verifyStripeWebhookSignature(
    rawBody,
    c.req.header('Stripe-Signature'),
    secret
  );
  if (!sigValid) {
    return c.json({ error: 'INVALID_STRIPE_SIGNATURE' }, 401);
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: 'INVALID_JSON' }, 400);
  }

  const eventId = String(event?.id || '').trim();
  const eventType = String(event?.type || '').trim();
  if (!eventId || !eventType) {
    return c.json({ error: 'MALFORMED_STRIPE_EVENT' }, 400);
  }

  if (!markEventProcessed(`stripe:${eventId}`)) {
    return c.json({ ok: true, idempotent: true, eventId });
  }

  const obj = event?.data?.object || {};
  const meta = obj?.metadata || {};
  const playerId = String(meta.playerId || obj.client_reference_id || '').trim();
  const rawPassId = String(meta.passId || '').trim();

  if (!PLAYER_ID_RE.test(playerId) || !isValidPlatformPassId(rawPassId)) {
    return c.json({ ok: true, ignored: true, reason: 'missing_player_or_pass_metadata' });
  }

  const passId: PlatformPassId = rawPassId;
  const grantType: EntitlementGrantType =
    meta.grantType === 'iap' || obj.mode === 'payment' ? 'iap' : 'subscription';
  const expiresAt = typeof meta.expiresAt === 'string' ? meta.expiresAt : null;

  if (eventType === 'checkout.session.completed' || eventType === 'invoice.paid') {
    const grant = await grantPlatformPassEntitlement(
      { playerId, passId, grantType, expiresAt },
      c.env?.DB
    );
    return c.json({ ok: true, action: 'granted', grant });
  }

  if (eventType === 'customer.subscription.deleted' || eventType === 'charge.refunded') {
    await revokePlatformPassEntitlement(playerId, passId, `stripe:${eventType}`, c.env?.DB);
    return c.json({ ok: true, action: 'revoked', playerId, passId });
  }

  return c.json({ ok: true, ignored: true, eventType });
});

// POST /api/billing/webhooks/paddle - Verified Paddle subscription & IAP webhook bridge (S14.5)
billingRouter.post('/webhooks/paddle', async (c) => {
  const secret = resolveWebhookSecret('paddle', c.env);
  if (!secret) {
    return c.json({ error: 'PADDLE_WEBHOOK_SECRET_NOT_CONFIGURED' }, 503);
  }

  const rawBody = await c.req.text();
  const sigValid = await verifyPaddleWebhookSignature(
    rawBody,
    c.req.header('Paddle-Signature'),
    secret
  );
  if (!sigValid) {
    return c.json({ error: 'INVALID_PADDLE_SIGNATURE' }, 401);
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: 'INVALID_JSON' }, 400);
  }

  const eventId = String(event?.event_id || event?.id || '').trim();
  const eventType = String(event?.event_type || '').trim();
  if (!eventId || !eventType) {
    return c.json({ error: 'MALFORMED_PADDLE_EVENT' }, 400);
  }

  if (!markEventProcessed(`paddle:${eventId}`)) {
    return c.json({ ok: true, idempotent: true, eventId });
  }

  const customData = event?.data?.custom_data || {};
  const playerId = String(customData.playerId || '').trim();
  const rawPassId = String(customData.passId || '').trim();
  if (!PLAYER_ID_RE.test(playerId) || !isValidPlatformPassId(rawPassId)) {
    return c.json({ ok: true, ignored: true, reason: 'missing_player_or_pass_metadata' });
  }

  const passId: PlatformPassId = rawPassId;
  const grantType: EntitlementGrantType =
    customData.grantType === 'subscription' || eventType.startsWith('subscription.')
      ? 'subscription'
      : 'iap';
  const expiresAt = typeof customData.expiresAt === 'string' ? customData.expiresAt : null;

  if (eventType === 'transaction.completed' || eventType === 'subscription.activated') {
    const grant = await grantPlatformPassEntitlement(
      { playerId, passId, grantType, expiresAt },
      c.env?.DB
    );
    return c.json({ ok: true, action: 'granted', grant });
  }

  if (eventType === 'subscription.canceled' || eventType === 'adjustment.created') {
    await revokePlatformPassEntitlement(playerId, passId, `paddle:${eventType}`, c.env?.DB);
    return c.json({ ok: true, action: 'revoked', playerId, passId });
  }

  return c.json({ ok: true, ignored: true, eventType });
});
