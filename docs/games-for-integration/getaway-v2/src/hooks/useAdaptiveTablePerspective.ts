import { useEffect } from 'react';

/**
 * Dynamically adapts the 3D casino table perspective and X-axis tilt based on
 * live viewport width (vw), height (vh), and aspect ratio so the felt oval
 * maximizes usable playing space across mobile portrait, mobile landscape,
 * tablets, and desktop widescreens.
 */
export function useAdaptiveTablePerspective(): void {
  useEffect(() => {
    const apply = () => {
      const vw = Math.max(320, window.innerWidth || 1280);
      const vh = Math.max(320, window.innerHeight || 720);
      const aspect = vw / vh;

      // Perspective scales smoothly with viewport width while preserving ~1000px on standard desktops
      const perspectivePx = Math.round(
        Math.max(620, Math.min(1320, vw * 0.72 + vh * 0.12))
      );

      // Tilt stays crisp (~40deg) on desktop widescreens and eases gently on narrow portrait or short landscape screens
      let tiltDeg = 40;
      if (aspect < 0.85) {
        // Portrait phone: shallower tilt preserves vertical table height
        tiltDeg = 28;
      } else if (vw < 768) {
        // Compact mobile landscape
        tiltDeg = vh < 460 ? 31 : 34;
      } else if (vw < 1024) {
        // Tablet / compact laptop
        tiltDeg = 37;
      } else {
        // Desktop baseline (~40deg at 1440px)
        tiltDeg = vh < 640 ? 36 : 40;
      }

      const root = document.documentElement;
      root.style.setProperty('--table-perspective', `${perspectivePx}px`);
      root.style.setProperty('--table-tilt-x', `${tiltDeg}deg`);
    };

    apply();
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      window.removeEventListener('resize', apply);
      window.removeEventListener('orientationchange', apply);
    };
  }, []);
}
