function svgToImage(svg: string): HTMLImageElement {
  const img = new Image();
  img.src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  return img;
}

function makeFlashSvg(svg: string): string {
  return svg.replace(/fill="[^"]+"/g, 'fill="#FFFFFF"').replace(/stroke="[^"]+"/g, 'stroke="#FFFFFF"');
}

const PLAYER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M56 32 L20 10 L26 24 L10 20 L16 32 L10 44 L26 40 L20 54 Z" fill="#D97706"/>
  <path d="M56 32 L24 16 L30 28 L16 32 L30 36 L24 48 Z" fill="#F59E0B"/>
  <path d="M48 32 L28 24 L32 32 L28 40 Z" fill="#FDE047"/>
  <ellipse cx="36" cy="32" rx="8" ry="4" fill="#38BDF8"/>
  <ellipse cx="38" cy="31" rx="4" ry="1.8" fill="#E0F2FE"/>
</svg>`;

const SWARMER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M54 26 L40 28 L22 10 L28 28 L12 32 L28 36 L22 54 L40 36 L54 38 L44 32 Z" fill="#FB7185"/>
  <path d="M46 32 L26 20 L30 32 L26 44 Z" fill="#BE123C"/>
  <circle cx="36" cy="32" r="4.5" fill="#FDE047"/>
</svg>`;

const BRUTE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <polygon points="54,22 54,42 36,54 14,48 10,32 14,16 36,10" fill="#4338CA"/>
  <polygon points="50,24 50,40 36,48 18,43 16,32 18,21 36,16" fill="#6366F1"/>
  <path d="M54 22 L42 26 L42 38 L54 42 Z" fill="#A5B4FC"/>
  <circle cx="30" cy="32" r="7" fill="#1E1B4B"/>
  <circle cx="30" cy="32" r="4" fill="#C084FC"/>
</svg>`;

const DASHER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M58 28 L28 14 L34 28 L10 32 L34 36 L28 50 L58 36 L44 32 Z" fill="#F59E0B"/>
  <path d="M52 32 L32 22 L36 32 L32 42 Z" fill="#FDE047"/>
  <circle cx="38" cy="32" r="3.5" fill="#FFFBEB"/>
</svg>`;

const BOSS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <polygon points="32,4 40,18 56,12 48,26 60,32 48,38 56,52 40,46 32,60 24,46 8,52 16,38 4,32 16,26 8,12 24,18" fill="#9F1239"/>
  <polygon points="32,12 42,22 52,32 42,42 32,52 22,42 12,32 22,22" fill="#F43F5E"/>
  <circle cx="32" cy="32" r="10" fill="#1F2937"/>
  <circle cx="32" cy="32" r="6" fill="#FDE047"/>
  <circle cx="34" cy="30" r="2" fill="#FFFFFF"/>
</svg>`;

const BLADE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M12 32 A20 20 0 0 1 52 16 A16 16 0 0 0 24 36 Z" fill="#A78BFA"/>
  <path d="M14 32 A18 18 0 0 1 50 18 A15 15 0 0 0 26 34 Z" fill="#F5F3FF"/>
</svg>`;

const GEM_SMALL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <polygon points="16,3 27,16 16,29 5,16" fill="#0284C7"/>
  <polygon points="16,3 27,16 16,16" fill="#38BDF8"/>
  <polygon points="16,6 22,16 16,24 10,16" fill="#BAE6FD"/>
</svg>`;

const GEM_LARGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <polygon points="16,2 28,16 16,30 4,16" fill="#059669"/>
  <polygon points="16,2 28,16 16,16" fill="#34D399"/>
  <polygon points="16,6 22,16 16,24 10,16" fill="#D1FAE5"/>
</svg>`;

export interface HordeSpriteAtlas {
  player: HTMLImageElement;
  swarmer: HTMLImageElement;
  swarmerFlash: HTMLImageElement;
  brute: HTMLImageElement;
  bruteFlash: HTMLImageElement;
  dasher: HTMLImageElement;
  dasherFlash: HTMLImageElement;
  boss: HTMLImageElement;
  bossFlash: HTMLImageElement;
  blade: HTMLImageElement;
  gemSmall: HTMLImageElement;
  gemLarge: HTMLImageElement;
}

let cachedAtlas: HordeSpriteAtlas | null = null;

export function getHordeSprites(): HordeSpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    player: svgToImage(PLAYER_SVG),
    swarmer: svgToImage(SWARMER_SVG),
    swarmerFlash: svgToImage(makeFlashSvg(SWARMER_SVG)),
    brute: svgToImage(BRUTE_SVG),
    bruteFlash: svgToImage(makeFlashSvg(BRUTE_SVG)),
    dasher: svgToImage(DASHER_SVG),
    dasherFlash: svgToImage(makeFlashSvg(DASHER_SVG)),
    boss: svgToImage(BOSS_SVG),
    bossFlash: svgToImage(makeFlashSvg(BOSS_SVG)),
    blade: svgToImage(BLADE_SVG),
    gemSmall: svgToImage(GEM_SMALL_SVG),
    gemLarge: svgToImage(GEM_LARGE_SVG),
  };
  return cachedAtlas;
}
