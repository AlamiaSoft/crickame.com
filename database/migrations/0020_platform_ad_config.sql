-- Migration 0020: Platform Live Ads & Monetization Configuration (Admin-Managed, Zero-Deploy Kill-Switch)
-- Singleton row (id = 'default') stores provider, pause/resume state, banner units, surface toggles,
-- per-game exclusions, and dynamic ads.txt content. Kids Zone (/kids, /learn, /piano, /bubbles, /number-steps)
-- remains hard-blocked in client and server code regardless of this table.

CREATE TABLE IF NOT EXISTS platform_ad_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  enabled INTEGER NOT NULL DEFAULT 0,
  provider TEXT NOT NULL DEFAULT 'adsterra',
  config_json TEXT NOT NULL,
  ads_txt TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO platform_ad_config (id, enabled, provider, config_json, ads_txt, updated_by)
VALUES (
  'default',
  0,
  'adsterra',
  '{"surfaces":{"playHubs":true,"playArenas":true,"arcadeSubdomain":true},"popunderMode":"hubs","disabledGames":[],"adsterra":{"siteId":"6260796","banner728x90":{"key":"73229f088a89da77ea47b313cb5c73b9","src":"https://bauval.org/22/73229f088a89da77ea47b313cb5c73b9","width":728,"height":90},"banner320x50":{"key":"16918e7c712ba4bf37d3bbcf3555d22c","src":"https://bauval.org/22/16918e7c712ba4bf37d3bbcf3555d22c","width":320,"height":50},"banner300x250":{"key":"d24a002d69774270ebd05bcb66a1c52f","src":"https://bauval.org/22/d24a002d69774270ebd05bcb66a1c52f","width":300,"height":250},"popunderSrc":"https://abscloud.org/1/213e34da3fc54a52ad6f724af4ec2917"},"adsense":{"clientId":"","slots":{}},"notes":"Paused pending Adsterra Mainstream-only (non-adult) filter confirmation for website 6260796."}',
  '# GAMEPAD.win Authorized Digital Sellers (ads.txt)' || char(10) || '# Managed live from platformadmin.gamepad.win',
  'migration_0020'
);
