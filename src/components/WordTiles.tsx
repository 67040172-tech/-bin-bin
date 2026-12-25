import { isAlphaChar } from '../lib/wordRules';

interface WordTilesProps {
  word: string;
  revealedIndices: ReadonlySet<number>;
  hintedIndices: ReadonlySet<number>;
  isSolved: boolean;
  shakeKey: number;
}

export function WordTiles({
  word,
  revealedIndices,
  hintedIndices,
  isSolved,
  shakeKey,
}: WordTilesProps) {
  const letters = word.split('');

  return (
    <div
      key={shakeKey}
      className={`flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 ${
        shakeKey > 0 && !isSolved ? 'animate-gentle-shake' : ''
      }`}
      aria-label={`Word puzzle with ${letters.filter(isAlphaChar).length} letters`}
    >
      {letters.map((char, idx) => {
        if (!isAlphaChar(char)) {
          return (
            <span
              key={idx}
              className="w-5 flex items-center justify-center font-mono text-2xl sm:text-3xl font-semibold text-[#52525B] select-none"
              aria-hidden="true"
            >
              {char}
            </span>
          );
        }

        const isShown = isSolved || revealedIndices.has(idx);
        const isHinted = !isSolved && hintedIndices.has(idx);

        if (isSolved) {
          return (
            <span
              key={`${idx}-solved`}
              className="animate-tile-pop w-11 h-13 sm:w-13 sm:h-15 flex items-center justify-center rounded-md bg-[#0F5132] text-white font-mono text-2xl sm:text-3xl font-semibold select-none shadow-sm"
            >
              {char.toUpperCase()}
            </span>
          );
        }

        if (isShown && isHinted) {
          return (
            <span
              key={`${idx}-hint`}
              className="animate-tile-pop w-11 h-13 sm:w-13 sm:h-15 flex items-center justify-center rounded-md bg-[#FEF3C7] border border-[#D97706]/50 text-[#92400E] font-mono text-2xl sm:text-3xl font-semibold select-none"
              title="Unveiled hint letter"
            >
              {char.toUpperCase()}
            </span>
          );
        }

        if (isShown) {
          return (
            <span
              key={`${idx}-shown`}
              className="w-11 h-13 sm:w-13 sm:h-15 flex items-center justify-center rounded-md bg-white border border-[#D4CFC4] text-[#18181B] font-mono text-2xl sm:text-3xl font-semibold select-none"
            >
              {char.toUpperCase()}
            </span>
          );
        }

        return (
          <span
            key={`${idx}-blank`}
            className="w-11 h-13 sm:w-13 sm:h-15 flex items-end justify-center pb-2.5 rounded-md bg-[#F2EFE8] border border-dashed border-[#C7C1B5] select-none"
            aria-label="Blank letter"
          >
            <span className="w-5 h-0.5 rounded-full bg-[#A8A295]" />
          </span>
        );
      })}
    </div>
  );
}
