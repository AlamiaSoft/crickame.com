-- Migration 0032: Seed All 8 Canonical World Assets (Unified V1 + Factory V2 StudioWorldSpec)

INSERT INTO arcade_assets (
  id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at
) VALUES
  ('sys_world_ocean', 'system-ocean-reef', 'world', 'Deep Ocean', 'Sunlit coral reef caustics, swirling currents & rising turquoise bubbles', 'GamePad Studio', 'system', '{"environment":"ocean","bgTop":"#0B5E86","bgBottom":"#041C32","accent":"#34D399","gridOpacity":0,"style":"neon","biomeAtmosphere":"bubbles"}', NULL, 1, 1796990000000, 1796990000000),
  ('sys_world_meadow', 'system-sunlit-meadow', 'world', 'Meadow & Pond', 'Sunlit hedges, rolling hills, reflective pond shimmer & drifting pollen', 'GamePad Studio', 'system', '{"environment":"meadow","bgTop":"#1E5B3A","bgBottom":"#0F2E1E","accent":"#FACC15","gridOpacity":0,"style":"daylight","biomeAtmosphere":"default"}', NULL, 1, 1796990000000, 1796990000000),
  ('sys_world_city', 'system-midnight-highway', 'world', 'City Highway', 'Midnight neon skyline, wet rooftop rain & synthwave grid horizon', 'GamePad Studio', 'system', '{"environment":"city","bgTop":"#0B1026","bgBottom":"#1D183B","accent":"#E879F9","gridOpacity":0.25,"style":"neon","biomeAtmosphere":"rain"}', NULL, 1, 1796990000000, 1796990000000),
  ('sys_world_sky', 'system-sunlit-sky', 'world', 'Sunlit Sky', 'Vibrant azure skyways, billowing cloud banks & floating islands', 'GamePad Studio', 'system', '{"environment":"sky","bgTop":"#0B4B8C","bgBottom":"#1672B8","accent":"#FACC15","gridOpacity":0,"style":"daylight","biomeAtmosphere":"default"}', NULL, 0, 1796990000000, 1796990000000),
  ('sys_world_jungle', 'system-tropical-jungle', 'world', 'Tropical Jungle', 'Emerald canopy silhouettes, temple waterfalls & golden fireflies', 'GamePad Studio', 'system', '{"environment":"jungle","bgTop":"#072A2E","bgBottom":"#061A1B","accent":"#FACC15","gridOpacity":0,"style":"neon","biomeAtmosphere":"petals"}', NULL, 0, 1796990000000, 1796990000000),
  ('sys_world_space', 'system-outer-space', 'world', 'Outer Space', 'Deep cosmic nebula clouds, swirling galaxy core, stars & ringed planet', 'GamePad Studio', 'system', '{"environment":"space","bgTop":"#070B1E","bgBottom":"#040612","accent":"#FACC15","gridOpacity":0,"style":"space","biomeAtmosphere":"stars"}', NULL, 0, 1796990000000, 1796990000000),
  ('sys_world_volcano', 'system-volcano-crater', 'world', 'Volcano Crater', 'Molten magma horizon haze, obsidian peaks & rising glowing embers', 'GamePad Studio', 'system', '{"environment":"volcano","bgTop":"#240B1A","bgBottom":"#10050C","accent":"#FDE047","gridOpacity":0,"style":"neon","biomeAtmosphere":"embers"}', NULL, 0, 1796990000000, 1796990000000),
  ('sys_world_desert', 'system-desert-canyon', 'world', 'Desert Canyon', 'Golden sunset dunes, ancient pyramids, warm canyon haze & oasis glow', 'GamePad Studio', 'system', '{"environment":"desert","bgTop":"#451A03","bgBottom":"#1F0C02","accent":"#38BDF8","gridOpacity":0,"style":"pastel","biomeAtmosphere":"default"}', NULL, 0, 1796990000000, 1796990000000)
ON CONFLICT(id) DO UPDATE SET
  slug = excluded.slug,
  name = excluded.name,
  description = excluded.description,
  payload_json = excluded.payload_json,
  updated_at = excluded.updated_at;
