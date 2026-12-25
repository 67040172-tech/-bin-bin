import { useState, useEffect, useCallback, useRef } from 'react';
import {
  AlertCircle,
  Eye,
  Loader2,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VOCABULARY_LIST, type VocabItem } from './data/vocabulary';
import {
  CORRECT_POINTS,
  HINT_PENALTY,
  INITIAL_SCORE,
  MAX_HINTS,
  SESSION_SIZE,
  WRONG_PENALTY,
  countHiddenLetters,
  getInitialRevealIndices,
  getNextHiddenIndex,
  isAlphaChar,
  isGuessCorrect,
  pickSessionWords,
  type RoundResult,
  type SavedSession,
  type WordClue,
} from './lib/wordRules';
import {
  playCompleteSound,
  playCorrectSound,
  playHintSound,
  playWrongSound,
} from './lib/audio';
import { WordTiles } from './components/WordTiles';
import { RevealCard } from './components/RevealCard';
import { SessionSummary } from './components/SessionSummary';
import { Drawers, type DrawerType } from './components/Drawers';

const STORAGE_KEY_HISTORY = 'gwc_session_history_v1';
const STORAGE_KEY_SOUND = 'gwc_sound_enabled_v1';

type GamePhase = 'PLAYING' | 'ROUND_SOLVED' | 'GAME_OVER';

interface FeedbackMessage {
  kind: 'wrong' | 'hint' | 'correct';
  text: string;
}

function loadHistory(): SavedSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(sessions: SavedSession[]) {
  try {
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(sessions.slice(0, 25)));
  } catch {
    // Ignore storage quota issues
  }
}

async function fetchWordClue(item: VocabItem): Promise<WordClue> {
  const res = await fetch('/api/word-clue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      word: item.word,
      thai: item.thai,
      category: item.category,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not load definition.');
  }
  return data as WordClue;
}

