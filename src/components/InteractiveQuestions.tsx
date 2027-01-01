import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Link2, X } from 'lucide-react';
import type { Question, TestMode } from '../types/sayarcheck';
import { shuffleArray } from '../utils/grading';
import {
  PORTAL_STRINGS,
  pickText,
  resolveContent,
  type PortalLocale,
} from '../i18n/portalStrings';

const PAIR_COLORS = [
  'bg-indigo-100 text-indigo-800 border-indigo-300',
  'bg-emerald-100 text-emerald-800 border-emerald-300',
  'bg-amber-100 text-amber-800 border-amber-300',
  'bg-rose-100 text-rose-800 border-rose-300',
  'bg-cyan-100 text-cyan-800 border-cyan-300',
  'bg-violet-100 text-violet-800 border-violet-300',
];

/* -------------------------------------------------------
 * 1. TRUE / FALSE / NOT GIVEN
 * ----------------------------------------------------- */
export function TrueFalseNGInput({
  value,
  onChange,
  mode,
  locale,
}: {
  value: string;
  onChange: (val: string) => void;
  mode: TestMode;
  locale: PortalLocale;
}) {
  const isMyUI = locale === 'my';
  const items = [
    { key: 'true', text: PORTAL_STRINGS.room.tfngTrue },
    { key: 'false', text: PORTAL_STRINGS.room.tfngFalse },
    { key: 'not_given', text: PORTAL_STRINGS.room.tfngNotGiven },
  ];

  return (
    <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {items.map((item) => {
        const selected = value === item.key;
        const activeClass =
          mode === 'quiz'
            ? 'border-[#C86D2D] bg-[#C86D2D] text-white shadow-sm'
            : mode === 'exam'
            ? 'border-[#261C21] bg-[#261C21] text-[#F5F1E8]'
            : 'border-[#2D6A6E] bg-[#2D6A6E] text-white shadow-sm';
        const idleClass =
          mode === 'quiz'
            ? 'border-[#C86D2D]/25 bg-[#F6E6D4]/45 text-[#1E2028] hover:border-[#C86D2D]/60'
            : mode === 'exam'
            ? 'border-[#261C21]/18 bg-white/90 text-[#1E2028] hover:bg-[#F5F1E8]/70'
            : 'border-[#2D6A6E]/20 bg-white/75 text-[#1E2028] hover:border-[#2D6A6E]/55 hover:bg-[#DCECEF]/40';

        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            aria-pressed={selected}
            className={`press-bounce min-h-12 cursor-pointer border-2 px-4 py-3.5 text-center text-sm font-bold ${
              mode === 'quiz' ? 'rounded-2xl' : mode === 'exam' ? 'rounded-md' : 'rounded-xl'
            } ${selected ? `${activeClass} ${mode === 'exam' ? '' : 'animate-snap-pop'}` : idleClass}`}
          >
            <span lang={isMyUI ? 'my' : 'en'} className={`block ${isMyUI ? 'font-my' : ''}`}>
              {pickText(item.text, locale)}
            </span>
            {locale === 'both' && (
              <span
                lang="my"
                className={`block font-my text-[11px] font-medium mt-0.5 ${
                  selected ? 'text-white/85' : 'text-slate-500'
                }`}
              >
                {item.text.my}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------
 * 2. MATCHING PAIRS (Tap-to-pair + dropdown fallback)
 * ----------------------------------------------------- */
export function MatchingInput({
  question,
  value,
  onChange,
  mode,
  locale,
}: {
  question: Question;
  value: Record<string, string>;
  onChange: (val: Record<string, string>) => void;
  mode: TestMode;
  locale: PortalLocale;
}) {
  const pairs = question.pairs ?? [];
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const isMyUI = locale === 'my';

  // Stable deterministic shuffle of right column per question instance
  const rightItems = useMemo(
    () => shuffleArray(pairs.map((p) => ({ id: p.id, text: p.right, textMy: p.rightMy }))),
    [question.id, pairs.length]
  );

  const assignPair = (leftId: string, rightId: string) => {
    const next: Record<string, string> = { ...value };
    // Ensure one-to-one mapping by removing rightId from any other leftId
    for (const [k, v] of Object.entries(next)) {
      if (v === rightId && k !== leftId) delete next[k];
    }
    if (!rightId) {
      delete next[leftId];
    } else {
      next[leftId] = rightId;
    }
    onChange(next);
    setSelectedLeft(null);
  };

  const getPairIndexForLeft = (leftId: string) =>
    pairs.findIndex((p) => p.id === leftId);

  const getLeftIdForRight = (rightId: string) =>
    Object.entries(value).find(([, r]) => r === rightId)?.[0] ?? null;

  return (
    <div className="mt-4 space-y-3">
      <p
        lang={isMyUI ? 'my' : 'en'}
        className={`text-xs text-slate-500 ${isMyUI ? 'font-my' : ''}`}
      >
        {pickText(PORTAL_STRINGS.room.matchingHint, locale)}
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Left column */}
        <div className="space-y-2.5">
          <p
            lang={isMyUI ? 'my' : 'en'}
            className={`text-[11px] font-bold text-slate-500 ${
              locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
            }`}
          >
            {pickText(PORTAL_STRINGS.room.leftColumn, locale)}
          </p>
          {pairs.map((pair, idx) => {
            const matchedRightId = value[pair.id];
            const matchedRight = pairs.find((p) => p.id === matchedRightId);
            const leftText = resolveContent(pair.left, pair.leftMy, locale);
            const colorClass = PAIR_COLORS[idx % PAIR_COLORS.length];
            const isActive = selectedLeft === pair.id;

            return (
              <div
                key={pair.id}
                className={`rounded-xl border p-3 space-y-2 ${
                  isActive
                    ? mode === 'quiz'
                      ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-200'
                      : mode === 'exam'
                      ? 'border-slate-900 bg-slate-100 ring-1 ring-slate-900'
                      : 'border-teal-600 bg-teal-50 ring-2 ring-teal-200'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      setSelectedLeft((prev) => (prev === pair.id ? null : pair.id))
                    }
                    className="press-bounce flex min-h-10 items-start gap-2.5 rounded-lg text-left flex-1 cursor-pointer"
                  >
                    <span
                      className={`inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold ${colorClass}`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      <span
                        lang={leftText.primaryLang}
                        className={leftText.primaryLang === 'my' ? 'font-my' : ''}
                      >
                        {leftText.primary}
                      </span>
                      {leftText.secondary && (
                        <span lang="my" className="block font-my text-xs text-slate-500">
                          {leftText.secondary}
                        </span>
                      )}
                    </span>
                  </button>

                  {matchedRightId && (
                    <button
                      type="button"
                      onClick={() => assignPair(pair.id, '')}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title={pickText(PORTAL_STRINGS.room.unpair, locale)}
                      aria-label={pickText(PORTAL_STRINGS.room.unpair, locale)}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Paired badge or dropdown selector (awesome on phones) */}
                <div className="flex items-center gap-2 pl-8">
                  <Link2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <select
                    value={matchedRightId ?? ''}
                    onChange={(e) => assignPair(pair.id, e.target.value)}
                    lang={isMyUI ? 'my' : 'en'}
                    className={`field-control field-select min-h-10 flex-1 rounded-xl px-3 py-2 text-xs font-medium ${
                      isMyUI ? 'font-my' : ''
                    }`}
                  >
                    <option value="">
                      {pickText(PORTAL_STRINGS.room.selectMatch, locale)}
                    </option>
                    {rightItems.map((r) => {
                      const rText = resolveContent(r.text, r.textMy, locale);
                      return (
                        <option key={r.id} value={r.id}>
                          {rText.primary}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {matchedRight && (
                  <p className="animate-snap-pop pl-8 text-[11px] font-semibold text-emerald-700">
                    ✓ {resolveContent(matchedRight.right, matchedRight.rightMy, locale).primary}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Right column (tap target for pairing) */}
        <div className="space-y-2.5">
          <p
            lang={isMyUI ? 'my' : 'en'}
            className={`text-[11px] font-bold text-slate-500 ${
              locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
            }`}
          >
            {pickText(PORTAL_STRINGS.room.rightColumn, locale)}
          </p>
          {rightItems.map((item) => {
            const ownerLeftId = getLeftIdForRight(item.id);
            const ownerIdx = ownerLeftId ? getPairIndexForLeft(ownerLeftId) : -1;
            const badgeColor =
              ownerIdx >= 0 ? PAIR_COLORS[ownerIdx % PAIR_COLORS.length] : '';
            const rightText = resolveContent(item.text, item.textMy, locale);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (selectedLeft) {
                    assignPair(selectedLeft, item.id);
                  } else if (ownerLeftId) {
                    assignPair(ownerLeftId, '');
                  }
                }}
                aria-pressed={Boolean(selectedLeft || ownerIdx >= 0)}
                className={`press-bounce w-full min-h-[52px] flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-3 text-left text-sm cursor-pointer ${
                  selectedLeft
                    ? 'border-dashed border-[var(--sc-complement)] bg-[var(--sc-complement-soft)]/60'
                    : ownerIdx >= 0
                    ? 'border-[var(--sc-complement)] bg-[var(--sc-complement-soft)] animate-snap-pop'
                    : 'border-slate-200 bg-white hover:border-[var(--sc-complement)]'
                }`}
              >
                <span className="flex-1 min-w-0">
                  <span
                    lang={rightText.primaryLang}
                    className={`block font-medium text-slate-900 ${
                      rightText.primaryLang === 'my' ? 'font-my' : ''
                    }`}
                  >
                    {rightText.primary}
                  </span>
                  {rightText.secondary && (
                    <span lang="my" className="block font-my text-xs text-slate-500">
                      {rightText.secondary}
                    </span>
                  )}
                </span>
                {ownerIdx >= 0 && (
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md border text-[11px] font-bold shrink-0 ${badgeColor}`}
                  >
                    {ownerIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------
 * 3. REORDERING (Drag-and-drop + Up/Down buttons)
 * ----------------------------------------------------- */
export function ReorderingInput({
  question,
  value,
  onChange,
  mode,
  locale,
}: {
  question: Question;
  value: string[];
  onChange: (val: string[]) => void;
  mode: TestMode;
  locale: PortalLocale;
}) {
  const items = question.sequenceItems ?? [];
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const isMyUI = locale === 'my';

  // Ensure initial shuffled sequence if student hasn't interacted yet
  const orderedIds = useMemo(() => {
    if (value.length === items.length) return value;
    const shuffled = shuffleArray(items.map((i) => i.id));
    // Avoid accidentally starting already solved when > 1 item
    if (
      items.length > 1 &&
      shuffled.every((id, idx) => id === items[idx].id)
    ) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    return shuffled;
  }, [value, items]);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= orderedIds.length || from === to) return;
    const next = [...orderedIds];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };

  return (
    <div className="mt-4 space-y-2.5">
      <p
        lang={isMyUI ? 'my' : 'en'}
        className={`text-xs text-slate-500 ${isMyUI ? 'font-my' : ''}`}
      >
        {pickText(PORTAL_STRINGS.room.reorderingHint, locale)}
      </p>

      <div className="space-y-2">
        {orderedIds.map((id, idx) => {
          const item = items.find((i) => i.id === id);
          if (!item) return null;
          const textData = resolveContent(item.text, item.textMy, locale);
          const isDragging = dragIdx === idx;

          return (
            <div
              key={`${id}-${idx}`}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) move(dragIdx, idx);
                setDragIdx(null);
              }}
              onDragEnd={() => setDragIdx(null)}
              className={`spring-card animate-snap-pop flex items-center gap-3 border px-3.5 py-3 select-none ${
                mode === 'quiz'
                  ? 'rounded-2xl border-amber-200 bg-white'
                  : mode === 'exam'
                  ? 'rounded-md border-slate-300 bg-white'
                  : 'rounded-xl border-slate-200 bg-white'
              } ${isDragging ? 'opacity-50 ring-2 ring-indigo-300 scale-[0.99]' : ''}`}
            >
              <GripVertical className="h-4 w-4 text-slate-400 shrink-0 cursor-grab" />
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-600 shrink-0">
                {idx + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p
                  lang={textData.primaryLang}
                  className={`text-sm font-medium text-slate-900 ${
                    textData.primaryLang === 'my' ? 'font-my' : ''
                  }`}
                >
                  {textData.primary}
                </p>
                {textData.secondary && (
                  <p lang="my" className="font-my text-xs text-slate-500">
                    {textData.secondary}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, idx - 1)}
                  title={pickText(PORTAL_STRINGS.room.moveUp, locale)}
                  aria-label={pickText(PORTAL_STRINGS.room.moveUp, locale)}
                  className="press-bounce inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === orderedIds.length - 1}
                  onClick={() => move(idx, idx + 1)}
                  title={pickText(PORTAL_STRINGS.room.moveDown, locale)}
                  aria-label={pickText(PORTAL_STRINGS.room.moveDown, locale)}
                  className="press-bounce inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------
 * 4. WORD BANK (Tap or drag words into ___ blanks)
 * ----------------------------------------------------- */
export function WordBankInput({
  question,
  value,
  onChange,
  mode,
  locale,
}: {
  question: Question;
  value: string[];
  onChange: (val: string[]) => void;
  mode: TestMode;
  locale: PortalLocale;
}) {
  const template = question.sentenceTemplate || question.prompt;
  const parts = template.split(/___+/);
  const blankCount = Math.max(0, parts.length - 1);
  const bank = question.wordBank ?? [];
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const isMyUI = locale === 'my';

  const blanks = useMemo(() => {
    const arr = Array.from({ length: blankCount }, (_, i) => value[i] ?? '');
    return arr;
  }, [value, blankCount]);

  // Available count per word in bank (handles duplicate words cleanly)
  const remainingWords = useMemo(() => {
    const usedCounts: Record<string, number> = {};
    for (const w of blanks) {
      if (w) usedCounts[w] = (usedCounts[w] ?? 0) + 1;
    }
    const list: { word: string; key: string }[] = [];
    const seen: Record<string, number> = {};
    bank.forEach((word, i) => {
      seen[word] = (seen[word] ?? 0) + 1;
      if (usedCounts[word] && usedCounts[word] > 0) {
        usedCounts[word] -= 1;
      } else {
        list.push({ word, key: `${word}-${i}` });
      }
    });
    return list;
  }, [bank, blanks]);

  const placeWordInBlank = (blankIdx: number, word: string) => {
    const next = [...blanks];
    next[blankIdx] = word;
    onChange(next);
    setSelectedWord(null);
  };

  const handleBankWordTap = (word: string) => {
    if (selectedWord === word) {
      setSelectedWord(null);
      return;
    }
    // Convenience: if there's an empty blank, select or auto-fill first empty!
    const firstEmpty = blanks.findIndex((b) => !b);
    if (selectedWord === null && firstEmpty !== -1) {
      placeWordInBlank(firstEmpty, word);
    } else {
      setSelectedWord(word);
    }
  };

  const handleBlankTap = (blankIdx: number) => {
    if (selectedWord) {
      placeWordInBlank(blankIdx, selectedWord);
    } else if (blanks[blankIdx]) {
      // Return word to bank
      const next = [...blanks];
      next[blankIdx] = '';
      onChange(next);
    }
  };

  const chipActive =
    mode === 'quiz'
      ? 'border-amber-500 bg-amber-500 text-white'
      : mode === 'exam'
      ? 'border-slate-900 bg-slate-900 text-white'
      : 'border-teal-600 bg-teal-600 text-white';

  return (
    <div className="mt-4 space-y-4">
      <p
        lang={isMyUI ? 'my' : 'en'}
        className={`text-xs text-slate-500 ${isMyUI ? 'font-my' : ''}`}
      >
        {pickText(PORTAL_STRINGS.room.wordBankHint, locale)}
      </p>

      {/* Sentence with interactive blanks */}
      <div
        className={`p-4 sm:p-5 text-base sm:text-[17px] leading-10 text-slate-900 ${
          mode === 'quiz'
            ? 'rounded-2xl border border-amber-200 bg-amber-50/30'
            : mode === 'exam'
            ? 'rounded-md border border-slate-300 bg-slate-50'
            : 'rounded-xl border border-slate-200 bg-slate-50/70'
        }`}
      >
        {parts.map((part, idx) => (
          <span key={idx}>
            <span>{part}</span>
            {idx < blankCount && (
              <button
                key={`blank-${idx}-${blanks[idx] ?? ''}`}
                type="button"
                onClick={() => handleBlankTap(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const dropped = e.dataTransfer.getData('text/plain');
                  if (dropped) placeWordInBlank(idx, dropped);
                }}
                aria-label={`Blank ${idx + 1}`}
                className={`press-bounce mx-1.5 inline-flex min-h-10 min-w-[92px] items-center justify-center rounded-lg border-2 px-3 py-1.5 text-sm font-bold align-baseline cursor-pointer ${
                  blanks[idx]
                    ? `animate-snap-pop ${
                        mode === 'quiz'
                          ? 'border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200'
                          : mode === 'exam'
                          ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-700'
                          : 'border-teal-500 bg-teal-50 text-teal-900 hover:bg-teal-100'
                      }`
                    : selectedWord
                    ? 'border-dashed border-indigo-500 bg-indigo-50 text-indigo-600'
                    : 'border-dashed border-slate-400 bg-white text-slate-400 hover:border-slate-600'
                }`}
              >
                {blanks[idx] || `${idx + 1}. ${pickText(PORTAL_STRINGS.room.blankEmpty, locale)}`}
              </button>
            )}
          </span>
        ))}
      </div>

      {locale !== 'en' && question.sentenceTemplateMy?.trim() && (
        <p lang="my" className="font-my text-xs text-slate-500">
          {question.sentenceTemplateMy}
        </p>
      )}

      {/* Word Bank */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
        <p
          lang={isMyUI ? 'my' : 'en'}
          className={`text-[11px] font-bold text-slate-500 ${
            locale === 'en' ? 'uppercase tracking-wider' : 'font-my'
          }`}
        >
          {pickText(PORTAL_STRINGS.room.wordBankTitle, locale)}
        </p>
        {remainingWords.length === 0 ? (
          <p
            lang={isMyUI ? 'my' : 'en'}
            className={`text-xs font-medium text-emerald-700 ${isMyUI ? 'font-my' : ''}`}
          >
            {pickText(PORTAL_STRINGS.room.allWordsPlaced, locale)}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {remainingWords.map((item) => {
              const active = selectedWord === item.word;
              return (
                <button
                  key={item.key}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', item.word);
                    setSelectedWord(item.word);
                  }}
                  onClick={() => handleBankWordTap(item.word)}
                  aria-pressed={active}
                  className={`press-bounce min-h-10 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold cursor-pointer shadow-2xs ${
                    active
                      ? `${chipActive} animate-snap-pop`
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-slate-100'
                  }`}
                >
                  {item.word}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
