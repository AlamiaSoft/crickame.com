import React, { useState } from 'react';
import { Check, Crown, ExternalLink, Lock, Palette, ShieldCheck, Sparkles } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import {
  CARD_BACK_STYLES,
  type CardBackStyle,
  type CardClubBillingState,
  TABLE_THEMES,
} from '../hooks/useCardClub';
import type { ClubPlanId, ClubTableTheme } from '../server/clubStore';

interface ThemesAndPassViewProps {
  tableTheme: ClubTableTheme;
  cardBack: CardBackStyle;
  hasClubPass: boolean;
  billing: CardClubBillingState;
  initialFocusPass?: boolean;
  onSelectTheme: (theme: ClubTableTheme) => boolean;
  onSelectCardBack: (style: CardBackStyle) => boolean;
  onStartCheckout: (
    planId: ClubPlanId
  ) => Promise<{ ok: boolean; checkoutUrl?: string; message?: string; stripeConfigured?: boolean }>;
  onTogglePreviewTrial: (planId: ClubPlanId, active: boolean) => Promise<void>;
}

const PASS_PERKS = [
  'Unlimited private Card Clubs & 8-player Bhabi Thulla / Rung Knockout Cups',
  'All luxury casino table felts & gilded foil card back collections',
  'Grid Masters 7-Day Daily Gauntlet archive across GridLock, Prism Pulse & Circuit Run',
  'Unlimited verified custom puzzle publishing in the Grid Masters Creator Studio',
  'Ad-free play across every Card Club table and Grid Masters board',
];