export default function App() {
  const [sessionWords, setSessionWords] = useState<VocabItem[]>(() =>
    pickSessionWords(VOCABULARY_LIST, SESSION_SIZE)
  );
  const [roundIndex, setRoundIndex] = useState(0);
  const [phase, setPhase] = useState<GamePhase>('PLAYING');
  const [score, setScore] = useState(INITIAL_SCORE);
  const [hintsLeft, setHintsLeft] = useState(MAX_HINTS);

  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(new Set());
  const [hintedIndices, setHintedIndices] = useState<Set<number>>(new Set());

  const [guess, setGuess] = useState('');
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hintsUsedThisRound, setHintsUsedThisRound] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const [cluesByWord, setCluesByWord] = useState<Record<string, WordClue>>({});
  const [clueLoading, setClueLoading] = useState(false);
  const [clueError, setClueError] = useState<string | null>(null);

  const [activeDrawer, setActiveDrawer] = useState<DrawerType>(null);
  const [history, setHistory] = useState<SavedSession[]>(loadHistory);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SOUND);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const inflightRef = useRef<Set<string>>(new Set());

  const currentItem = sessionWords[roundIndex];
  const currentClue = currentItem ? cluesByWord[currentItem.word.toLowerCase()] ?? null : null;
  const bestScore = history.reduce((max, s) => Math.max(max, s.finalScore), 0);

  const [sessionId, setSessionId] = useState(0);

  // Initialize revealed letters whenever the session or active round changes
  useEffect(() => {
    if (!currentItem) return;
    const initial = getInitialRevealIndices(currentItem.word);
    setRevealedIndices(new Set(initial));
    setHintedIndices(new Set());
    setGuess('');
    setWrongAttempts(0);
    setHintsUsedThisRound(0);
    setFeedback(null);
    setShakeKey(0);
    setPhase('PLAYING');
    setClueError(null);
  }, [sessionId, roundIndex, currentItem]);

  // Load definition for the active word and prefetch the next word
  const ensureClueLoaded = useCallback(
    async (item: VocabItem, isActive: boolean) => {
      const key = item.word.toLowerCase();
      if (cluesByWord[key] || inflightRef.current.has(key)) return;

      inflightRef.current.add(key);
      if (isActive) {
        setClueLoading(true);
        setClueError(null);
      }

      try {
        const clue = await fetchWordClue(item);
        setCluesByWord((prev) => ({ ...prev, [key]: clue }));
      } catch (err) {
        if (isActive) {
          setClueError(
            err instanceof Error ? err.message : 'Unable to fetch definition right now.'
          );
        }
      } finally {
        inflightRef.current.delete(key);
        if (isActive) {
          setClueLoading(false);
        }
      }
    },
    [cluesByWord]
  );

  useEffect(() => {
    if (!currentItem || phase === 'GAME_OVER') return;
    void ensureClueLoaded(currentItem, true);

    const nextItem = sessionWords[roundIndex + 1];
    if (nextItem) {
      void ensureClueLoaded(nextItem, false);
    }
  }, [currentItem, roundIndex, sessionWords, phase, ensureClueLoaded]);

  // Focus input when entering active play on a round
  useEffect(() => {
    if (phase === 'PLAYING' && !activeDrawer && !clueLoading) {
      inputRef.current?.focus();
    }
  }, [phase, roundIndex, activeDrawer, clueLoading]);

  // Toggle sound preference
  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY_SOUND, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Start a completely fresh randomized 10-word session
  const startNewGame = () => {
    setSessionWords(pickSessionWords(VOCABULARY_LIST, SESSION_SIZE));
    setSessionId((id) => id + 1);
    setRoundIndex(0);
    setScore(INITIAL_SCORE);
    setHintsLeft(MAX_HINTS);
    setResults([]);
    setFeedback(null);
    setPhase('PLAYING');
    setActiveDrawer(null);
  };

  // Handle "Unveil a Letter" hint (-1 point, max 3 per session, left-to-right)
  const handleUnveilLetter = () => {
    if (phase !== 'PLAYING' || !currentItem || hintsLeft <= 0) return;

    const nextIdx = getNextHiddenIndex(currentItem.word, revealedIndices);
    if (nextIdx === null) return;

    const updatedRevealed = new Set(revealedIndices);
    updatedRevealed.add(nextIdx);
    const updatedHinted = new Set(hintedIndices);
    updatedHinted.add(nextIdx);

    setRevealedIndices(updatedRevealed);
    setHintedIndices(updatedHinted);
    setHintsLeft((prev) => prev - 1);
    setHintsUsedThisRound((prev) => prev + 1);
    setScore((prev) => prev - HINT_PENALTY);
    setFeedback({
      kind: 'hint',
      text: `Letter “${currentItem.word[nextIdx].toUpperCase()}” unveiled (-${HINT_PENALTY} point)`,
    });
    if (soundEnabled) playHintSound();
    inputRef.current?.focus();
  };

  // Handle submitting a guess
  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (phase !== 'PLAYING' || !currentItem) return;

    const trimmed = guess.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }

    if (isGuessCorrect(trimmed, currentItem.word)) {
      const roundScoreDelta =
        CORRECT_POINTS - wrongAttempts * WRONG_PENALTY - hintsUsedThisRound * HINT_PENALTY;
      setScore((prev) => prev + CORRECT_POINTS);
      setResults((prev) => [
        ...prev,
        {
          word: currentItem.word,
          thai: currentItem.thai,
          wrongAttempts,
          hintsUsed: hintsUsedThisRound,
          scoreDelta: roundScoreDelta,
        },
      ]);
      setFeedback(null);
      setPhase('ROUND_SOLVED');
      if (soundEnabled) playCorrectSound();
    } else {
      setWrongAttempts((prev) => prev + 1);
      setScore((prev) => prev - WRONG_PENALTY);
      setShakeKey((k) => k + 1);
      setFeedback({
        kind: 'wrong',
        text: `Not quite right — try again (-${WRONG_PENALTY} points)`,
      });
      if (soundEnabled) playWrongSound();
      inputRef.current?.select();
    }
  };

  // Advance to next round or finish the 10-word session
  const handleNextRound = useCallback(() => {
    if (roundIndex + 1 >= sessionWords.length) {
      const finishedSession: SavedSession = {
        id: `${Date.now()}`,
        dateIso: new Date().toISOString(),
        finalScore: score,
        hintsUsed: MAX_HINTS - hintsLeft,
        totalWrong: results.reduce((sum, r) => sum + r.wrongAttempts, 0),
        words: sessionWords.map((w) => w.word),
      };
      const updated = [finishedSession, ...history];
      setHistory(updated);
      saveHistory(updated);
      setPhase('GAME_OVER');
      if (soundEnabled) playCompleteSound();
    } else {
      setRoundIndex((prev) => prev + 1);
    }
  }, [roundIndex, sessionWords, score, hintsLeft, results, history, soundEnabled]);

  // Allow pressing Enter to advance cleanly once a round is solved
  useEffect(() => {
    if (phase !== 'ROUND_SOLVED' || activeDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, activeDrawer, handleNextRound]);

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const alphaCount = currentItem
    ? currentItem.word.split('').filter(isAlphaChar).length
    : 0;
  const initialShownCount = currentItem
    ? getInitialRevealIndices(currentItem.word).length
    : 0;
  const hiddenRemaining = currentItem
    ? countHiddenLetters(currentItem.word, revealedIndices)
    : 0;
  const canUseHint = phase === 'PLAYING' && hintsLeft > 0 && hiddenRemaining > 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#18181B]">
      {/* Strict 3-zone Top Bar */}
      <header className="w-full border-b border-[#E4E0D8] bg-[#F7F5F0]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={startNewGame}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#18181B] hover:text-[#0F5132] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            The Gemini Word Challenge
          </button>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#52525B]">
            <button
              type="button"
              onClick={() => setActiveDrawer('rules')}
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Rules
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('history')}
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              History
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('bank')}
              className="hover:text-[#18181B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Word Bank
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={startNewGame}
            className="px-4 py-2 rounded-md bg-[#0F5132] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B3D26] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
          >
            New Game
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        {/* Compact mobile nav links */}
        <div className="flex md:hidden items-center justify-center gap-6 text-sm font-medium text-[#52525B] mb-6">
          <button type="button" onClick={() => setActiveDrawer('rules')} className="hover:text-[#18181B] cursor-pointer">
            Rules
          </button>
          <button type="button" onClick={() => setActiveDrawer('history')} className="hover:text-[#18181B] cursor-pointer">
            History
          </button>
          <button type="button" onClick={() => setActiveDrawer('bank')} className="hover:text-[#18181B] cursor-pointer">
            Word Bank
          </button>
        </div>

        {phase === 'GAME_OVER' ? (
          <SessionSummary
            finalScore={score}
            bestScore={bestScore}
            hintsLeft={hintsLeft}
            results={results}
            onPlayAgain={startNewGame}
          />
        ) : currentItem ? (
          <div className="max-w-4xl mx-auto">
            {/* Clean Unboxed Status Strip (matches GWC output format: Round · Score · Hints Left) */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5 px-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:text-base font-medium text-[#52525B] tabular-nums">
                <span className="font-semibold text-[#18181B]">
                  Round {roundIndex + 1}/{SESSION_SIZE}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Score:{' '}
                  <strong className="font-mono font-semibold text-[#0F5132]">{score}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Hints Left:{' '}
                  <strong className="font-mono font-semibold text-[#18181B]">{hintsLeft}</strong>
                </span>
              </div>

              <button
                type="button"
                onClick={toggleSound}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] hover:text-[#18181B] transition-colors cursor-pointer"
                aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Sound on</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span className="hidden sm:inline">Muted</span>
                  </>
                )}
              </button>
            </div>

            {/* Subtle 10-Round Progress Bar */}
            <div
              className="grid grid-cols-10 gap-1.5 mb-7"
              aria-label={`Progress: round ${roundIndex + 1} of ${SESSION_SIZE}`}
            >
              {Array.from({ length: SESSION_SIZE }).map((_, idx) => {
                const isDone = idx < roundIndex || (idx === roundIndex && phase === 'ROUND_SOLVED');
                const isCurrent = idx === roundIndex && phase === 'PLAYING';
                return (
                  <div
                    key={idx}
                    className={`h-1 rounded-full transition-colors ${
                      isDone
                        ? 'bg-[#0F5132]'
                        : isCurrent
                        ? 'bg-[#0F5132]/40'
                        : 'bg-[#E4E0D8]'
                    }`}
                  />
                );
              })}
            </div>

            {/* Primary Editorial Game Card */}
            <section className="bg-white border border-[#E4E0D8] rounded-xl p-6 sm:p-10">
              {/* Hidden Word Section */}
              <div className="text-center pb-8 border-b border-[#E4E0D8]">
                <p className="text-xs font-medium text-[#52525B] mb-5 tabular-nums">
                  {alphaCount} letters · {initialShownCount} {initialShownCount === 1 ? 'hint' : 'hints'} shown
                  {alphaCount > 5 ? ' (long word)' : ' (short word)'}
                </p>

                <WordTiles
                  word={currentItem.word}
                  revealedIndices={revealedIndices}
                  hintedIndices={hintedIndices}
                  isSolved={phase === 'ROUND_SOLVED'}
                  shakeKey={shakeKey}
                />
              </div>

              {/* Bilingual Definition Section (ALWAYS shown before guessing) */}
              <div className="py-7 space-y-5">
                {clueLoading && !currentClue ? (
                  <div className="space-y-4 py-2" aria-live="polite">
                    <div className="flex items-center gap-2 text-sm text-[#52525B]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#0F5132]" />
                      <span>Preparing English and Thai definitions...</span>
                    </div>
                    <div className="h-4 bg-[#F2EFE8] rounded w-5/6" />
                    <div className="h-4 bg-[#F2EFE8] rounded w-3/4" />
                  </div>
                ) : clueError && !currentClue ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] text-sm text-[#991B1B]">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
                      <span>{clueError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void ensureClueLoaded(currentItem, true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white border border-[#B91C1C]/30 text-[#991B1B] font-medium hover:bg-[#FEE2E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : currentClue ? (
                  <div className="space-y-5">
                    <div>
                      <p className="text-xs font-medium text-[#52525B] mb-1.5">
                        Definition (English)
                      </p>
                      <p className="font-display text-lg sm:text-xl text-[#18181B] leading-relaxed">
                        {currentClue.definitionEn}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#F0ECE3]">
                      <p className="text-xs font-medium text-[#52525B] mb-1.5">
                        Definition (Thai)
                      </p>
                      <p className="font-thai text-base sm:text-lg text-[#3F3F46] leading-relaxed">
                        {currentClue.definitionTh}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Action Controls (active during guessing) */}
              {phase === 'PLAYING' && (
                <div className="pt-2">
                  <form
                    onSubmit={handleSubmitGuess}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                  >
                    <label htmlFor="guess-input" className="sr-only">
                      Enter your guess
                    </label>
                    <input
                      id="guess-input"
                      ref={inputRef}
                      type="text"
                      value={guess}
                      onChange={(e) => setGuess(e.target.value)}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="Enter your guess..."
                      className="flex-1 min-w-0 px-4 py-3 rounded-md bg-[#F7F5F0] border border-[#D4CFC4] text-base font-medium text-[#18181B] placeholder:text-[#71717A] focus:outline-none focus:bg-white focus:border-[#0F5132] focus:ring-2 focus:ring-[#0F5132]/15 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={!guess.trim()}
                      className="px-6 py-3 rounded-md bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
                    >
                      Submit Guess
                    </button>
                  </form>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleUnveilLetter}
                      disabled={!canUseHint}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#D4CFC4] bg-white text-sm font-medium text-[#18181B] hover:border-[#B45309] hover:text-[#92400E] hover:bg-[#FFFBEB] disabled:opacity-45 disabled:hover:border-[#D4CFC4] disabled:hover:text-[#18181B] disabled:hover:bg-white disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Unveil a Letter</span>
                      <span className="font-mono text-xs text-[#52525B] tabular-nums">
                        (-{HINT_PENALTY} · {hintsLeft} left)
                      </span>
                    </button>

                    {feedback && (
                      <p
                        aria-live="polite"
                        className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                          feedback.kind === 'wrong'
                            ? 'text-[#B91C1C]'
                            : feedback.kind === 'hint'
                            ? 'text-[#92400E]'
                            : 'text-[#0F5132]'
                        }`}
                      >
                        {feedback.kind === 'wrong' && <AlertCircle className="w-4 h-4 shrink-0" />}
                        {feedback.kind === 'hint' && <Eye className="w-4 h-4 shrink-0" />}
                        <span>{feedback.text}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Post-Answer Reveal (ONLY rendered when player answers correctly) */}
              {phase === 'ROUND_SOLVED' && (
                <RevealCard
                  item={currentItem}
                  clue={currentClue}
                  roundIndex={roundIndex}
                  totalRounds={SESSION_SIZE}
                  wrongAttempts={wrongAttempts}
                  hintsUsedThisRound={hintsUsedThisRound}
                  onNext={handleNextRound}
                />
              )}
            </section>
          </div>
        ) : null}
      </main>

      <footer className="py-6 text-center text-xs text-[#52525B]">
        The Gemini Word Challenge (GWC) · {VOCABULARY_LIST.length} words in rotation
      </footer>

      <Drawers
        active={activeDrawer}
        onClose={() => setActiveDrawer(null)}
        history={history}
        bestScore={bestScore}
        onClearHistory={handleClearHistory}
      />
    </div>
  );
}
