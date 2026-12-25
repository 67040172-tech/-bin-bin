import type { VocabItem } from '../data/vocabulary';

export const INITIAL_SCORE = 100;
export const CORRECT_POINTS = 10;
export const WRONG_PENALTY = 2;
export const HINT_PENALTY = 1;
export const MAX_HINTS = 3;
export const SESSION_SIZE = 10;

export interface WordClue {
  definitionEn: string;
  definitionTh: string;
  partOfSpeech: string;
  phonetic: string;
  exampleEn: string;
  exampleTh: string;
}

export interface RoundResult {
  word: string;
  thai: string;
  wrongAttempts: number;
  hintsUsed: number;
  scoreDelta: number;
}

export interface SavedSession {
  id: string;
  dateIso: string;
  finalScore: number;
  hintsUsed: number;
  totalWrong: number;
  words: string[];
}

export function isAlphaChar(ch: string): boolean {
  return /^[a-zA-Z]$/.test(ch);
}

/**
 * Selects `count` random unique words from the vocabulary dataset using Fisher-Yates shuffle.
 */
export function pickSessionWords(pool: VocabItem[], count = SESSION_SIZE): VocabItem[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

/**
 * Returns initial revealed letter indices following the GWC presentation rules:
 * - 2-letter words: reveal 1 letter so at least 1 blank remains to guess
 * - Short words (<= 5 letters): reveal 2 letters (e.g., A _ K for ASK)
 * - Long words (> 5 letters): reveal 3 letters (e.g., A N _ _ _ R for ANSWER)
 * Non-alphabetic characters (like hyphens in X-ray) are always visible literals.
 */
export function getInitialRevealIndices(word: string): number[] {
  const alphaIndices: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (isAlphaChar(word[i])) {
      alphaIndices.push(i);
    }
  }

  const len = alphaIndices.length;
  if (len <= 1) return [];
  if (len === 2) {
    return [alphaIndices[0]];
  }
  if (len <= 5) {
    // Reveal first and last letter (e.g. A _ K)
    return [alphaIndices[0], alphaIndices[len - 1]];
  }
  // Long word (> 5 letters): reveal first two and last letter (e.g. A N _ _ _ R)
  return [alphaIndices[0], alphaIndices[1], alphaIndices[len - 1]];
}

/**
 * Returns the index of the next hidden alphabetic letter from left to right,
 * or null if all letters are already revealed.
 */
export function getNextHiddenIndex(word: string, revealed: ReadonlySet<number>): number | null {
  for (let i = 0; i < word.length; i++) {
    if (isAlphaChar(word[i]) && !revealed.has(i)) {
      return i;
    }
  }
  return null;
}

/**
 * Counts how many alphabetic blanks remain unrevealed.
 */
export function countHiddenLetters(word: string, revealed: ReadonlySet<number>): number {
  let count = 0;
  for (let i = 0; i < word.length; i++) {
    if (isAlphaChar(word[i]) && !revealed.has(i)) {
      count++;
    }
  }
  return count;
}

/**
 * Normalizes a guess for fair comparison (case-insensitive, trims spaces, collapses hyphens/spaces).
 */
export function normalizeGuess(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z]/g, '');
}

export function isGuessCorrect(guess: string, targetWord: string): boolean {
  const cleanGuess = normalizeGuess(guess);
  const cleanTarget = normalizeGuess(targetWord);
  return cleanGuess.length > 0 && cleanGuess === cleanTarget;
}

export function formatHiddenWordText(word: string, revealed: ReadonlySet<number>): string {
  return word
    .split('')
    .map((ch, idx) => {
      if (!isAlphaChar(ch)) return ch;
      return revealed.has(idx) ? ch.toUpperCase() : '_';
    })
    .join(' ');
}
