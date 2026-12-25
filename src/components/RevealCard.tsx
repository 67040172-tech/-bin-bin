import { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import type { VocabItem } from '../data/vocabulary';
import type { WordClue } from '../lib/wordRules';
import { CATEGORY_ART } from '../lib/categoryArt';

interface RevealCardProps {
  item: VocabItem;
  clue: WordClue | null;
  roundIndex: number;
  totalRounds: number;
  wrongAttempts: number;
  hintsUsedThisRound: number;
  onNext: () => void;
}

export function RevealCard({
  item,
  clue,
  roundIndex,
  totalRounds,
  wrongAttempts,
  hintsUsedThisRound,
  onNext,
}: RevealCardProps) {
  const [imgError, setImgError] = useState(false);
  const art = CATEGORY_ART[item.category];
  const isLastRound = roundIndex + 1 >= totalRounds;

  return (
    <div className="animate-reveal-in mt-8 border-t border-[#E4E0D8] pt-8">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex items-center gap-2 text-[#0F5132] font-semibold text-sm">
          <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
          <span>Correct! +10 points</span>
        </div>
        <div className="text-xs text-[#52525B] tabular-nums">
          {wrongAttempts === 0 ? 'First try' : `${wrongAttempts} wrong guess${wrongAttempts > 1 ? 'es' : ''}`}
          {hintsUsedThisRound > 0 ? ` · ${hintsUsedThisRound} hint${hintsUsedThisRound > 1 ? 's' : ''} used` : ''}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        {/* Editorial Bookplate Illustration */}
        <div className="md:col-span-5 flex flex-col">
          <div className="relative flex-1 min-h-[200px] overflow-hidden rounded-lg border border-[#E4E0D8] bg-[#F2EFE8]">
            {!imgError ? (
              <img
                src={art.src}
                alt={`Editorial illustration for ${item.word} (${art.labelEn})`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F2EFE8] to-[#E9E4D8] text-[#0F5132]">
                <BookOpen className="w-9 h-9 mb-2 opacity-75" />
                <p className="font-display text-xl font-semibold text-[#18181B]">{item.word}</p>
                <p className="text-xs text-[#52525B] mt-1">{art.labelEn}</p>
              </div>
            )}
          </div>
          <p className="mt-2 text-xs text-[#52525B] tracking-wide">
            {art.caption} · {art.labelTh}
          </p>
        </div>

        {/* Full Word & Official Thai Translation */}
        <div className="md:col-span-7 flex flex-col justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18181B]">
                {item.word}
              </h2>
              {clue?.phonetic && (
                <span className="font-mono text-sm text-[#52525B]">{clue.phonetic}</span>
              )}
              {clue?.partOfSpeech && (
                <span className="text-sm italic text-[#52525B]">{clue.partOfSpeech}</span>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-[#E4E0D8]">
              <p className="text-xs font-medium text-[#52525B] mb-1">
                คำแปลภาษาไทยอย่างเป็นทางการ · Official Thai Translation
              </p>
              <p className="font-thai text-xl sm:text-2xl font-semibold text-[#0F5132]">
                {item.thai}
              </p>
            </div>

            {clue?.exampleEn && (
              <div className="mt-4 pt-4 border-t border-[#E4E0D8]">
                <p className="text-xs font-medium text-[#52525B] mb-1.5">Example in context</p>
                <p className="text-sm sm:text-base text-[#18181B] leading-relaxed">
                  “{clue.exampleEn}”
                </p>
                {clue.exampleTh && (
                  <p className="font-thai text-sm text-[#52525B] mt-1 leading-relaxed">
                    {clue.exampleTh}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
            >
              <span>{isLastRound ? 'View Final Score' : 'Next Word'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
