import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';

export type NavTab = 'home' | 'play' | 'leaderboard' | 'duels' | 'profile';

export interface BottomNavProps {
  readonly activeTab: NavTab;
  readonly onChangeTab: (tab: NavTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const { t } = useTranslation();

  const tabs: Array<{ id: NavTab; icon: string; label: string }> = [
    { id: 'home', icon: 'home', label: t('navHome') },
    { id: 'play', icon: 'sports_cricket', label: t('navPlay') },
    { id: 'leaderboard', icon: 'trophy', label: t('navLeaderboard') },
    { id: 'duels', icon: 'swords', label: t('navDuels') },
    { id: 'profile', icon: 'account_circle', label: t('navProfile') }
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 pb-safe bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_-4px_24px_rgba(0,0,0,0.7)]">
      <div className="max-w-md mx-auto flex justify-between items-center h-16 px-gutter">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center justify-center min-w-[64px] min-h-[44px] transition-colors select-none ${
                isActive ? 'text-primary-container font-semibold' : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-headline-md leading-none"
                style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
              >
                {tab.icon}
              </span>
              <span className="font-label-sm-mono text-label-sm-mono uppercase tracking-wider mt-0.5">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
