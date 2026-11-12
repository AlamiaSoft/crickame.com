export {};
declare global {
  interface Window {
    CrickIQAnalytics?: { track: (eventName: string, payload?: Record<string, unknown>) => void };
    toggleNavDrawer?: () => void;
  }
}
