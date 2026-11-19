export {};
declare global {
  interface Window {
    GamePadAnalytics?: { track: (eventName: string, payload?: Record<string, unknown>) => void };
    CrickIQAnalytics?: { track: (eventName: string, payload?: Record<string, unknown>) => void };
    toggleNavDrawer?: () => void;
  }
}
