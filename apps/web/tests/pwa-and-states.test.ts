import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Lightweight DOM mock for Node test runner
class MockNode {
  textContent = '';
  children: any[] = [];
  constructor(text = '') {
    this.textContent = text;
  }
}

class MockElement extends MockNode {
  tagName: string;
  className = '';
  attributes = new Map<string, string>();
  listeners = new Map<string, ((e: any) => void)[]>();

  constructor(tagName: string) {
    super();
    this.tagName = tagName.toUpperCase();
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  getAttribute(name: string): string | undefined {
    return this.attributes.get(name);
  }

  appendChild(child: any): any {
    this.children.push(child);
    return child;
  }

  append(...children: any[]): void {
    this.children.push(...children);
  }

  addEventListener(event: string, handler: (e: any) => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(handler);
  }

  click(): void {
    const list = this.listeners.get('click');
    if (list) {
      for (const h of list) h({ type: 'click' });
    }
  }

  querySelector(selector: string): any {
    const tag = selector.toUpperCase();
    const search = (node: any): any => {
      if (node.tagName === tag) return node;
      for (const child of node.children || []) {
        const found = search(child);
        if (found) return found;
      }
      return null;
    };
    return search(this);
  }

  remove(): void {
    // detach
  }
}

const mockDoc = {
  body: new MockElement('BODY'),
  createElement: (tag: string) => new MockElement(tag),
  createTextNode: (text: string) => new MockNode(text),
  getElementById: (_id: string) => null,
  addEventListener: (_ev: string, _fn: any) => {},
  removeEventListener: (_ev: string, _fn: any) => {},
  querySelectorAll: (_sel: string) => [],
};

(globalThis as any).document = mockDoc;
(globalThis as any).window = {
  addEventListener: (_ev: string, _fn: any) => {},
  removeEventListener: (_ev: string, _fn: any) => {},
  dispatchEvent: (_ev: any) => true,
  matchMedia: (_query: string) => ({ matches: false }),
  navigator: {},
};

import {
  createLoadingState,
  createErrorState,
  createEmptyState,
  createReconnectBanner,
  createMaintenanceState
} from '../src/components/primitives/states';
import { PwaManager } from '../src/components/pwa-prompt';

function getDeepText(node: any): string {
  let text = node.textContent || '';
  for (const child of node.children || []) {
    text += ' ' + getDeepText(child);
  }
  return text;
}

describe('GamePad Shared UI States (P7-12)', () => {
  beforeEach(() => {
    mockDoc.body.children = [];
  });

  it('renders accessible loading state with role="status" and aria-busy', () => {
    const loading = createLoadingState({ message: 'Fetching Merge Rush puzzle...' });
    expect(loading.getAttribute('role')).toBe('status');
    expect(loading.getAttribute('aria-live')).toBe('polite');
    expect(loading.getAttribute('aria-busy')).toBe('true');
    expect(getDeepText(loading)).toContain('Fetching Merge Rush puzzle...');
  });

  it('renders accessible error state with role="alert" and handles retry action', () => {
    const onRetry = vi.fn();
    const errorState = createErrorState({
      title: 'Failed to Connect',
      message: 'Could not reach GamePad room server.',
      code: 'ERR_ROOM_DISCONNECTED',
      retryAction: onRetry
    });

    expect(errorState.getAttribute('role')).toBe('alert');
    expect(errorState.getAttribute('aria-live')).toBe('assertive');
    const fullText = getDeepText(errorState);
    expect(fullText).toContain('Failed to Connect');
    expect(fullText).toContain('ERR_ROOM_DISCONNECTED');

    const retryBtn = errorState.querySelector('button');
    expect(retryBtn).not.toBeNull();
    retryBtn?.click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders accessible empty state with icon and action button', () => {
    const onAction = vi.fn();
    const emptyState = createEmptyState({
      title: 'No Matches Found',
      description: 'You have not played any games in this category yet.',
      icon: '🃏',
      action: {
        text: 'Explore Catalogue',
        onClick: onAction
      }
    });

    expect(emptyState.getAttribute('role')).toBe('status');
    const fullText = getDeepText(emptyState);
    expect(fullText).toContain('No Matches Found');
    expect(fullText).toContain('🃏');

    const btn = emptyState.querySelector('button');
    expect(btn?.textContent).toBe('Explore Catalogue');
    btn?.click();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('renders reconnect banner with grace period countdown and instant reconnect', () => {
    const onReconnect = vi.fn();
    const banner = createReconnectBanner({
      secondsRemaining: 8,
      onInstantReconnect: onReconnect
    });

    expect(banner.getAttribute('role')).toBe('alert');
    expect(getDeepText(banner)).toContain('8s');

    const btn = banner.querySelector('button');
    expect(btn?.textContent).toBe('Reconnect Now');
    btn?.click();
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  it('renders maintenance state with downtime estimate and announcement', () => {
    const maintenance = createMaintenanceState({
      estimatedDowntime: '15 minutes'
    });

    expect(maintenance.getAttribute('role')).toBe('alert');
    const fullText = getDeepText(maintenance);
    expect(fullText).toContain('Scheduled System Upgrade');
    expect(fullText).toContain('15 minutes');
  });
});

describe('GamePad PWA Manager (P7-09 & P7-10)', () => {
  it('instantiates PwaManager as a singleton', () => {
    const instance1 = PwaManager.getInstance();
    const instance2 = PwaManager.getInstance();
    expect(instance1).toBe(instance2);
  });

  it('detects standalone mode correctly', () => {
    const pwa = PwaManager.getInstance();
    expect(typeof pwa.isStandalone()).toBe('boolean');
  });

  it('declares Chromium-installable PNG manifest icons (192x192 & 512x512) with zero JPEG icons', () => {
    const webRoot = path.resolve(__dirname, '..');
    const manifestJson = JSON.parse(
      fs.readFileSync(path.join(webRoot, 'public', 'manifest.json'), 'utf8')
    ) as { id?: string; icons: Array<{ src: string; sizes: string; type: string; purpose: string }> };
    const viteConfig = fs.readFileSync(path.join(webRoot, 'vite.config.ts'), 'utf8');

    expect(manifestJson.id).toBe('/');
    expect(manifestJson.icons.every((i) => i.type === 'image/png')).toBe(true);
    expect(manifestJson.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any')).toBe(true);
    expect(manifestJson.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(manifestJson.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);

    expect(viteConfig).toContain("src: '/assets/gamepad-icon-192.png'");
    expect(viteConfig).toContain("src: '/assets/gamepad-icon-512.png'");
    expect(viteConfig).not.toContain("type: 'image/jpeg'");

    expect(fs.existsSync(path.join(webRoot, 'public', 'assets', 'gamepad-icon-192.png'))).toBe(true);
    expect(fs.existsSync(path.join(webRoot, 'public', 'assets', 'gamepad-icon-512.png'))).toBe(true);
  });
});
