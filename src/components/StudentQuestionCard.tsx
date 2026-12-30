import { Check, CheckCircle2, XCircle, ArrowLeft, ArrowRight } from 'lucide-react';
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
}: StudentQuestionCardProps) {
  const isManual = isManualReviewQuestion(question.type);
  const result =
    showInstantFeedback && checked && !isManual
      ? gradeQuestion(question, value)
      : null;

  const isQuiz = mode === 'quiz';
  const isExam = mode === 'exam';
  const isMyUI = locale === 'my';

  const cardClass = isQuiz
    ? 'rounded-3xl border-2 border-amber-200/80 bg-white p-5 sm:p-7 shadow-sm'
    : isExam
    ? 'rounded-lg border border-slate-300 bg-white p-5 sm:p-6'
    : 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs';

  const badgeClass = isQuiz
    ? 'rounded-xl bg-amber-100 text-amber-800'
    : isExam
    ? 'rounded bg-slate-900 text-white'
    : 'rounded-lg bg-teal-50 text-teal-800 border border-teal-200';

  const stringVal = typeof value === 'string' ? value : '';
  const arrayVal = Array.isArray(value) ? value : [];

  const promptData = resolveContent(question.prompt, question.promptMy, locale);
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
      className={`mx-1 inline-block max-w-full rounded-lg border px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-4 ${
        isMyUI ? 'font-my' : ''
      } ${
        isQuiz
          ? 'border-amber-300 bg-amber-50 text-slate-900 focus:border-amber-500 focus:ring-amber-200/50'
          : isExam
          ? 'border-slate-400 bg-white text-slate-950 focus:border-slate-900 focus:ring-slate-300/50'
          : 'border-teal-300 bg-teal-50/50 text-slate-900 focus:border-teal-600 focus:ring-teal-200/50'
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
    <div id={`student-q-${question.id}`} className={`${cardClass} scroll-mt-28`}>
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
        <span
          lang={isMyUI ? 'my' : 'en'}
          className={`text-xs font-semibold text-slate-500 shrink-0 ${
            isMyUI ? 'font-my' : ''
          }`}
        >
          {formatPointsLabel(question.points, locale)}
        </span>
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

      {/* Single Choice MCQ */}
      {question.type === 'mcq_single' && (
        <div className="mt-4 grid gap-2.5">
          {(question.options ?? []).map((opt) => {
            const selected = stringVal === opt.id;
            const optData = resolveContent(opt.text, opt.textMy, locale);
            const optionStyle = selected
              ? isQuiz
                ? 'border-amber-500 bg-amber-50 text-slate-900 ring-2 ring-amber-200'
                : isExam
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-teal-600 bg-teal-50 text-slate-900 ring-2 ring-teal-100'
              : isQuiz
              ? 'border-slate-200 bg-slate-50/60 hover:border-amber-300 hover:bg-amber-50/40 text-slate-800'
              : isExam
              ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-900'
              : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/30 text-slate-800';

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange(opt.id)}
                className={`w-full flex items-center gap-3.5 border px-4 py-3 text-left text-sm cursor-pointer ${
                  isQuiz ? 'rounded-2xl font-medium' : isExam ? 'rounded-md' : 'rounded-xl'
                } ${optionStyle}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    selected
                      ? isExam
                        ? 'border-white bg-white'
                        : isQuiz
                        ? 'border-amber-500 bg-amber-500'
                        : 'border-teal-600 bg-teal-600'
                      : 'border-slate-300'
                  }`}
                >
                  {selected && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isExam ? 'bg-slate-900' : 'bg-white'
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
              </button>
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
                ? 'border-amber-500 bg-amber-50 text-slate-900 ring-2 ring-amber-200'
                : isExam
                ? 'border-slate-900 bg-slate-100 text-slate-950 ring-1 ring-slate-900'
                : 'border-teal-600 bg-teal-50 text-slate-900 ring-2 ring-teal-100'
              : isQuiz
              ? 'border-slate-200 bg-slate-50/60 hover:border-amber-300 text-slate-800'
              : isExam
              ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-900'
              : 'border-slate-200 bg-white hover:border-teal-300 text-slate-800';

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleMulti(opt.id)}
                className={`w-full flex items-center gap-3.5 border px-4 py-3 text-left text-sm cursor-pointer ${
                  isQuiz ? 'rounded-2xl font-medium' : isExam ? 'rounded-md' : 'rounded-xl'
                } ${optionStyle}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${
                    selected
                      ? isExam
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : isQuiz
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-300 text-transparent'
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
              </button>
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
              className={`rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-40 cursor-pointer ${
                isMyUI ? 'font-my' : ''
              }`}
            >
              {pickText(PORTAL_STRINGS.room.checkAnswer, locale)}
            </button>
          ) : result.isCorrect ? (
            <div
              lang={isMyUI ? 'my' : 'en'}
              className={`inline-flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-700 ${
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
            </div>
          ) : (
            <div
              lang={isMyUI ? 'my' : 'en'}
              className={`flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700 ${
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
