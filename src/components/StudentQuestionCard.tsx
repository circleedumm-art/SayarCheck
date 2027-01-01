import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, CheckCircle2, XCircle, ArrowLeft, ArrowRight, Bookmark, Lightbulb } from 'lucide-react';
import {
  type AnswerValue,
  type Question,
  type TestMode,
} from '../types/sayarcheck';
import {
  countWords,
  getCorrectAnswerDisplay,
  gradeQuestion,
  isAudioAnswer,
  isManualReviewQuestion,
  isMatchingAnswer,
} from '../utils/grading';
import {
  PORTAL_STRINGS,
  formatPointsLabel,
  pickText,
  resolveContent,
  type PortalLocale,
} from '../i18n/portalStrings';
import { AudioPlayer } from './AudioPlayer';
import { SpeakingRecorder } from './SpeakingRecorder';
import {
  MatchingInput,
  ReorderingInput,
  TrueFalseNGInput,
  WordBankInput,
} from './InteractiveQuestions';
import { useTheme } from '../context/ThemeContext';
import { toMyanmarDigits } from '../utils/myanmarDigits';

interface StudentQuestionCardProps {
  question: Question;
  number: number;
  totalQuestions: number;
  mode: TestMode;
  locale: PortalLocale;
  shareCode: string;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue | undefined) => void;
  showInstantFeedback: boolean;
  checked: boolean;
  onCheck?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  isFlagged?: boolean;
  onToggleFlag?: () => void;
  isActive?: boolean;
}

