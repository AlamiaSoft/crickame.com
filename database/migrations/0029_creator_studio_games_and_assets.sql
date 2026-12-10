-- Migration 0029: GamePad.Win Creator Studio V2 — Games, Versions, Modular Assets & AI Config

CREATE TABLE IF NOT EXISTS arcade_games (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Player',
  mechanic TEXT NOT NULL,
  environment TEXT NOT NULL,
  template_kind TEXT NOT NULL DEFAULT 'user' CHECK (template_kind IN ('user', 'community', 'system')),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'unlisted')),
  schema_version INTEGER NOT NULL DEFAULT 2,
  spec_json TEXT NOT NULL,
  parent_game_id TEXT REFERENCES arcade_games(id) ON DELETE SET NULL,
  play_count INTEGER NOT NULL DEFAULT 0,
  remix_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arcade_games_kind_updated
  ON arcade_games (template_kind, visibility, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_arcade_games_mechanic
  ON arcade_games (mechanic, updated_at DESC);

CREATE TABLE IF NOT EXISTS arcade_game_versions (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES arcade_games(id) ON DELETE CASCADE,
  version_num INTEGER NOT NULL,
  spec_json TEXT NOT NULL,
  prompt_summary TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE (game_id, version_num)
);

CREATE INDEX IF NOT EXISTS idx_arcade_game_versions_game
  ON arcade_game_versions (game_id, version_num DESC);

CREATE TABLE IF NOT EXISTS arcade_assets (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('world', 'actor', 'audio', 'rule')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT 'Player',
  template_kind TEXT NOT NULL DEFAULT 'user' CHECK (template_kind IN ('user', 'community', 'system')),
  payload_json TEXT NOT NULL,
  parent_asset_id TEXT REFERENCES arcade_assets(id) ON DELETE SET NULL,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arcade_assets_type_kind
  ON arcade_assets (asset_type, template_kind, updated_at DESC);

CREATE TABLE IF NOT EXISTS studio_ai_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  provider TEXT NOT NULL DEFAULT 'gemini',
  model TEXT NOT NULL DEFAULT 'gemini-3.5-flash-lite',
  base_url TEXT NOT NULL DEFAULT 'https://generativelanguage.googleapis.com',
  api_key_env_var TEXT NOT NULL DEFAULT 'GEMINI_API_KEY',
  updated_at INTEGER NOT NULL
);

-- Seed initial 4 System Template Games
INSERT OR IGNORE INTO arcade_games (id, slug, title, author_name, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at) VALUES ('preset_duck_maze', 'system-duckling-nest-maze', 'Duckling Nest Maze', 'System', 'tile_maze', 'meadow', 'system', 'public', 2, '{"version":1,"id":"preset_duck_maze","title":"Duckling Nest Maze","tagline":"Guide the little duck through sunlit meadow hedges home to its nest","author":"GamePad Studio","createdAt":1740000000000,"seed":24811,"mechanic":"tile_maze","theme":{"bgTop":"#2E7D32","bgBottom":"#1B5E20","accent":"#FACC15","playerColor":"#FDE047","targetColor":"#F59E0B","hazardColor":"#EA580C","gridOpacity":0,"style":"daylight"},"visuals":{"environment":"meadow","playerSprite":"duck","playerSecondaryColor":"#F97316","hazardSprite":"spike","hazardSecondaryColor":"#FEF3C7","targetSprite":"coin","goalSprite":"nest","hazardMode":"enemies"},"abilities":{"nitroBoost":false,"doubleJump":false,"mazeKeys":false,"patrolEnemies":true,"mazeSize":9,"raceDistance":1500},"player":{"shape":"orb","size":18,"speed":320,"lives":3},"physics":{"gravity":0,"drag":0.92,"bounce":0.3,"speedScale":1},"spawner":{"targetRate":1,"hazardRate":1,"hazardSpeed":130,"maxHazards":4,"pattern":"grid"},"scoring":{"targetPoints":100,"streakBonus":25,"winScore":0,"timeLimitSec":0},"controls":{"gestureLabel":"Swipe or Arrows to Maze"},"audio":{"musicProfile":"auto","tempoScale":1,"sfxIntensity":"arcade","audioTier":"procedural"}}', NULL, 0, 0, 1796903297162, 1796903297162);
INSERT OR IGNORE INTO arcade_games (id, slug, title, author_name, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at) VALUES ('preset_turbo_drift', 'system-midnight-street-drift', 'Midnight Street Drift', 'System', 'road_racer', 'city', 'system', 'public', 2, '{"version":1,"id":"preset_turbo_drift","title":"Midnight Street Drift","tagline":"Weave through city highway curves, fire Nitro, and outrun police","author":"GamePad Studio","createdAt":1740000000000,"seed":67209,"mechanic":"road_racer","theme":{"bgTop":"#0B1026","bgBottom":"#1D183B","accent":"#06B6D4","playerColor":"#EF4444","targetColor":"#38BDF8","hazardColor":"#2563EB","gridOpacity":0,"style":"neon"},"visuals":{"environment":"city","playerSprite":"car","playerSecondaryColor":"#F8FAFC","hazardSprite":"police","hazardSecondaryColor":"#F43F5E","targetSprite":"bolt","goalSprite":"flag","hazardMode":"enemies"},"abilities":{"nitroBoost":true,"doubleJump":false,"mazeKeys":false,"patrolEnemies":false,"mazeSize":9,"raceDistance":1800},"player":{"shape":"cube","size":20,"speed":410,"lives":3},"physics":{"gravity":0,"drag":0.94,"bounce":0.4,"speedScale":1.15},"spawner":{"targetRate":1.2,"hazardRate":1.6,"hazardSpeed":280,"maxHazards":9,"pattern":"lanes"},"scoring":{"targetPoints":150,"streakBonus":30,"winScore":0,"timeLimitSec":0},"controls":{"gestureLabel":"Steer + Nitro Boost"},"audio":{"musicProfile":"auto","tempoScale":1,"sfxIntensity":"arcade","audioTier":"procedural"}}', NULL, 0, 0, 1796903298162, 1796903298162);
INSERT OR IGNORE INTO arcade_games (id, slug, title, author_name, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at) VALUES ('preset_parrot_skies', 'system-parrot-sky-escape', 'Parrot Sky Escape', 'System', 'sky_dodge', 'sky', 'system', 'public', 2, '{"version":1,"id":"preset_parrot_skies","title":"Parrot Sky Escape","tagline":"Soar through sunlit clouds dodging swooping golden eagles","author":"GamePad Studio","createdAt":1740000000000,"seed":31804,"mechanic":"sky_dodge","theme":{"bgTop":"#2998E8","bgBottom":"#A6E1FA","accent":"#FACC15","playerColor":"#16C75B","targetColor":"#F59E0B","hazardColor":"#5C3A21","gridOpacity":0,"style":"daylight"},"visuals":{"environment":"sky","playerSprite":"parrot","playerSecondaryColor":"#EF4444","hazardSprite":"eagle","hazardSecondaryColor":"#F8FAFC","targetSprite":"fruit","goalSprite":"feather","hazardMode":"enemies"},"abilities":{"nitroBoost":false,"doubleJump":false,"mazeKeys":false,"patrolEnemies":false,"mazeSize":9,"raceDistance":1500},"player":{"shape":"orb","size":20,"speed":380,"lives":3},"physics":{"gravity":0,"drag":0.92,"bounce":0.4,"speedScale":1},"spawner":{"targetRate":1.3,"hazardRate":1.5,"hazardSpeed":235,"maxHazards":10,"pattern":"waves"},"scoring":{"targetPoints":100,"streakBonus":25,"winScore":2500,"timeLimitSec":0},"controls":{"gestureLabel":"Drag or Arrows to Fly"},"audio":{"musicProfile":"auto","tempoScale":1,"sfxIntensity":"arcade","audioTier":"procedural"}}', NULL, 0, 0, 1796903299162, 1796903299162);
INSERT OR IGNORE INTO arcade_games (id, slug, title, author_name, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at) VALUES ('preset_coral_starfish', 'system-reef-starfish-dash', 'Reef Starfish Dash', 'System', 'sky_dodge', 'ocean', 'system', 'public', 2, '{"version":1,"id":"preset_coral_starfish","title":"Reef Starfish Dash","tagline":"Swim past giant octopuses and collect shimmering golden pearls","author":"GamePad Studio","createdAt":1740000000000,"seed":88312,"mechanic":"sky_dodge","theme":{"bgTop":"#0B5E86","bgBottom":"#05283D","accent":"#38BDF8","playerColor":"#FB923C","targetColor":"#FDE047","hazardColor":"#A855F7","gridOpacity":0,"style":"minimal"},"visuals":{"environment":"ocean","playerSprite":"starfish","playerSecondaryColor":"#FED7AA","hazardSprite":"octopus","hazardSecondaryColor":"#F472B6","targetSprite":"gem","goalSprite":"gem","hazardMode":"enemies"},"abilities":{"nitroBoost":false,"doubleJump":false,"mazeKeys":false,"patrolEnemies":false,"mazeSize":9,"raceDistance":1500},"player":{"shape":"orb","size":19,"speed":360,"lives":3},"physics":{"gravity":0,"drag":0.92,"bounce":0.4,"speedScale":1},"spawner":{"targetRate":1.3,"hazardRate":1.4,"hazardSpeed":215,"maxHazards":9,"pattern":"waves"},"scoring":{"targetPoints":120,"streakBonus":25,"winScore":2500,"timeLimitSec":0},"controls":{"gestureLabel":"Drag or Arrows to Swim"},"audio":{"musicProfile":"auto","tempoScale":1,"sfxIntensity":"arcade","audioTier":"procedural"}}', NULL, 0, 0, 1796903300162, 1796903300162);

-- Seed initial 10 System Modular Assets
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_world_ocean', 'system-ocean-reef', 'world', 'Coral Reef Deep', 'Sunlit turquoise ocean backdrop with deep sea gradient', 'System', 'system', '{"environment":"ocean","bgTop":"#0B5E86","bgBottom":"#05283D","accent":"#38BDF8","gridOpacity":0,"style":"minimal"}', NULL, 1, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_world_meadow', 'system-sunlit-meadow', 'world', 'Sunlit Meadow', 'Lush hedge-garden greens for cozy maze & platformer worlds', 'System', 'system', '{"environment":"meadow","bgTop":"#2E7D32","bgBottom":"#1B5E20","accent":"#FACC15","gridOpacity":0,"style":"daylight"}', NULL, 0, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_world_city', 'system-midnight-highway', 'world', 'Midnight City Neon', 'Twilight synthwave skyline for 2D road racers', 'System', 'system', '{"environment":"city","bgTop":"#0B1026","bgBottom":"#1D183B","accent":"#06B6D4","gridOpacity":0,"style":"neon"}', NULL, 0, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_actor_duck', 'system-hero-duckling', 'actor', 'Golden Duckling', 'Bright yellow meadow duck hero with orange bill', 'System', 'system', '{"role":"hero","sprite":"duck","primaryColor":"#FDE047","secondaryColor":"#F97316"}', NULL, 0, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_actor_starfish', 'system-hero-starfish', 'actor', 'Coral Starfish', 'Vibrant orange ocean starfish scout', 'System', 'system', '{"role":"hero","sprite":"starfish","primaryColor":"#FB923C","secondaryColor":"#FED7AA"}', NULL, 0, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_actor_police', 'system-foe-police', 'actor', 'Interceptor Cruiser', 'Flashing siren highway police rival', 'System', 'system', '{"role":"enemy","sprite":"police","primaryColor":"#2563EB","secondaryColor":"#F43F5E"}', NULL, 0, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_audio_synthwave', 'system-audio-synthwave', 'audio', 'Turbo Outrun 132', 'Punchy midnight synthwave drive at 132 BPM', 'System', 'system', '{"musicProfile":"city_synthwave","tempoScale":1.08,"sfxIntensity":"punchy"}', NULL, 0, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_audio_ocean', 'system-audio-ocean', 'audio', 'Reef Chill 98', 'Relaxed aquatic Rhodes & soft bubbles at 98 BPM', 'System', 'system', '{"musicProfile":"ocean_chill","tempoScale":0.96,"sfxIntensity":"subtle"}', NULL, 0, 1796903277942, 1796903277942);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_rule_freeze_streak', 'system-rule-freeze-streak', 'rule', 'Cryo Streak & Shield', '3× streak freezes enemies + Shield & Freeze power-ups', 'System', 'system', '{"rules":[{"id":"r_freeze","when":"on_streak","threshold":3,"effect":"freeze_hazards","durationSec":4,"cooldownSec":8,"label":"3× Streak → Freeze Foes"},{"id":"r_hit_slow","when":"on_damage","threshold":1,"effect":"slow_mo","durationSec":3,"cooldownSec":7,"label":"When Hit → Slow Motion"}],"powerups":{"enabled":true,"types":["shield","freeze"],"spawnIntervalSec":11,"durationSec":5.5}}', NULL, 0, 1796904866607, 1796904866607);
INSERT OR IGNORE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES ('sys_rule_magnet_rush', 'system-rule-magnet-rush', 'rule', 'Magnet & Turbo Surge', 'Pickups trigger Magnet pull + Near-miss grants Speed Surge', 'System', 'system', '{"rules":[{"id":"r_mag","when":"on_collect","threshold":3,"effect":"magnet_pull","durationSec":5,"cooldownSec":8,"label":"3 Pickups → Magnet Pull"},{"id":"r_miss","when":"on_near_miss","threshold":1,"effect":"speed_surge","durationSec":3.5,"cooldownSec":6,"label":"Near Miss → Speed Surge"}],"powerups":{"enabled":true,"types":["magnet","speed_surge","slow_mo"],"spawnIntervalSec":10,"durationSec":5}}', NULL, 0, 1796904866607, 1796904866607);
