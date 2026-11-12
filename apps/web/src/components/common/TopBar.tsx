import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';

export interface TopBarProps {
  readonly currentWicketNumber?: number | string;
  readonly streakDays?: number;
  readonly onOpenProfile?: () => void;
  readonly onGoHome?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentWicketNumber = '042',
  streakDays = 14,
  onOpenProfile,
  onGoHome
}) => {
  const { lang, cycleLanguage, t } = useTranslation();

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface-container-lowest/85 backdrop-blur-xl pt-safe shadow-[0_1px_16px_rgba(0,0,0,0.6)]">
      <div className="max-w-md mx-auto h-16 px-margin flex items-center justify-between gap-gutter">
        {/* Brand & Wicket Logo */}
        <button
          onClick={onGoHome}
          className="flex items-center gap-space-sm text-left select-none focus:outline-none"
        >
          <img
            alt="CrickIQ Brand Logo"
            className="h-7 w-auto object-contain"
            src="https://lh3.googleusercontent.com/aida/ALJJyrB_1n2vuhjRphhi1YM0aWqzGAdgnStbd4kRdvuXEnLYuAI05KocmVLm6UKyUIoQLk1nv3MerkutKhWZgN77lnRkvNUpG52-IwB9Pk-mhxW9iSKDwuor_zlbU261c8SvcHfO4tTZaq1rZVwSgr8HwkWDsQ97h4Wqyy6F4jkOpRPn6qmssDLh8YGrk6w1mlpe4_7GrUum0l_5uSDx4wK-ry179kmRpNyTfa6Dk96Hi14"
          />
          <div className="flex flex-col">
            <div className="flex items-center gap-space-xs">
              <span className="font-headline-md text-[18px] tracking-wider uppercase text-primary leading-none">
                {t('brand')}
              </span>
            </div>
            <span className="font-label-sm-mono text-[9px] text-secondary uppercase tracking-widest leading-none mt-0.5">
              {t('dailyWicket')} #{currentWicketNumber}
            </span>
          </div>
        </button>

        {/* Action Controls: Language Toggle, Streak Badge, Profile Avatar */}
        <div className="flex items-center gap-1.5">
          {/* Multi-language cycler */}
          <button
            onClick={cycleLanguage}
            title="Switch Language"
            className="flex items-center gap-1 px-2 py-1 rounded-full bg-surface-container-high hover:bg-surface-bright border border-outline-variant/40 transition-colors text-on-surface select-none active:scale-95"
          >
            <span className="material-symbols-outlined text-[14px] text-primary-container leading-none">
              translate
            </span>
            <span className="font-label-sm-mono text-label-sm-mono font-bold text-primary-fixed uppercase">
              {lang}
            </span>
          </button>

          {/* Glowing Streak pill */}
          <div className="flex items-center gap-space-xs px-2 py-1 rounded-full bg-secondary-container/60 shadow-[0_0_12px_rgba(195,244,0,0.18)]">
            <span
              className="material-symbols-outlined text-primary-container text-body-md leading-none"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              local_fire_department
            </span>
            <span className="font-label-mono text-label-mono text-primary-container font-bold">
              {streakDays}
            </span>
          </div>

          {/* Player Avatar */}
          <button
            onClick={onOpenProfile}
            title={t('profile')}
            className="flex items-center justify-center p-0.5 rounded-full hover:ring-2 hover:ring-primary-container transition-all active:scale-95"
          >
            <img
              alt="Profile"
              className="w-7 h-7 rounded-full object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDcSumkICnVxVVTicc6pZ75zQv0qlPFHbXFf5MQtnj8TLByLVVxpayGkZzp0XZ4Q4cWuKzt12FHdwZxhDQ7bM14UIHy--qCrdMM8jeYOixbQyVHgkE6nClZBWgfpPg2QUbM0IlqZV61uv2v18AA9vGWex2J3uPzfBKmPwbFnN4EbV-yo1KosMBH0zAFz6vpwrTELO-wz3hBZhM6Wcx8AA6Cndrq6Y3BFkYFCqokQRI"
            />
          </button>
        </div>
      </div>
    </header>
  );
};