export function StudentQuestionCard({
  question,
  number,
  totalQuestions,
  mode,
  locale,
  shareCode,
  value,
  onChange,
  showInstantFeedback,
  checked,
  onCheck,
  onPrev,
  onNext,
  isFlagged = false,
  onToggleFlag,
  isActive = false,
}: StudentQuestionCardProps) {
  const { myanmarNumerals } = useTheme();
  const reducedMotion = useReducedMotion();
  const showMyDigits = myanmarNumerals && locale !== 'en';
  const isManual = isManualReviewQuestion(question.type);
  const result =
    showInstantFeedback && checked && !isManual
      ? gradeQuestion(question, value)
      : null;

  const isQuiz = mode === 'quiz';
  const isExam = mode === 'exam';
  const isMyUI = locale === 'my';

  const cardClass = isQuiz
    ? 'glass-card rounded-3xl border-[#C86D2D]/25 p-5 sm:p-7'
    : isExam
    ? `glass-card-exam rounded-2xl p-5 sm:p-6 ${
        isFlagged
          ? 'ring-2 ring-[#C86D2D]/45 border-[#C86D2D]/50'
          : isActive
          ? 'ring-2 ring-[#6E2430]/35 border-[#6E2430]/40'
          : ''
      }`
    : 'glass-card rounded-3xl border-[#2D6A6E]/20 p-5 sm:p-6';

  const badgeClass = isQuiz
    ? 'rounded-xl bg-[#F6E6D4] text-[#9A4E1A]'
    : isExam
    ? 'rounded-md bg-[#261C21] text-[#F5F1E8]'
    : 'rounded-xl bg-[#DCECEF] text-[#235457] border border-[#2D6A6E]/20';

  const stringVal = typeof value === 'string' ? value : '';
  const arrayVal = Array.isArray(value) ? value : [];

  const promptData = resolveContent(question.prompt, question.promptMy, locale);
  const hintData = resolveContent(question.hint ?? '', question.hintMy, locale);
  const explanationData = resolveContent(
    question.explanation ?? '',
    question.explanationMy,
    locale
  );
  const skillLabel =
    locale === 'both'
      ? `${PORTAL_STRINGS.skills[question.skill].en} · ${PORTAL_STRINGS.skills[question.skill].my}`
      : pickText(PORTAL_STRINGS.skills[question.skill], locale);

  const defaultPlaceholder =
    question.type === 'long_answer'
      ? PORTAL_STRINGS.room.writeResponse
      : PORTAL_STRINGS.room.typeAnswer;

  const placeholderText =
    locale === 'my'
      ? question.placeholderMy?.trim() || defaultPlaceholder.my
      : question.placeholder?.trim() || defaultPlaceholder.en;

  const toggleMulti = (optId: string) => {
    const next = new Set(arrayVal);
    if (next.has(optId)) next.delete(optId);
    else next.add(optId);
    onChange([...next]);
  };

  const renderDropdownSelect = () => (
    <select
      value={stringVal}
      onChange={(e) => onChange(e.target.value)}
      lang={locale === 'my' ? 'my' : 'en'}
      className={`mx-1 inline-block min-h-10 max-w-full rounded-xl border-2 px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-4 ${
        isMyUI ? 'font-my' : ''
      } ${
        isQuiz
          ? 'border-[#C86D2D]/35 bg-[#F6E6D4]/55 text-[#1E2028] focus:border-[#C86D2D] focus:ring-[#C86D2D]/15'
          : isExam
          ? 'border-[#261C21]/30 bg-white text-[#1E2028] focus:border-[#6E2430] focus:ring-[#6E2430]/15'
          : 'border-[#2D6A6E]/35 bg-[#DCECEF]/55 text-[#1E2028] focus:border-[#2D6A6E] focus:ring-[#2D6A6E]/15'
      }`}
    >
      <option value="">{pickText(PORTAL_STRINGS.room.selectPlaceholder, locale)}</option>
      {(question.options ?? []).map((opt) => {
        const optData = resolveContent(opt.text, opt.textMy, locale);
        const label =
          locale === 'both' && optData.secondary
            ? `${optData.primary} — ${optData.secondary}`
            : optData.primary;
        return (
          <option key={opt.id} value={opt.id}>
            {label}
          </option>
        );
      })}
    </select>
  );

  const renderDropdownPrompt = () => {
    const parts = promptData.primary.split('___');
    const secondaryParts = promptData.secondary?.split('___');

    if (parts.length >= 2) {
      return (
        <div className="space-y-1.5">
          <p
            lang={promptData.primaryLang}
            className={`text-base sm:text-[17px] font-medium text-slate-900 ${
              promptData.primaryLang === 'my' ? 'font-my' : 'leading-relaxed'
            }`}
          >
            {parts[0]}
            {renderDropdownSelect()}
            {parts.slice(1).join('___')}
          </p>
          {promptData.secondary && (
            <p lang="my" className="font-my text-sm text-slate-500">
              {secondaryParts && secondaryParts.length >= 2
                ? `${secondaryParts[0]}______${secondaryParts.slice(1).join('___')}`
                : promptData.secondary}
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="space-y-1">
          <p
            lang={promptData.primaryLang}
            className={`text-base sm:text-[17px] font-medium text-slate-900 ${
              promptData.primaryLang === 'my' ? 'font-my' : 'leading-relaxed'
            }`}
          >
            {promptData.primary}
          </p>
          {promptData.secondary && (
            <p lang="my" className="font-my text-sm text-slate-500">
              {promptData.secondary}
            </p>
          )}
        </div>
        {renderDropdownSelect()}
      </div>
    );
  };

  const words = question.type === 'long_answer' ? countWords(stringVal) : 0;
  const underMin =
    question.minWords !== undefined && words > 0 && words < question.minWords;
  const overMax = question.maxWords !== undefined && words > question.maxWords;

  return (
    <div
      id={`student-q-${question.id}`}
      style={{ ['--stagger' as string]: Math.min(number, 6) } as CSSProperties}
      className={`${cardClass} animate-stagger-in scroll-mt-28`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex h-7 min-w-7 items-center justify-center px-2 text-xs font-bold ${badgeClass}`}
          >
            {number}
          </span>
          <span
            lang={isMyUI ? 'my' : 'en'}
            className={`text-[11px] font-semibold text-slate-500 ${
              locale === 'en' ? 'uppercase tracking-wider text-slate-400' : 'font-my'
            }`}
          >
            {skillLabel}
          </span>
          <span className="text-[11px] text-slate-300">•</span>
          <span
            lang={isMyUI ? 'my' : 'en'}
            className={`text-[11px] font-medium text-slate-400 ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            {pickText(PORTAL_STRINGS.room.questionCounter(number, totalQuestions), locale)}
            {showMyDigits && (
              <span lang="my" className="font-my ml-1.5 opacity-75">
                ({toMyanmarDigits(number)}/{toMyanmarDigits(totalQuestions)})
              </span>
            )}
          </span>
          {question.type === 'mcq_multi' && (
            <span
              lang={isMyUI ? 'my' : 'en'}
              className={`text-[11px] font-medium text-slate-500 ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              · {pickText(PORTAL_STRINGS.room.selectAll, locale)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onToggleFlag && (
            <button
              type="button"
              onClick={onToggleFlag}
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                isMyUI ? 'font-my' : ''
              } ${
                isFlagged
                  ? 'border-[#C86D2D]/45 bg-[#F6E6D4] text-[#9A4E1A]'
                  : 'border-[#1E2028]/12 bg-white/75 text-[#575B66] hover:border-[#C86D2D]/35 hover:text-[#9A4E1A]'
              }`}
              title={pickText(
                isFlagged
                  ? PORTAL_STRINGS.room.flagged
                  : PORTAL_STRINGS.room.flagForReview,
                locale
              )}
            >
              <Bookmark
                className={`h-3 w-3 shrink-0 ${isFlagged ? 'fill-current' : ''}`}
              />
              <span className="hidden sm:inline">
                {pickText(
                  isFlagged
                    ? PORTAL_STRINGS.room.flagged
                    : PORTAL_STRINGS.room.flagForReview,
                  locale
                )}
              </span>
            </button>
          )}
          <span
            lang={isMyUI ? 'my' : 'en'}
            className={`text-xs font-semibold text-[#575B66] shrink-0 ${
              isMyUI ? 'font-my' : ''
            }`}
          >
            {formatPointsLabel(question.points, locale)}
          </span>
        </div>
      </div>

      {/* Optional Per-Question Listening Audio */}
      {question.audioUrl && (
        <div className="mb-4">
          <AudioPlayer
            src={question.audioUrl}
            maxPlays={question.maxAudioPlays}
            storageKey={`sayarcheck_audio_${shareCode}_q_${question.id}`}
            locale={locale}
            mode={mode}
            compact
          />
        </div>
      )}

      {/* Optional Question Image */}
      {question.imageUrl?.trim() && (
        <div className="mb-4">
          <img
            src={question.imageUrl.trim()}
            alt="Question illustration"
            className="max-h-72 w-auto max-w-full rounded-xl border border-[var(--sc-border)] object-contain"
          />
        </div>
      )}

      {/* Prompt + Input */}
      {question.type === 'dropdown' ? (
        renderDropdownPrompt()
      ) : (
        <div className="space-y-1.5">
          <p
            lang={promptData.primaryLang}
            className={`text-base sm:text-[17px] text-slate-900 ${
              promptData.primaryLang === 'my' ? 'font-my' : 'leading-relaxed'
            } ${isExam ? 'font-medium' : 'font-semibold'}`}
          >
            {promptData.primary}
          </p>
          {promptData.secondary && (
            <p lang="my" className="font-my text-sm text-slate-500">
              {promptData.secondary}
            </p>
          )}
        </div>
      )}

      {/* Optional Hint */}
      {question.hint?.trim() || question.hintMy?.trim() ? (
        <details className="mt-3 rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface-soft)] px-3.5 py-2 text-xs">
          <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 font-semibold text-[var(--sc-muted)] hover:text-[var(--sc-ink)] [&::-webkit-details-marker]:hidden">
            <Lightbulb className="h-3.5 w-3.5 shrink-0" />
            {locale === 'my' ? 'အရိပ်အမြွက်' : locale === 'both' ? 'Hint · အရိပ်အမြွက်' : 'Hint'}
          </summary>
          <div className="pb-1 pt-1 space-y-1">
            {hintData.primary && (
              <p
                lang={hintData.primaryLang}
                className={`text-[var(--sc-ink)] ${
                  hintData.primaryLang === 'my' ? 'font-my' : ''
                }`}
              >
                {hintData.primary}
              </p>
            )}
            {hintData.secondary && (
              <p lang="my" className="font-my text-[var(--sc-muted)]">
                {hintData.secondary}
              </p>
            )}
          </div>
        </details>
      ) : null}

      {/* Single Choice MCQ */}
      {question.type === 'mcq_single' && (
        <div className="mt-4 grid gap-2.5">
          {(question.options ?? []).map((opt) => {
            const selected = stringVal === opt.id;
            const optData = resolveContent(opt.text, opt.textMy, locale);
            const optionStyle = selected
              ? isQuiz
                ? 'border-[#C86D2D] bg-[#F6E6D4]/85 text-[#1E2028] ring-2 ring-[#C86D2D]/20'
                : isExam
                ? 'border-[#261C21] bg-[#261C21] text-[#F5F1E8]'
                : 'border-[#2D6A6E] bg-[#DCECEF]/85 text-[#1E2028] ring-2 ring-[#2D6A6E]/20'
              : isQuiz
              ? 'border-[#1E2028]/10 bg-white/65 hover:border-[#C86D2D]/40 hover:bg-[#F6E6D4]/45 text-[#1E2028]'
              : isExam
              ? 'border-[#261C21]/18 bg-white/90 hover:border-[#6E2430]/40 hover:bg-[#F5F1E8]/60 text-[#1E2028]'
              : 'border-[#1E2028]/10 bg-white/70 hover:border-[#2D6A6E]/40 hover:bg-[#DCECEF]/40 text-[#1E2028]';

            return (
              <motion.button
                key={opt.id}
                type="button"
                onClick={() => onChange(opt.id)}
                aria-pressed={selected}
                whileTap={reducedMotion ? undefined : { scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 560, damping: 30 }}
                className={`press-bounce w-full min-h-[52px] flex items-center gap-3.5 border-2 px-4 py-3.5 text-left text-sm cursor-pointer ${
                  isQuiz ? 'rounded-2xl font-medium' : isExam ? 'rounded-xl' : 'rounded-xl'
                } ${optionStyle} ${selected && isQuiz ? 'animate-snap-pop' : ''}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    selected
                      ? isExam
                        ? 'border-[#F5F1E8] bg-[#F5F1E8]'
                        : isQuiz
                        ? 'border-[#C86D2D] bg-[#C86D2D]'
                        : 'border-[#2D6A6E] bg-[#2D6A6E]'
                      : 'border-[#1E2028]/25'
                  }`}
                >
                  {selected && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isExam ? 'bg-[#261C21]' : 'bg-white'
                      }`}
                    />
                  )}
                </span>
                <span className="flex-1 min-w-0">
                  <span
                    lang={optData.primaryLang}
                    className={`block ${optData.primaryLang === 'my' ? 'font-my' : ''}`}
                  >
                    {optData.primary}
                  </span>
                  {optData.secondary && (
                    <span
                      lang="my"
                      className={`block font-my text-xs mt-0.5 ${
                        selected && isExam ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {optData.secondary}
                    </span>
                  )}
                </span>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Multi Choice MCQ */}
      {question.type === 'mcq_multi' && (
        <div className="mt-4 grid gap-2.5">
          {(question.options ?? []).map((opt) => {
            const selected = arrayVal.includes(opt.id);
            const optData = resolveContent(opt.text, opt.textMy, locale);
            const optionStyle = selected
              ? isQuiz
                ? 'border-[#C86D2D] bg-[#F6E6D4]/85 text-[#1E2028] ring-2 ring-[#C86D2D]/20'
                : isExam
                ? 'border-[#261C21] bg-[#261C21]/8 text-[#1E2028] ring-1 ring-[#261C21]'
                : 'border-[#2D6A6E] bg-[#DCECEF]/85 text-[#1E2028] ring-2 ring-[#2D6A6E]/20'
              : isQuiz
              ? 'border-[#1E2028]/10 bg-white/65 hover:border-[#C86D2D]/40 text-[#1E2028]'
              : isExam
              ? 'border-[#261C21]/18 bg-white/90 hover:bg-[#F5F1E8]/60 text-[#1E2028]'
              : 'border-[#1E2028]/10 bg-white/70 hover:border-[#2D6A6E]/40 text-[#1E2028]';

            return (
              <motion.button
                key={opt.id}
                type="button"
                onClick={() => toggleMulti(opt.id)}
                aria-pressed={selected}
                whileTap={reducedMotion ? undefined : { scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 560, damping: 30 }}
                className={`press-bounce w-full min-h-[52px] flex items-center gap-3.5 border-2 px-4 py-3.5 text-left text-sm cursor-pointer ${
                  isQuiz ? 'rounded-2xl font-medium' : isExam ? 'rounded-xl' : 'rounded-xl'
                } ${optionStyle} ${selected && isQuiz ? 'animate-snap-pop' : ''}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${
                    selected
                      ? isExam
                        ? 'border-[#261C21] bg-[#261C21] text-[#F5F1E8]'
                        : isQuiz
                        ? 'border-[#C86D2D] bg-[#C86D2D] text-white'
                        : 'border-[#2D6A6E] bg-[#2D6A6E] text-white'
                      : 'border-[#1E2028]/25 text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                <span className="flex-1 min-w-0">
                  <span
                    lang={optData.primaryLang}
                    className={`block ${optData.primaryLang === 'my' ? 'font-my' : ''}`}
                  >
                    {optData.primary}
                  </span>
                  {optData.secondary && (
                    <span lang="my" className="block font-my text-xs mt-0.5 text-slate-500">
                      {optData.secondary}
                    </span>
                  )}
                </span>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Short Answer */}
      {question.type === 'short_answer' && (
        <div className="mt-4">
          <input
            type="text"
            value={stringVal}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholderText}
            lang={isMyUI ? 'my' : 'en'}
            className={`w-full border px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
              isMyUI ? 'font-my' : ''
            } ${
              isQuiz
                ? 'rounded-2xl border-amber-200 bg-amber-50/30 focus:border-amber-500 focus:bg-white focus:ring-amber-200/50'
                : isExam
                ? 'rounded-md border-slate-400 bg-white focus:border-slate-900 focus:ring-slate-300/40'
                : 'rounded-xl border-slate-300 bg-white focus:border-teal-600 focus:ring-teal-200/40'
            }`}
          />
          {locale === 'both' && question.placeholderMy?.trim() && (
            <p lang="my" className="font-my mt-1 text-xs text-slate-400">
              {question.placeholderMy.trim()}
            </p>
          )}
        </div>
      )}

      {/* Long Answer */}
      {question.type === 'long_answer' && (
        <div className="mt-4 space-y-2">
          <textarea
            rows={7}
            value={stringVal}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholderText}
            className={`w-full border px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
              isExam
                ? 'rounded-md border-slate-400 bg-white focus:border-slate-900 focus:ring-slate-300/40'
                : 'rounded-xl border-slate-300 bg-white focus:border-teal-600 focus:ring-teal-200/40'
            }`}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              lang={isMyUI ? 'my' : 'en'}
              className={`font-semibold ${isMyUI ? 'font-my' : ''} ${
                overMax
                  ? 'text-rose-600'
                  : underMin
                  ? 'text-amber-600'
                  : 'text-slate-600'
              }`}
            >
              {isMyUI
                ? `စာလုံးရေ ${words} လုံး`
                : `${words} ${words === 1 ? 'word' : 'words'}`}
            </span>
            {(question.minWords || question.maxWords) && (
              <span
                lang={isMyUI ? 'my' : 'en'}
                className={`text-slate-400 ${isMyUI ? 'font-my' : ''}`}
              >
                {pickText(
                  PORTAL_STRINGS.room.targetWords(question.minWords, question.maxWords),
                  locale
                )}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Phase 2: True / False / Not Given */}
      {question.type === 'true_false_ng' && (
        <TrueFalseNGInput
          value={stringVal}
          onChange={(val) => onChange(val)}
          mode={mode}
          locale={locale}
        />
      )}

      {/* Phase 2: Matching Pairs */}
      {question.type === 'matching' && (
        <MatchingInput
          question={question}
          value={isMatchingAnswer(value) ? value : {}}
          onChange={(val) => onChange(val)}
          mode={mode}
          locale={locale}
        />
      )}

      {/* Phase 2: Reordering */}
      {question.type === 'reordering' && (
        <ReorderingInput
          question={question}
          value={arrayVal}
          onChange={(val) => onChange(val)}
          mode={mode}
          locale={locale}
        />
      )}

      {/* Phase 2: Word Bank */}
      {question.type === 'word_bank' && (
        <WordBankInput
          question={question}
          value={arrayVal}
          onChange={(val) => onChange(val)}
          mode={mode}
          locale={locale}
        />
      )}

      {/* Phase 2: Speaking Audio Response */}
      {question.type === 'audio_response' && (
        <div className="mt-4 space-y-2">
          <SpeakingRecorder
            value={isAudioAnswer(value) ? value : undefined}
            onChange={(val) => onChange(val)}
            prepSeconds={question.prepSeconds ?? 0}
            maxRecordSeconds={question.maxRecordSeconds ?? 60}
            allowReRecord={
              question.allowReRecord !== undefined
                ? question.allowReRecord
                : !isExam
            }
            locale={locale}
            mode={mode}
          />
          <p
            lang={isMyUI ? 'my' : 'en'}
            className={`text-[11px] text-slate-400 ${isMyUI ? 'font-my' : ''}`}
          >
            {pickText(PORTAL_STRINGS.room.pendingReviewNote, locale)}
          </p>
        </div>
      )}

      {/* Optional Explanation (revealed after checking / submitting) */}
      {checked &&
        (question.explanation?.trim() || question.explanationMy?.trim()) && (
          <div className="mt-4 rounded-xl border border-[var(--sc-complement)]/30 bg-[var(--sc-complement-soft)]/50 px-3.5 py-3 text-xs">
            <p className="mb-1 flex items-center gap-1.5 font-bold uppercase tracking-wider text-[var(--sc-complement-ink)]">
              <Lightbulb className="h-3.5 w-3.5" />
              Explanation
            </p>
            {explanationData.primary && (
              <p
                lang={explanationData.primaryLang}
                className={`text-[var(--sc-ink)] ${
                  explanationData.primaryLang === 'my' ? 'font-my' : 'leading-relaxed'
                }`}
              >
                {explanationData.primary}
              </p>
            )}
            {explanationData.secondary && (
              <p lang="my" className="font-my mt-1 text-[var(--sc-muted)]">
                {explanationData.secondary}
              </p>
            )}
          </div>
        )}

      {/* Quiz Instant Feedback */}
      {showInstantFeedback && !isManual && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          {!result ? (
            <button
              type="button"
              onClick={onCheck}
              disabled={
                question.type === 'matching'
                  ? !isMatchingAnswer(value) ||
                    Object.keys(value).length === 0
                  : Array.isArray(value)
                  ? value.every((w) => !w.trim())
                  : !stringVal.trim()
              }
              lang={isMyUI ? 'my' : 'en'}
              className={`press-bounce rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-40 cursor-pointer ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              {pickText(PORTAL_STRINGS.room.checkAnswer, locale)}
            </button>
          ) : result.isCorrect ? (
            <div
              key={`correct-${result.earned}-${number}`}
              lang={isMyUI ? 'my' : 'en'}
              className={`animate-pop-joy inline-flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-700 ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {pickText(PORTAL_STRINGS.room.correctCue(result.earned), locale)}
                {locale === 'both' && (
                  <span lang="my" className="font-my ml-1.5 font-medium text-emerald-600">
                    · {PORTAL_STRINGS.room.correctCue(result.earned).my}
                  </span>
                )}
              </span>
              <span lang="my" className="font-my font-semibold text-emerald-600">
                · အရမ်းတော်တယ်! Brilliant!
              </span>
            </div>
          ) : (
            <div
              key={`wrong-${number}`}
              lang={isMyUI ? 'my' : 'en'}
              className={`animate-shake-soft flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700 ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>{pickText(PORTAL_STRINGS.room.incorrectCue, locale)}</strong>{' '}
                {result.partialDetail && result.earned > 0 && (
                  <span className="mr-1 font-semibold text-amber-700">
                    ({result.partialDetail.correctCount}/{result.partialDetail.totalCount}{' '}
                    → +{result.earned} pts)
                  </span>
                )}
                {pickText(PORTAL_STRINGS.room.correctAnswerLabel, locale)}{' '}
                <span className="font-semibold">{getCorrectAnswerDisplay(question)}</span>
                <span lang="my" className="font-my mt-1 block font-semibold text-rose-600">
                  ဆက်ကြိုးစားပါ! Keep going!
                </span>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Subtle Previous / Next jump links */}
      {(onPrev || onNext) && (
        <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100">
          {onPrev ? (
            <button
              type="button"
              onClick={onPrev}
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {pickText(PORTAL_STRINGS.room.previous, locale)}
            </button>
          ) : (
            <span />
          )}
          {onNext ? (
            <button
              type="button"
              onClick={onNext}
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              {pickText(PORTAL_STRINGS.room.next, locale)}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  );
}
