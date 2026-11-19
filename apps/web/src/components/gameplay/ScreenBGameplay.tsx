import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import {
  ExtendedPuzzleDTO,
  searchCricketersApi,
  CricketerSearchResult,
  submitGuess,
  concedePuzzleApi
} from '../../services/api';
import { AttemptResponseDTO, ProgressiveHint } from '@crickiq/shared';

export interface ScreenBGameplayProps {
  readonly puzzle: ExtendedPuzzleDTO;
  readonly onGameFinish: (result: AttemptResponseDTO['terminalResult']) => void;
  readonly onBackToHome: () => void;
}

export const ScreenBGameplay: React.FC<ScreenBGameplayProps> = ({
  puzzle,
  onGameFinish,
  onBackToHome
}) => {
  const { t } = useTranslation();

  const [attempts, setAttempts] = useState<Array<{ guess: string; isCorrect: boolean }>>([]);
  const [unlockedHints, setUnlockedHints] = useState<ProgressiveHint[]>(puzzle.revealedHints || []);
  const [query, setQuery] = useState('');
  const [selectedCricketer, setSelectedCricketer] = useState<CricketerSearchResult | null>(null);
  const [suggestions, setSuggestions] = useState<CricketerSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [startTime] = useState<number>(Date.now());
  const [showConcedeModal, setShowConcedeModal] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentBallIndex = attempts.length + 1; // 1 to 6
  const isGameOver = attempts.some((a) => a.isCorrect) || attempts.length >= 6;
  const ballsLeft = Math.max(0, 6 - attempts.length);

  // Debounced search
  useEffect(() => {
    if (!query || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchCricketersApi(query.trim(), 6);
        setSuggestions(results);
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  // Click outside to dismiss dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setSuggestions([]);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSuggestion = (cricketer: CricketerSearchResult) => {
    setSelectedCricketer(cricketer);
    setQuery(cricketer.name);
    setSuggestions([]);
  };

  const handleClearSelection = () => {
    setSelectedCricketer(null);
    setQuery('');
    setSuggestions([]);
  };

  const handleGuessSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const guessName = selectedCricketer?.name || query.trim();
    if (!guessName || isLoading || isGameOver) return;

    setErrorMsg(null);
    setIsLoading(true);

    const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);

    try {
      const response = await submitGuess(puzzle.id, guessName, elapsedSeconds);

      setAttempts((prev) => [
        ...prev,
        { guess: guessName, isCorrect: response.isCorrect }
      ]);
      setQuery('');
      setSelectedCricketer(null);
      setSuggestions([]);

      if (response.unlockedHint) {
        setUnlockedHints((prev) => {
          if (!prev.some((h) => h.order === response.unlockedHint!.order)) {
            return [...prev, response.unlockedHint!];
          }
          return prev;
        });
      }

      if (response.terminalResult) {
        onGameFinish(response.terminalResult);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error submitting guess');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConcede = async () => {
    setIsLoading(true);
    setShowConcedeModal(false);
    const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);

    try {
      const response = await concedePuzzleApi(puzzle.id, elapsedSeconds);
      if (response.terminalResult) {
        onGameFinish(response.terminalResult);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to concede');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col w-full gap-space-md pt-1 select-none animate-fade-in relative pb-8">
      {/* Top Header Actions */}
      <div className="flex items-center justify-between px-1">
        <button
          onClick={onBackToHome}
          className="flex items-center gap-1 text-on-surface-variant hover:text-primary transition-colors font-label-sm-mono text-label-sm-mono uppercase"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Lobby</span>
        </button>

        <span className="font-label-mono text-label-sm-mono text-secondary uppercase tracking-widest font-bold">
          {puzzle.categoryLabel}
        </span>
      </div>

      {/* 1. 6-Ball Delivery Track Header */}
      <section className="bg-surface-container-low/90 backdrop-blur-md rounded-xl p-space-sm shadow-md flex flex-col gap-2 border border-outline-variant/30">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-primary-container animate-pulse" />
            <span className="font-label-mono text-label-mono text-primary uppercase tracking-wider font-bold">
              {t('delivery')} {Math.min(currentBallIndex, 6)} OF 6
            </span>
            <span className="font-label-sm-mono text-label-sm-mono text-secondary">
              ({ballsLeft} {t('balls')} Left)
            </span>
          </div>

          <button
            onClick={() => setShowConcedeModal(true)}
            className="font-label-sm-mono text-label-sm-mono text-outline hover:text-error transition-colors flex items-center gap-1"
          >
            <span>{t('declareConcede')}</span>
            <span className="material-symbols-outlined text-[14px]">flag</span>
          </button>
        </div>

        {/* 6-Ball Delivery Pill Bar */}
        <div className="grid grid-cols-6 gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((ballNum) => {
            const attempt = attempts[ballNum - 1];
            const isCurrent = ballNum === currentBallIndex && !isGameOver;

            let pillStyle = 'bg-surface-container-highest';
            let title = `Ball ${ballNum}: Upcoming`;

            if (attempt) {
              if (attempt.isCorrect) {
                pillStyle = 'bg-secondary-container shadow-[0_0_12px_rgba(255, 194, 28,0.5)] border border-primary-container';
                title = `Ball ${ballNum}: Wicket! (Correct)`;
              } else {
                pillStyle = 'bg-error shadow-[0_0_6px_rgba(255,180,171,0.3)]';
                title = `Ball ${ballNum}: Dot Ball`;
              }
            } else if (isCurrent) {
              pillStyle = 'bg-primary-container shadow-[0_0_10px_rgba(255, 194, 28,0.6)] animate-pulse';
              title = `Ball ${ballNum}: Active`;
            }

            return (
              <div
                key={ballNum}
                className={`h-2.5 rounded-full ${pillStyle} transition-all duration-300`}
                title={title}
              />
            );
          })}
        </div>
      </section>

      {/* 2. Current Intel Unlocked Section */}
      <section className="bg-surface-container-low rounded-xl p-space-sm shadow-md flex flex-col gap-2 relative overflow-hidden border border-outline-variant/30">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-primary">
            <span className="material-symbols-outlined text-primary-container text-body-md">
              tips_and_updates
            </span>
            <h2 className="font-headline-md text-headline-md uppercase tracking-wide">
              {t('cluesUnlocked')}
            </h2>
          </div>
          <span className="font-label-sm-mono text-label-sm-mono text-secondary px-1.5 py-0.5 rounded bg-surface-container font-bold">
            {unlockedHints.length}/5 Vectors
          </span>
        </div>

        {/* Premise Question Card */}
        <div className="px-2.5 py-2 rounded-lg bg-surface-container text-on-surface">
          <p className="font-body-md text-body-md text-primary font-medium leading-snug">
            {puzzle.question}
          </p>
        </div>

        {/* Revealed Hint Rows */}
        <div className="flex flex-col gap-1.5">
          {unlockedHints
            .sort((a, b) => a.order - b.order)
            .map((hint) => (
              <div
                key={hint.order}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-secondary-container/70 text-on-secondary-container border border-secondary/20 animate-slide-up"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-primary-container text-body-md shrink-0">
                    sports_cricket
                  </span>
                  <span className="font-body-md text-body-md text-primary font-medium truncate">
                    {hint.text}
                  </span>
                </div>
                <span className="font-label-sm-mono text-label-sm-mono text-tertiary-fixed font-bold shrink-0 ml-2">
                  CLUE #{hint.order}
                </span>
              </div>
            ))}
        </div>

        {/* Next Clue Locked Teaser */}
        {unlockedHints.length < 5 && !isGameOver && (
          <div className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-surface-container-high/60 text-outline text-label-sm-mono font-label-sm-mono">
            <span className="material-symbols-outlined text-body-sm">lock</span>
            <span>Next clue unlocks on Ball {currentBallIndex + 1}</span>
          </div>
        )}
      </section>

      {/* 3. Guess History (Wordle Matrix) */}
      {attempts.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="font-label-mono text-label-mono text-secondary uppercase tracking-wider">
              Deliveries Bowled
            </span>
            <span className="font-label-sm-mono text-label-sm-mono text-outline">
              Delivery Log
            </span>
          </div>

          {attempts.map((att, idx) => (
            <div
              key={idx}
              className="bg-surface-container-low rounded-xl p-2.5 flex items-center justify-between shadow-sm border border-outline-variant/30"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-on-surface-variant">
                  Ball {idx + 1}.
                </span>
                <span className="font-body-md text-body-md font-bold text-primary">
                  {att.guess}
                </span>
              </div>

              <span
                className={`font-label-sm-mono text-label-sm-mono px-2 py-0.5 rounded uppercase font-bold ${
                  att.isCorrect
                    ? 'bg-secondary-container text-primary-container shadow-[0_0_8px_rgba(255, 194, 28,0.3)]'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                {att.isCorrect ? 'Clean Bowled' : 'Dot Ball'}
              </span>
            </div>
          ))}
        </section>
      )}

      {/* 4. Search Input & Submit Ball */}
      {!isGameOver && (
        <section className="bg-surface-container-low rounded-xl p-space-md shadow-lg flex flex-col gap-space-sm border border-outline-variant/30">
          {errorMsg && (
            <div className="p-2 rounded-lg bg-error-container/60 border border-error text-error text-[12px] font-body flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">error</span>
              {errorMsg}
            </div>
          )}

          {/* Autocomplete Input */}
          <div className="relative w-full" ref={dropdownRef}>
            <div className="flex items-center w-full bg-surface-container-high rounded-xl px-space-md py-3 shadow-inner border border-outline-variant/40 focus-within:border-primary-container transition-colors">
              <span className="material-symbols-outlined text-primary-container mr-space-sm text-[22px]">
                search
              </span>
              <input
                autoComplete="off"
                className="bg-transparent text-primary placeholder-on-surface-variant font-body-lg text-body-lg w-full focus:outline-none"
                placeholder={t('searchPlaceholder')}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedCricketer(null);
                }}
                disabled={isLoading}
              />
              {isSearching && (
                <span className="material-symbols-outlined text-body-md text-primary-container animate-spin ml-2">
                  progress_activity
                </span>
              )}
              {query && !isSearching && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="text-on-surface-variant hover:text-primary transition-colors ml-2"
                >
                  <span className="material-symbols-outlined text-body-md">cancel</span>
                </button>
              )}
            </div>

            {/* Dropdown Suggestions */}
            {suggestions.length > 0 && (
              <div className="absolute bottom-full mb-1 inset-x-0 rounded-xl bg-surface-container-high border border-outline-variant/40 shadow-2xl overflow-hidden z-30 max-h-56 overflow-y-auto backdrop-blur-xl">
                {suggestions.map((cricketer) => (
                  <button
                    key={cricketer.id}
                    type="button"
                    onClick={() => handleSelectSuggestion(cricketer)}
                    className="w-full px-3 py-2.5 text-left hover:bg-surface-bright flex items-center justify-between border-b border-outline-variant/20 last:border-b-0 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary-container text-[20px]">
                        person
                      </span>
                      <div className="flex flex-col">
                        <span className="font-body-md font-bold text-primary">
                          {cricketer.name}
                        </span>
                        <span className="font-label-sm-mono text-[10px] text-on-surface-variant">
                          {cricketer.role}
                        </span>
                      </div>
                    </div>
                    <span className="font-label-sm-mono text-[10px] px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant/30 text-secondary font-bold">
                      {cricketer.country}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected Cricketer Confirmation Card */}
          {selectedCricketer && (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-secondary-container/90 text-left border border-primary-container/30 animate-fade-in">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-title-md leading-none text-primary">sports_cricket</span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title-md text-title-md text-primary font-bold truncate">
                    {selectedCricketer.name}
                  </span>
                  <span className="font-label-sm-mono text-label-sm-mono text-primary-container">
                    {selectedCricketer.country} • {selectedCricketer.role}
                  </span>
                </div>
              </div>
              <span className="material-symbols-outlined text-primary-container text-headline-md">
                check_circle
              </span>
            </div>
          )}

          {/* Dominant Submit Button */}
          <button
            type="button"
            onClick={() => handleGuessSubmit()}
            disabled={(!query.trim() && !selectedCricketer) || isLoading}
            className="w-full py-4 px-space-md rounded-xl bg-primary-container hover:bg-primary-fixed-dim active:scale-[0.98] disabled:opacity-40 transition-all flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(255, 194, 28,0.35)] select-none"
          >
            {isLoading ? (
              <div className="w-5 h-5 rounded-full border-2 border-on-primary-container border-t-transparent animate-spin" />
            ) : (
              <span className="font-headline-md text-headline-md uppercase text-on-primary-container tracking-wider font-extrabold flex items-center gap-1.5">
                <span>{t('submitBall')} {currentBallIndex} ({ballsLeft} LEFT)</span>
                <span className="material-symbols-outlined text-base">track_changes</span>
              </span>
            )}
          </button>
        </section>
      )}

      {/* Declare Innings / Concede Modal */}
      {showConcedeModal && (
        <div className="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-sm flex items-center justify-center p-space-md animate-fade-in">
          <div className="bg-surface-container p-space-lg rounded-xl max-w-sm w-full flex flex-col gap-space-md shadow-2xl border border-outline-variant/40">
            <div className="flex items-center gap-space-sm text-error">
              <span className="material-symbols-outlined text-headline-md">warning</span>
              <h4 className="font-headline-md text-headline-md text-primary uppercase">
                Declare Innings?
              </h4>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Declaring will reveal the mystery cricketer immediately and conclude today's daily match.
            </p>
            <div className="flex items-center gap-space-sm pt-2">
              <button
                onClick={() => setShowConcedeModal(false)}
                className="flex-1 py-2.5 rounded-lg bg-surface-container-high text-on-surface font-label-mono text-label-mono uppercase font-semibold"
              >
                Resume
              </button>
              <button
                onClick={handleConcede}
                className="flex-1 py-2.5 rounded-lg bg-error-container text-on-error-container font-label-mono text-label-mono uppercase font-bold"
              >
                Concede
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
