import { RotateCcw, Trophy } from 'lucide-react';
import type { RoundResult } from '../lib/wordRules';
import { INITIAL_SCORE, MAX_HINTS } from '../lib/wordRules';

interface SessionSummaryProps {
  finalScore: number;
  bestScore: number;
  hintsLeft: number;
  results: RoundResult[];
  onPlayAgain: () => void;
}

export function SessionSummary({
  finalScore,
  bestScore,
  hintsLeft,
  results,
  onPlayAgain,
}: SessionSummaryProps) {
  const hintsUsed = MAX_HINTS - hintsLeft;
  const totalWrong = results.reduce((sum, r) => sum + r.wrongAttempts, 0);
  const firstTryCount = results.filter((r) => r.wrongAttempts === 0).length;
  const isNewBest = finalScore >= bestScore && finalScore > 0;

  return (
    <section className="animate-reveal-in max-w-4xl mx-auto">
      <div className="bg-white border border-[#E4E0D8] rounded-xl p-6 sm:p-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#E4E0D8]">
          <div>
            <p className="text-sm font-medium text-[#52525B] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#0F5132]" />
              <span>Session Complete · 10 Words Mastered</span>
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#18181B] mt-2 text-balance">
              Final Score: <span className="tabular-nums text-[#0F5132]">{finalScore}</span>
            </h1>
            <p className="text-sm text-[#52525B] mt-2 tabular-nums">
              Started at {INITIAL_SCORE} · Best score: {bestScore}
              {isNewBest ? ' (Personal Best)' : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-3 gap-4 py-6 border-b border-[#E4E0D8]">
          <div>
            <p className="text-xs text-[#52525B]">First-try solves</p>
            <p className="font-mono text-2xl font-semibold text-[#18181B] tabular-nums mt-1">
              {firstTryCount}/10
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52525B]">Wrong guesses</p>
            <p className="font-mono text-2xl font-semibold text-[#18181B] tabular-nums mt-1">
              {totalWrong}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52525B]">Hints used</p>
            <p className="font-mono text-2xl font-semibold text-[#18181B] tabular-nums mt-1">
              {hintsUsed}/{MAX_HINTS}
            </p>
          </div>
        </div>

        {/* Word Review Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E0D8] text-xs font-medium text-[#52525B]">
                <th className="py-2.5 pr-4">#</th>
                <th className="py-2.5 pr-4">Word</th>
                <th className="py-2.5 pr-4">คำแปลภาษาไทย</th>
                <th className="py-2.5 pr-4 text-right">Attempts</th>
                <th className="py-2.5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="text-sm divide-y divide-[#EFECE4]">
              {results.map((r, i) => (
                <tr key={r.word}>
                  <td className="py-3 pr-4 font-mono text-xs text-[#52525B] tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-[#18181B]">{r.word}</td>
                  <td className="py-3 pr-4 font-thai text-[#52525B]">{r.thai}</td>
                  <td className="py-3 pr-4 text-right font-mono text-xs text-[#52525B] tabular-nums">
                    {r.wrongAttempts === 0 ? '1st try' : `${r.wrongAttempts + 1} tries`}
                  </td>
                  <td
                    className={`py-3 text-right font-mono text-sm font-semibold tabular-nums ${
                      r.scoreDelta >= 0 ? 'text-[#0F5132]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {r.scoreDelta >= 0 ? `+${r.scoreDelta}` : r.scoreDelta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
