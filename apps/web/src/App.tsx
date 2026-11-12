import React, { useState, useEffect } from 'react';
import { TopBar } from './components/common/TopBar';
import { BottomNav, NavTab } from './components/common/BottomNav';
import { ScreenAHome } from './components/home/ScreenAHome';
import { ScreenBGameplay } from './components/gameplay/ScreenBGameplay';
import { ScreenCResults } from './components/results/ScreenCResults';
import { ScreenDLeaderboard } from './components/leaderboard/ScreenDLeaderboard';
import { ScreenEDuels } from './components/duels/ScreenEDuels';
import { ScreenFProfile } from './components/profile/ScreenFProfile';
import {
  fetchDailyPuzzle,
  fetchPlayerStats,
  ExtendedPuzzleDTO,
  ExtendedPlayerStatsDTO
} from './services/api';
import { TerminalResultDTO } from '@crickiq/shared';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showingResults, setShowingResults] = useState<boolean>(false);

  const [puzzle, setPuzzle] = useState<ExtendedPuzzleDTO | null>(null);
  const [stats, setStats] = useState<ExtendedPlayerStatsDTO | null>(null);
  const [terminalResult, setTerminalResult] = useState<TerminalResultDTO | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load daily puzzle & player telemetry
  const loadInitialData = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [puzzleData, statsData] = await Promise.all([
        fetchDailyPuzzle(),
        fetchPlayerStats()
      ]);

      setPuzzle(puzzleData);
      setStats(statsData);

      // Check if player already finished today's puzzle
      const savedResultKey = `crickiq_result_${puzzleData.id}`;
      const savedResult = localStorage.getItem(savedResultKey);
      if (savedResult) {
        try {
          const parsed = JSON.parse(savedResult);
          setTerminalResult(parsed);
        } catch {
          // Ignore
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to connect to CrickIQ server.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();

    // Check URL query parameters for direct duel invite
    const params = new URLSearchParams(window.location.search);
    if (params.get('duel')) {
      setActiveTab('duels');
    }
  }, []);

  const handleStartGame = () => {
    setIsPlaying(true);
    setShowingResults(false);
    setActiveTab('play');
  };

  const handleGameFinish = (result?: TerminalResultDTO) => {
    if (!result) return;
    setTerminalResult(result);
    setIsPlaying(false);
    setShowingResults(true);

    if (puzzle) {
      localStorage.setItem(`crickiq_result_${puzzle.id}`, JSON.stringify(result));
    }

    // Refresh stats
    fetchPlayerStats().then(setStats).catch(() => {});
  };

  const handleViewResults = () => {
    setShowingResults(true);
    setIsPlaying(false);
  };

  const handleTabChange = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab === 'play') {
      if (terminalResult) {
        setShowingResults(true);
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
        setShowingResults(false);
      }
    } else {
      setIsPlaying(false);
      setShowingResults(false);
    }
  };

  const handleGoHome = () => {
    setActiveTab('home');
    setIsPlaying(false);
    setShowingResults(false);
  };

  const currentWicketNum = puzzle?.scheduledDate?.split('-')[2] ?? '42';
  const currentStreak = stats?.currentStreak ?? (terminalResult?.streak?.current ?? 0);

  return (
    <div className="bg-surface text-on-surface flex flex-col min-h-screen">
      {/* Universal Top Bar */}
      <TopBar
        currentWicketNumber={currentWicketNum}
        streakDays={currentStreak}
        onOpenProfile={() => handleTabChange('profile')}
        onGoHome={handleGoHome}
      />

      {/* Main Container locked to mobile viewport emulation (<480px / 520px) */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 pt-20 pb-24">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
            <div className="w-10 h-10 rounded-full border-3 border-primary border-t-transparent animate-spin" />
            <span className="font-mono text-[12px] uppercase tracking-widest text-secondary font-bold">
              Pitching Today's Wicket...
            </span>
          </div>
        ) : errorMsg ? (
          <div className="p-4 rounded-2xl bg-surface-container-low border border-error/40 text-center flex flex-col items-center gap-3 mt-8">
            <span className="material-symbols-outlined text-[36px] text-error">wifi_off</span>
            <p className="font-body text-[14px] text-on-surface">{errorMsg}</p>
            <button
              onClick={loadInitialData}
              className="px-4 py-2 rounded-xl bg-primary text-surface font-body font-bold text-[13px]"
            >
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {/* Screen B: Gameplay */}
            {isPlaying && puzzle && (
              <ScreenBGameplay
                puzzle={puzzle}
                onGameFinish={handleGameFinish}
                onBackToHome={handleGoHome}
              />
            )}

            {/* Screen C: Results */}
            {showingResults && terminalResult && puzzle && (
              <ScreenCResults
                result={terminalResult}
                puzzle={puzzle}
                onGoHome={handleGoHome}
                onOpenDuels={() => handleTabChange('duels')}
              />
            )}

            {/* Screen A: Home / Daily Wicket */}
            {activeTab === 'home' && !isPlaying && !showingResults && (
              <ScreenAHome
                puzzle={puzzle}
                stats={stats}
                isCompleted={!!terminalResult}
                onStartGame={handleStartGame}
                onViewResults={handleViewResults}
                onOpenLeaderboard={() => handleTabChange('leaderboard')}
                onOpenDuels={() => handleTabChange('duels')}
              />
            )}

            {/* Screen D: Leaderboard & Weekly Blitz */}
            {activeTab === 'leaderboard' && (
              <ScreenDLeaderboard onGoHome={handleGoHome} />
            )}

            {/* Screen E: Duels & Challenges */}
            {activeTab === 'duels' && (
              <ScreenEDuels
                puzzle={puzzle}
                onGoHome={handleGoHome}
              />
            )}

            {/* Screen F: Profile & Career Telemetry */}
            {activeTab === 'profile' && (
              <ScreenFProfile
                stats={stats}
                onStatsUpdated={() => fetchPlayerStats().then(setStats)}
                onGoHome={handleGoHome}
              />
            )}
          </>
        )}
      </main>

      {/* Universal Bottom Navigation */}
      <BottomNav activeTab={activeTab} onChangeTab={handleTabChange} />
    </div>
  );
};

export default App;