export const ThemesAndPassView: React.FC<ThemesAndPassViewProps> = ({
  tableTheme,
  cardBack,
  hasClubPass,
  billing,
  initialFocusPass = false,
  onSelectTheme,
  onSelectCardBack,
  onStartCheckout,
  onTogglePreviewTrial,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<ClubPlanId>('club_host_annual');
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const handleSubscribeClick = async () => {
    setCheckoutNotice(null);
    const result = await onStartCheckout(selectedPlan);
    if (result.ok && result.checkoutUrl) {
      window.location.assign(result.checkoutUrl);
      return;
    }
    if (result.message) {
      setCheckoutNotice(result.message);
    }
  };

  return (
    <main className="flex-1 min-h-0 overflow-y-auto drawer-scroll px-4 sm:px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Club Host Pass Subscription Panel (featured first when opened via Club Pass CTA) */}
        <section
          className={`rounded-xl border p-5 sm:p-6 space-y-5 ${
            initialFocusPass
              ? 'border-amber-400/50 bg-[#131814]'
              : 'border-amber-200/18 bg-[#101412]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold uppercase tracking-wider">
                <Crown className="w-4 h-4" />
                Club &amp; Master Pass
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 tracking-tight">
                {hasClubPass
                  ? 'Your Club & Master Pass is Active'
                  : 'One Pass for Card Club Tables & Grid Masters Archives'}
              </h1>
              <p className="text-sm text-stone-400">
                Daily play stays free for everyone. Upgrade to unlock private clubs, 8-player
                knockout cups, luxury felt themes, 7-day Grid Masters archives, and unlimited
                custom puzzle publishing.
              </p>

              <ul className="pt-2 space-y-1.5 text-xs sm:text-sm text-stone-200">
                {PASS_PERKS.map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Pricing & Checkout Box */}
            <div className="w-full lg:w-80 shrink-0 rounded-xl border border-stone-800 bg-[#0b0f0d] p-4 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPlan('club_host_monthly')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    selectedPlan === 'club_host_monthly'
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-stone-800 bg-[#101412] hover:border-stone-700'
                  }`}
                >
                  <div className="text-[11px] text-stone-400">Monthly</div>
                  <div className="font-mono-tabular text-base font-bold text-stone-100 mt-0.5">
                    $4.99
                  </div>
                  <div className="text-[10px] text-stone-500">per month</div>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPlan('club_host_annual')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    selectedPlan === 'club_host_annual'
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-stone-800 bg-[#101412] hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-stone-400">Annual</span>
                    <span className="text-emerald-400 font-semibold">-33%</span>
                  </div>
                  <div className="font-mono-tabular text-base font-bold text-stone-100 mt-0.5">
                    $39.99
                  </div>
                  <div className="text-[10px] text-stone-500">per year</div>
                </button>
              </div>

              {hasClubPass ? (
                <div className="space-y-2.5">
                  <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/30 px-3 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {billing.entitlement.mode === 'preview_trial'
                        ? 'Preview Trial active — all Host Pass tables & themes unlocked.'
                        : 'Subscribed via Stripe — all Host Pass benefits unlocked.'}
                    </span>
                  </div>
                  {billing.entitlement.mode === 'preview_trial' && (
                    <button
                      type="button"
                      disabled={billing.loading}
                      onClick={() => onTogglePreviewTrial(selectedPlan, false)}
                      className="w-full h-9 rounded-lg border border-stone-700 hover:bg-stone-800 text-xs font-semibold text-stone-300 transition-colors"
                    >
                      End Preview Trial
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={billing.loading}
                    onClick={handleSubscribeClick}
                    className="w-full h-10 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {billing.loading
                      ? 'Preparing Checkout...'
                      : billing.stripeConfigured
                      ? 'Continue to Stripe Checkout'
                      : 'Subscribe via Stripe'}
                  </button>

                  {!billing.stripeConfigured && (
                    <button
                      type="button"
                      disabled={billing.loading}
                      onClick={() => onTogglePreviewTrial(selectedPlan, true)}
                      className="w-full h-9 rounded-lg border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Try 7-Day Preview Mode
                    </button>
                  )}
                </div>
              )}

              {(checkoutNotice || billing.error) && (
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  {checkoutNotice || billing.error}
                </p>
              )}

              <p className="text-[11px] text-stone-500 leading-relaxed">
                {billing.stripeConfigured
                  ? 'Secure billing powered by Stripe. Cancel any time.'
                  : 'Stripe Checkout runs automatically once STRIPE_SECRET_KEY is added to server environment variables.'}
              </p>
            </div>
          </div>
        </section>

        {/* Table Felt Themes */}
        <section className="space-y-3">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
            <h2 className="font-display text-xl font-semibold text-stone-100 flex items-center gap-2">
              <Palette className="w-4 h-4 text-amber-400" />
              Table Felt &amp; Wood Rail
            </h2>
            <span className="text-xs text-stone-400">
              Applies instantly across Solo, Online &amp; Rung tables
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {TABLE_THEMES.map((item) => {
              const active = tableTheme === item.id;
              const locked = item.premium && !hasClubPass;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (locked) {
                      setCheckoutNotice(
                        `Unlock ${item.name} with the Club Host Pass (or activate Preview Mode above).`
                      );
                      return;
                    }
                    onSelectTheme(item.id);
                  }}
                  className={`text-left rounded-xl border p-3.5 space-y-3 transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-stone-800 bg-[#101412] hover:border-stone-700'
                  }`}
                >
                  {/* Live Felt Swatch Preview */}
                  <div
                    data-table-theme={item.id}
                    className="h-20 rounded-xl p-1.5 wood-rail overflow-hidden"
                  >
                    <div className="w-full h-full rounded-lg casino-felt casino-felt-grain border border-amber-300/30 flex items-center justify-center">
                      <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-amber-100/75">
                        {active ? 'Equipped' : locked ? 'Pass' : 'Preview'}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-stone-100">
                        {item.name}
                      </span>
                      {active ? (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : null}
                    </div>
                    <p className="text-xs text-stone-400 leading-snug">{item.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Card Back Collection */}
        <section className="space-y-3 pb-4">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
            <h2 className="font-display text-xl font-semibold text-stone-100">
              Deck Back Designs
            </h2>
            <span className="text-xs text-stone-400">
              Parametric SVG gilded card backs
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {CARD_BACK_STYLES.map((style) => {
              const active = cardBack === style.id;
              const locked = style.premium && !hasClubPass;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    if (locked) {
                      setCheckoutNotice(
                        `Unlock ${style.name} with the Club Host Pass (or activate Preview Mode above).`
                      );
                      return;
                    }
                    onSelectCardBack(style.id);
                  }}
                  className={`text-left rounded-xl border p-3.5 flex flex-col items-center gap-3 transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-stone-800 bg-[#101412] hover:border-stone-700'
                  }`}
                >
                  <div data-card-back={style.id} className="py-1">
                    <PlayingCard faceDown className="w-20 h-28" />
                  </div>
                  <div className="w-full space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-stone-100 truncate">
                        {style.name}
                      </span>
                      {active ? (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : null}
                    </div>
                    <p className="text-xs text-stone-400 leading-snug">{style.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
};
