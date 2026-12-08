export type AdKind = 'rewarded' | 'interstitial';

export type AdPlacement =
  | 'revive'
  | 'boost'
  | 'shop_coins'
  | 'restart_break';

export type AdOutcome = 'completed' | 'skipped' | 'failed';

export interface AdRequest {
  kind: AdKind;
  placement: AdPlacement;
  title: string;
  rewardLabel?: string;
  durationSeconds: number;
}

export interface AdProvider {
  readonly id: string;
  isAvailable(kind: AdKind): boolean;
  presentAd(request: AdRequest): Promise<AdOutcome>;
}

/**
 * Pluggable simulated adapter for web/sandbox environments.
 * Swap this implementation for Google H5 Games Ads (adBreak), Poki, or CrazyGames
 * by registering an adapter with setAdProvider().
 */
class UiDrivenAdProvider implements AdProvider {
  readonly id = 'simulated_h5';
  private presenter: ((req: AdRequest) => Promise<AdOutcome>) | null = null;

  registerPresenter(fn: ((req: AdRequest) => Promise<AdOutcome>) | null) {
    this.presenter = fn;
  }

  isAvailable(): boolean {
    return true;
  }

  async presentAd(request: AdRequest): Promise<AdOutcome> {
    if (!this.presenter) {
      return 'failed';
    }
    return this.presenter(request);
  }
}

export const defaultSimulatedAdProvider = new UiDrivenAdProvider();

let activeProvider: AdProvider = defaultSimulatedAdProvider;

export function setAdProvider(provider: AdProvider) {
  activeProvider = provider;
}

export function getAdProvider(): AdProvider {
  return activeProvider;
}

export function requestRewardedAd(
  placement: Exclude<AdPlacement, 'restart_break'>,
  title: string,
  rewardLabel: string
): Promise<AdOutcome> {
  return activeProvider.presentAd({
    kind: 'rewarded',
    placement,
    title,
    rewardLabel,
    durationSeconds: 5,
  });
}

export function requestInterstitialAd(): Promise<AdOutcome> {
  return activeProvider.presentAd({
    kind: 'interstitial',
    placement: 'restart_break',
    title: 'Sponsored Arcade Break',
    durationSeconds: 4,
  });
}
