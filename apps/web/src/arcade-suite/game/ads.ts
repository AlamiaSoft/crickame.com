/**
 * Bridge to GAMEPAD.win's First-Party Ad Network Adapter (`src/services/ad-network.ts`)
 */
export {
  type AdCampaign,
  type AdKind,
  type AdPlacement,
  type AdProvider,
  type AdRequest,
  type AdResult,
  defaultGamePadAdAdapter as defaultSimulatedAdProvider,
  GamePadAdNetworkAdapter,
  getAdProvider,
  HOUSE_AD_CAMPAIGNS,
  requestInterstitialAd,
  requestRewardedAd,
  setAdProvider,
} from '../../services/ad-network';
