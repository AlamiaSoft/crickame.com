/**
 * GAMEPAD.win Universal Drop-In Cartridge Bridge (feedContractVersion: "1.0")
 *
 * Enables ANY compiled HTML5 game (KAPLAY, Phaser, Three.js, React, Vanilla Canvas,
 * or single-file AI Studio HTML) to run inside the GAMEPAD.win TikTok-style feed and
 * standalone routes with zero edits inside the game source code.
 */
(function initGamepadCartridgeBridge() {
  if (window.__gpCartridgeBridgeLoaded) return;
  window.__gpCartridgeBridgeLoaded = true;

  const FEED_CONTRACT_VERSION = '1.0';
  const JUICEKIT_SOURCE = 'juicekit';
  const HOST_SOURCE = 'gamepad-host';

  function resolveGameId() {
    try {
      const qs = new URLSearchParams(window.location.search || '');
      const paramId = (qs.get('feedGameId') || qs.get('game') || '').trim().toLowerCase();
      if (/^[a-z0-9_-]{2,64}$/.test(paramId)) {
        return paramId;
      }
    } catch {
      // Ignore query parse error
    }
    const scriptEl = document.currentScript;
    if (scriptEl && scriptEl.dataset && scriptEl.dataset.gameId) {
      return scriptEl.dataset.gameId.trim().toLowerCase();
    }
    const m = /^\/games\/([a-z0-9_-]+)\//i.exec(window.location.pathname || '');
    return m ? m[1].toLowerCase() : 'cartridge-game';
  }

  const gameId = resolveGameId();
  const params = new URLSearchParams(window.location.search || '');
  const isFeedMode = params.get('feed') === '1' || window.parent !== window;
  if (!isFeedMode) return;

  // Lightweight Web Audio master-mute interceptor so feed:mute silences ANY engine cleanly
  const masterGains = [];
  let isMuted = false;

  try {
    const origConnect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function patchedConnect(...args) {
      const target = args[0];
      const ctx = this.context;
      if (ctx && target && target === ctx.destination && !this.__gpIsMasterGain) {
        if (!ctx.__gpMasterGain) {
          try {
            const g = ctx.createGain();
            g.__gpIsMasterGain = true;
            g.gain.value = isMuted ? 0 : 1;
            origConnect.call(g, ctx.destination);
            ctx.__gpMasterGain = g;
            masterGains.push({ ctx, gain: g });
          } catch {
            return origConnect.apply(this, args);
          }
        }
        return origConnect.call(this, ctx.__gpMasterGain, ...args.slice(1));
      }
      return origConnect.apply(this, args);
    };
  } catch {
    // Ignore if AudioNode unavailable
  }

  function applyMute(muted) {
    isMuted = Boolean(muted);
    for (let i = 0; i < masterGains.length; i++) {
      const entry = masterGains[i];
      try {
        entry.gain.gain.setTargetAtTime(isMuted ? 0 : 1, entry.ctx.currentTime, 0.02);
        if (!isMuted && entry.ctx.state === 'suspended') {
          entry.ctx.resume().catch(() => {});
        }
      } catch {
        // Ignore closed contexts
      }
    }
    try {
      if (window.Juice && window.Juice.audio && typeof window.Juice.audio.setMuted === 'function') {
        window.Juice.audio.setMuted(isMuted);
      }
    } catch {
      // Ignore
    }
  }

  function postEvent(type, data) {
    if (!window.parent || window.parent === window) return;
    try {
      window.parent.postMessage(
        {
          source: JUICEKIT_SOURCE,
          contractVersion: FEED_CONTRACT_VERSION,
          gameId,
          version: '1.0.0',
          type,
          data: data || {},
        },
        '*'
      );
    } catch {
      // Ignore cross-origin postMessage restriction
    }
  }

  let engaged = false;
  function setEngaged(next) {
    engaged = Boolean(next);
    const root = document.documentElement;
    if (root) {
      root.setAttribute('data-feed-engaged', engaged ? 'true' : 'false');
      if (root.style) root.style.touchAction = engaged ? 'none' : 'pan-y';
    }
    postEvent('feed:engaged_ack', {
      engaged,
      contractVersion: FEED_CONTRACT_VERSION,
    });
  }

  window.addEventListener('message', (ev) => {
    const msg = ev && ev.data;
    if (!msg || typeof msg !== 'object') return;
    // Live Theme Studio -> Game Canvas sync protocol (JuiceKit 0.1.2)
    if (msg.type === 'juicekit:theme') {
      try {
        if (msg.themeState && window.Juice && window.Juice.theme && typeof window.Juice.theme.update === 'function') {
          window.Juice.theme.update(msg.themeState);
        }
        if (msg.audioPack && window.Juice && window.Juice.audio && typeof window.Juice.audio.setPack === 'function') {
          window.Juice.audio.setPack(msg.audioPack);
        }
      } catch {
        // Ignore if cartridge does not mount window.Juice
      }
      return;
    }
    if (msg.source !== HOST_SOURCE) return;
    const data = msg.data || {};
    switch (msg.type) {
      case 'feed:engage':
        setEngaged(true);
        break;
      case 'feed:disengage':
        setEngaged(false);
        break;
      case 'feed:mute':
        applyMute(data.muted);
        break;
      case 'feed:insets':
        if (data.insets && document.documentElement && document.documentElement.style) {
          const st = document.documentElement.style;
          if (typeof data.insets.topPx === 'number') {
            st.setProperty('--gp-feed-inset-top', `${Math.max(0, data.insets.topPx)}px`);
            st.setProperty('--j-safe-top', `${Math.max(0, data.insets.topPx)}px`);
          }
          if (typeof data.insets.bottomPx === 'number') {
            st.setProperty('--gp-feed-inset-bottom', `${Math.max(0, data.insets.bottomPx)}px`);
          }
          if (typeof data.insets.adBottomPx === 'number') {
            st.setProperty('--j-ad-bottom', `${Math.max(0, data.insets.adBottomPx)}px`);
          }
        }
        break;
      case 'feed:pause':
        postEvent('pause', {});
        break;
      case 'feed:resume':
        postEvent('resume', {});
        break;
      default:
        break;
    }
  });

  // Optional relay of JuiceKit event bus telemetry (zero error if Juice absent)
  function wireJuiceBus() {
    const bus = window.Juice && window.Juice.bus;
    if (!bus || typeof bus.on !== 'function' || bus.__gpFeedHooked) return;
    bus.__gpFeedHooked = true;
    try {
      bus.on('score', (payload) => {
        const val = typeof payload === 'number' ? payload : payload && payload.score;
        if (typeof val === 'number' && Number.isFinite(val)) {
          postEvent('score', { score: val });
        }
      });
      bus.on('stage_clear', (payload) => {
        postEvent('stage_clear', payload && typeof payload === 'object' ? payload : {});
      });
      bus.on('game_over', (payload) => {
        postEvent('game_over', payload && typeof payload === 'object' ? payload : { score: 0 });
      });
    } catch {
      // Ignore event hook errors
    }
  }

  function announceReady() {
    wireJuiceBus();
    const root = document.documentElement;
    if (root && !engaged) {
      root.setAttribute('data-feed-engaged', 'false');
      if (root.style) root.style.touchAction = 'pan-y';
    }
    postEvent('ready', { capabilities: ['engage', 'mute', 'insets'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', announceReady, { once: true });
  } else {
    setTimeout(announceReady, 0);
  }
  window.addEventListener('load', wireJuiceBus, { once: true });
})();
