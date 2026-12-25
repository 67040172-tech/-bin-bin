import { useState, useMemo } from 'react';
import { Search, Trash2, X } from 'lucide-react';
import { VOCABULARY_LIST } from '../data/vocabulary';
import type { SavedSession } from '../lib/wordRules';
import {
  CORRECT_POINTS,
  HINT_PENALTY,
  INITIAL_SCORE,
  MAX_HINTS,
  SESSION_SIZE,
  WRONG_PENALTY,
} from '../lib/wordRules';

export type DrawerType = 'rules' | 'history' | 'bank' | null;

interface DrawersProps {
  active: DrawerType;
  onClose: () => void;
  history: SavedSession[];
  bestScore: number;
  onClearHistory: () => void;
}

export function Drawers({ active, onClose, history, bestScore, onClearHistory }: DrawersProps) {
  const [query, setQuery] = useState('');

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return VOCABULARY_LIST;
    return VOCABULARY_LIST.filter(
      (item) => item.word.toLowerCase().includes(q) || item.thai.toLowerCase().includes(q)
    );
  }, [query]);

  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#18181B]/30 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md h-full bg-[#F7F5F0] border-l border-[#E4E0D8] flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E0D8] bg-white">
          <h2 className="font-display text-xl font-semibold text-[#18181B]">
            {active === 'rules' && 'Game Rules'}
            {active === 'history' && 'Past Sessions'}
            {active === 'bank' && `Word Bank (${VOCABULARY_LIST.length})`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 inline-flex items-center justify-center rounded-md text-[#52525B] hover:text-[#18181B] hover:bg-[#F2EFE8] transition-colors cursor-pointer"
            aria-label="Close panel"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {active === 'rules' && (
            <div className="space-y-6 text-sm leading-relaxed text-[#18181B]">
              <div>
                <h3 className="font-semibold text-[#18181B] mb-2">Session Structure</h3>
                <p className="text-[#52525B] font-thai">
                  แต่ละรอบเกม (1 Session) สุ่มคำศัพท์ {SESSION_SIZE} คำจากคลังคำศัพท์ทั้งหมด {VOCABULARY_LIST.length} คำ โดยไม่ซ้ำกัน
                  และแสดงคำจำกัดความทั้งภาษาอังกฤษและภาษาไทยก่อนทายคำตอบ
                </p>
              </div>

              <div className="border-t border-[#E4E0D8] pt-5">
                <h3 className="font-semibold text-[#18181B] mb-3">Scoring System</h3>
                <dl className="space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#52525B]">Starting Score (คะแนนเริ่มต้น)</dt>
                    <dd className="font-mono font-semibold">{INITIAL_SCORE}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#52525B]">Correct Answer (ตอบถูก)</dt>
                    <dd className="font-mono font-semibold text-[#0F5132]">+{CORRECT_POINTS}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#52525B]">Wrong Answer (ตอบผิด)</dt>
                    <dd className="font-mono font-semibold text-[#B91C1C]">-{WRONG_PENALTY}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#52525B]">Hint “Unveil a Letter” (ใช้ตัวช่วย)</dt>
                    <dd className="font-mono font-semibold text-[#B45309]">-{HINT_PENALTY}</dd>
                  </div>
                </dl>
              </div>

              <div className="border-t border-[#E4E0D8] pt-5">
                <h3 className="font-semibold text-[#18181B] mb-2">Hint Pattern</h3>
                <ul className="space-y-2 text-[#52525B] font-thai">
                  <li>
                    <span className="font-medium text-[#18181B]">คำสั้น (≤ 5 ตัวอักษร):</span> แสดงตัวอักษรใบ้ 2 ตัว (เช่น{' '}
                    <span className="font-mono text-[#18181B]">A _ K</span> สำหรับ ASK)
                  </li>
                  <li>
                    <span className="font-medium text-[#18181B]">คำยาว (&gt; 5 ตัวอักษร):</span> แสดงตัวอักษรใบ้ 3 ตัว (เช่น{' '}
                    <span className="font-mono text-[#18181B]">A N _ _ _ R</span> สำหรับ ANSWER)
                  </li>
                  <li>
                    <span className="font-medium text-[#18181B]">ปุ่ม “Unveil a Letter”:</span> ใช้ได้ {MAX_HINTS} ครั้งต่อชุดเกม
                    เปิดเผยตัวอักษรที่ถูกต้องถัดไปจากซ้ายไปขวา และหัก {HINT_PENALTY} คะแนน
                  </li>
                </ul>
              </div>

              <div className="border-t border-[#E4E0D8] pt-5">
                <h3 className="font-semibold text-[#18181B] mb-2">Post-Answer Reveal</h3>
                <p className="text-[#52525B] font-thai">
                  เมื่อตอบถูกแล้วเท่านั้น ระบบจะเฉลยคำศัพท์ตัวเต็ม พร้อมภาพประกอบประจำหมวดหมู่ ประโยคตัวอย่าง และคำแปลภาษาไทยอย่างเป็นทางการจากชุดข้อมูล
                </p>
              </div>
            </div>
          )}

          {active === 'history' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-[#E4E0D8]">
                <div>
                  <p className="text-xs text-[#52525B]">Personal Best</p>
                  <p className="font-mono text-2xl font-semibold text-[#0F5132] tabular-nums">
                    {bestScore > 0 ? bestScore : '—'}
                  </p>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="inline-flex items-center gap-1.5 text-xs text-[#52525B] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear history</span>
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <p className="text-sm text-[#52525B] py-8 text-center">
                  No completed sessions yet. Finish all 10 words to save your score here.
                </p>
              ) : (
                <div className="divide-y divide-[#E4E0D8]">
                  {history.map((s) => (
                    <div key={s.id} className="py-4">
                      <div className="flex items-baseline justify-between">
                        <span className="font-mono text-lg font-semibold text-[#18181B] tabular-nums">
                          {s.finalScore} pts
                        </span>
                        <span className="text-xs text-[#52525B] tabular-nums">
                          {new Date(s.dateIso).toLocaleDateString('th-TH', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-[#52525B] mt-1 tabular-nums">
                        {s.totalWrong} wrong · {s.hintsUsed} hints used
                      </p>
                      <p className="text-xs text-[#52525B] mt-2 leading-relaxed">
                        {s.words.join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {active === 'bank' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search English or Thai..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E0D8] rounded-md text-[#18181B] placeholder:text-[#71717A] focus:outline-none focus:border-[#0F5132]"
                />
              </div>
              <p className="text-xs text-[#52525B] tabular-nums">
                Showing {filteredWords.length} of {VOCABULARY_LIST.length} words
              </p>
              <div className="divide-y divide-[#E4E0D8]">
                {filteredWords.map((item) => (
                  <div key={item.word} className="py-2.5 flex items-baseline justify-between gap-4">
                    <span className="font-medium text-sm text-[#18181B] shrink-0">{item.word}</span>
                    <span className="font-thai text-xs text-[#52525B] text-right">{item.thai}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
