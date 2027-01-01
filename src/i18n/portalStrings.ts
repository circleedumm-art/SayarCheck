import type { SkillTag, TestMode } from '../types/sayarcheck';

export type PortalLocale = 'en' | 'my' | 'both';

const PORTAL_LANG_KEY = 'sayarcheck_portal_lang_v1';

export function loadPortalLocale(): PortalLocale {
  try {
    const raw = localStorage.getItem(PORTAL_LANG_KEY);
    if (raw === 'en' || raw === 'my' || raw === 'both') return raw;
  } catch {
    // ignore
  }
  return 'en';
}

export function savePortalLocale(locale: PortalLocale): void {
  try {
    localStorage.setItem(PORTAL_LANG_KEY, locale);
  } catch {
    // ignore
  }
}

export interface BilingualText {
  en: string;
  my: string;
}

export const PORTAL_STRINGS = {
  modes: {
    quiz: { en: 'Quiz', my: 'ပဟေဠိ (Quiz)' },
    assessment: { en: 'Assessment', my: 'စွမ်းရည်စစ်ဆေးချက်' },
    exam: { en: 'Exam', my: 'စာမေးပွဲ' },
  } satisfies Record<TestMode, BilingualText>,

  skills: {
    reading: { en: 'Reading', my: 'အဖတ်စွမ်းရည်' },
    listening: { en: 'Listening', my: 'အနားထောင်စွမ်းရည်' },
    grammar: { en: 'Grammar', my: 'သဒ္ဒါ' },
    vocabulary: { en: 'Vocabulary', my: 'ဝေါဟာရ' },
    speaking: { en: 'Speaking', my: 'အပြောစွမ်းရည်' },
    writing: { en: 'Writing', my: 'အရေးစွမ်းရည်' },
  } satisfies Record<SkillTag, BilingualText>,

  codeModal: {
    title: { en: 'Enter a Test Code', my: 'စာမေးပွဲကုဒ် ထည့်ပါ' },
    subtitle: {
      en: 'Type the 6-character code shared by your teacher.',
      my: 'ဆရာ/ဆရာမ ပေးထားသော စာလုံး ၆ လုံးပါ ကုဒ်ကို ရိုက်ထည့်ပါ။',
    },
    placeholder: { en: 'e.g. TRV101', my: 'ဥပမာ TRV101' },
    openButton: { en: 'Open Student Portal', my: 'စာမေးပွဲစာမျက်နှာ ဖွင့်မည်' },
    close: { en: 'Close', my: 'ပိတ်မည်' },
  },

  join: {
    timeLimit: { en: 'min limit', my: 'မိနစ် အချိန်ကန့်သတ်ချက်' },
    approxTime: { en: 'min', my: 'မိနစ်ခန့်' },
    questions: { en: 'questions', my: 'ပုစ္ဆာ' },
    points: { en: 'points', my: 'မှတ်' },
    draftFound: {
      en: 'We found your saved progress! Press Start to resume where you left off.',
      my: 'သင်သိမ်းထားသော အဖြေဟောင်းကို တွေ့ရှိပါသည်။ ဆက်လက်ဖြေဆိုရန် စတင်မည်ကို နှိပ်ပါ။',
    },
    nameLabel: { en: 'Your Full Name *', my: 'သင့်အမည်အပြည့်အစုံ *' },
    namePlaceholder: { en: 'Enter your name...', my: 'သင့်အမည်ကို ရိုက်ထည့်ပါ...' },
    refLabel: {
      en: 'Student Code / Email (optional)',
      my: 'ကျောင်းသားကုဒ် / အီးမေးလ် (ထည့်လိုက ထည့်ပါ)',
    },
    refPlaceholder: {
      en: 'e.g. SL-204 or email@school.edu',
      my: 'ဥပမာ SL-204 သို့မဟုတ် email@school.edu',
    },
    startQuiz: { en: 'Start Quiz', my: 'ပဟေဠိ စတင်ဖြေဆိုမည်' },
    startAssessment: { en: 'Start Assessment', my: 'စစ်ဆေးချက် စတင်ဖြေဆိုမည်' },
    startExam: { en: 'Start Exam', my: 'စာမေးပွဲ စတင်ဖြေဆိုမည်' },
    resumeTest: { en: 'Resume Test', my: 'ဆက်လက်ဖြေဆိုမည်' },
    examRule: {
      en: 'Your progress saves automatically in this browser. The exam submits automatically when the timer ends.',
      my: 'သင့်အဖြေများကို ဤဘရောက်ဇာတွင် အလိုအလျောက် သိမ်းဆည်းပေးပါမည်။ အချိန်ပြည့်ပါက စာမေးပွဲကို အလိုအလျောက် တင်သွင်းပါမည်။',
    },
    previewBanner: {
      en: 'Teacher Preview Mode — responses will not be saved to submissions.',
      my: 'ဆရာ/ဆရာမ အစမ်းကြည့်ရှုမှု — အဖြေများကို သိမ်းဆည်းမည် မဟုတ်ပါ။',
    },
    examRulesTitle: {
      en: 'Exam Rules & Focus Mode',
      my: 'စာမေးပွဲ စည်းကမ်းများနှင့် အာရုံစူးစိုက်မှုစနစ်',
    },
    examRuleFullscreen: {
      en: 'This exam runs in fullscreen mode. Exiting fullscreen will be logged.',
      my: 'ဤစာမေးပွဲကို မျက်နှာပြင်အပြည့် (Fullscreen) ဖြင့် ဖြေဆိုရပါမည်။ ထွက်ပါက မှတ်တမ်းတင်ပါမည်။',
    },
    examRuleTabSwitch: (max: number): BilingualText => ({
      en: `Switching tabs or leaving this window is monitored (warning after ${max} switches).`,
      my: `တက်ဘ်ပြောင်းခြင်း သို့မဟုတ် ဝင်းဒိုးမှထွက်ခြင်းကို စောင့်ကြည့်နေပါမည် (${max} ကြိမ်ကျော်ပါက သတိပေးပါမည်)။`,
    }),
    examRuleCopyPaste: {
      en: 'Copy, cut, paste, and right-click are disabled inside the exam room.',
      my: 'စာမေးပွဲခန်းအတွင်း ကူးယူခြင်း၊ ကူးထည့်ခြင်းနှင့် Right-click နှိပ်ခြင်းတို့ကို ပိတ်ထားပါသည်။',
    },
    examRuleShuffle: {
      en: 'Answer options are shuffled uniquely for your attempt.',
      my: 'အဖြေရွေးချယ်စရာများကို သင့်အတွက် သီးသန့် အစီအစဉ်လဲလှယ်ထားပါသည်။',
    },
    examRuleAcknowledge: {
      en: 'I understand the exam rules and agree to stay on this tab until I submit.',
      my: 'စာမေးပွဲစည်းကမ်းများကို နားလည်ပြီး တင်သွင်းချိန်အထိ ဤစာမျက်နှာတွင်သာ ဆက်ရှိနေရန် သဘောတူပါသည်။',
    },
    enterFullscreenStart: {
      en: 'Enter Fullscreen & Start Exam',
      my: 'မျက်နှာပြင်အပြည့်ဖွင့်၍ စာမေးပွဲစတင်မည်',
    },
  },

  room: {
    questionCounter: (current: number, total: number): BilingualText => ({
      en: `Question ${current} of ${total}`,
      my: `မေးခွန်း ${current} / ${total}`,
    }),
    answeredProgress: (done: number, total: number): BilingualText => ({
      en: `${done}/${total} answered`,
      my: `${total} ပုစ္ဆာတွင် ${done} ပုစ္ဆာ ဖြေပြီး`,
    }),
    completePct: (pct: number): BilingualText => ({
      en: `${pct}% complete`,
      my: `${pct}% ပြီးစီးပါပြီ`,
    }),
    saved: { en: 'Saved', my: 'သိမ်းဆည်းပြီး' },
    timeLeft: { en: 'Time left', my: 'ကျန်အချိန်' },
    readingPassage: { en: 'Reading Passage', my: 'ဖတ်ရှုရန် စာပိုဒ်' },
    splitView: { en: 'Split view', my: 'ဘေးချင်းယှဉ် ကြည့်ရန်' },
    stackedView: { en: 'Stacked view', my: 'အပေါ်အောက် စီကြည့်ရန်' },
    switchToSplitView: {
      en: 'Switch to side-by-side reading view',
      my: 'ဘေးချင်းယှဉ် ဖတ်ရှုသည့်ပုံစံသို့ ပြောင်းမည်',
    },
    switchToStackedView: {
      en: 'Switch to stacked reading view',
      my: 'အပေါ်အောက် စီဖတ်ရှုသည့်ပုံစံသို့ ပြောင်းမည်',
    },
    selectAll: {
      en: 'Select all that apply',
      my: 'မှန်ကန်သောအဖြေ အားလုံးကို ရွေးပါ',
    },
    selectPlaceholder: { en: 'Select answer...', my: 'အဖြေ ရွေးပါ...' },
    typeAnswer: { en: 'Type your answer...', my: 'သင့်အဖြေကို ရိုက်ထည့်ပါ...' },
    writeResponse: {
      en: 'Write your response here...',
      my: 'သင့်အဖြေကို ဤနေရာတွင် ရေးသားပါ...',
    },
    ptSingular: { en: 'pt', my: 'မှတ်' },
    ptPlural: { en: 'pts', my: 'မှတ်' },
    wordSingular: { en: 'word', my: 'လုံး' },
    wordPlural: { en: 'words', my: 'လုံး' },
    targetWords: (min: number | undefined, max: number | undefined): BilingualText => ({
      en: `Target: ${min ?? 0}–${max ?? '∞'} words`,
      my: `ရည်မှန်းချက်: စာလုံးရေ ${min ?? 0}–${max ?? '∞'} လုံး`,
    }),
    checkAnswer: { en: 'Check Answer', my: 'အဖြေ စစ်ဆေးမည်' },
    correctCue: (earned: number): BilingualText => ({
      en: `Spot on! +${earned} pts`,
      my: `မှန်ကန်ပါသည်။ +${earned} မှတ်`,
    }),
    incorrectCue: { en: 'Not quite.', my: 'မမှန်သေးပါ။' },
    correctAnswerLabel: { en: 'Correct answer:', my: 'အဖြေမှန်:' },
    previous: { en: 'Previous', my: 'ရှေ့သို့' },
    next: { en: 'Next', my: 'နောက်သို့' },
    submit: { en: 'Submit', my: 'တင်သွင်းမည်' },
    submitQuiz: { en: 'Submit Quiz', my: 'ပဟေဠိ တင်သွင်းမည်' },
    submitAssessment: { en: 'Submit Assessment', my: 'စစ်ဆေးချက် တင်သွင်းမည်' },
    submitExam: { en: 'Submit Exam', my: 'စာမေးပွဲ တင်သွင်းမည်' },
    readyTitle: { en: 'Ready to turn in?', my: 'အဖြေတင်သွင်းရန် အသင့်ဖြစ်ပြီလား?' },
    readySubtitle: (done: number, total: number): BilingualText => ({
      en: `You've answered ${done} of ${total} questions.`,
      my: `မေးခွန်း ${total} ခုတွင် ${done} ခု ဖြေဆိုပြီးပါပြီ။`,
    }),
    navigatorTitle: { en: 'Question Navigator', my: 'မေးခွန်းအညွှန်း' },
    answeredLabel: { en: 'Answered', my: 'ဖြေပြီး' },
    remainingLabel: { en: 'Remaining', my: 'ကျန်ရှိ' },
    confirmTitle: { en: 'Submit your test?', my: 'အဖြေများကို တင်သွင်းမည်လား?' },
    confirmUnanswered: (missing: number): BilingualText => ({
      en: `You still have ${missing} unanswered question(s). Once submitted, you cannot edit your answers.`,
      my: `မဖြေဆိုရသေးသော မေးခွန်း ${missing} ခု ကျန်ရှိပါသေးသည်။ တင်သွင်းပြီးပါက ပြန်လည်ပြင်ဆင်နိုင်မည် မဟုတ်ပါ။`,
    }),
    confirmAllAnswered: {
      en: 'All questions are answered. Ready to submit your responses?',
      my: 'မေးခွန်းအားလုံး ဖြေဆိုပြီးပါပြီ။ သင့်အဖြေများကို တင်သွင်းရန် အသင့်ဖြစ်ပြီလား?',
    },
    confirmCancel: { en: 'Keep Working', my: 'ဆက်လက်ဖြေဆိုမည်' },
    confirmProceed: { en: 'Yes, Submit Now', my: 'ဟုတ်ကဲ့၊ တင်သွင်းမည်' },
    loading: { en: 'Loading test...', my: 'စာမေးပွဲကို ဖွင့်နေပါသည်...' },
    // Phase 2 Listening
    listenPrompt: { en: 'Listening Audio', my: 'နားထောင်ရန် အသံဖိုင်' },
    play: { en: 'Play', my: 'ဖွင့်မည်' },
    pause: { en: 'Pause', my: 'ရပ်နားမည်' },
    playsRemaining: (left: number, max: number): BilingualText => ({
      en: `${left} of ${max} plays remaining`,
      my: `${max} ကြိမ်တွင် ${left} ကြိမ် ကျန်ရှိသည်`,
    }),
    playsExhausted: {
      en: 'Play limit reached',
      my: 'နားထောင်ခွင့် အကြိမ်ရေ ပြည့်သွားပါပြီ',
    },
    speedLabel: { en: 'Speed', my: 'အမြန်နှုန်း' },
    // Phase 2 Speaking
    prepCountdown: (sec: number): BilingualText => ({
      en: `Get ready to speak in ${sec}s`,
      my: `${sec} စက္ကန့်အတွင်း ပြောရန် အသင့်ပြင်ပါ`,
    }),
    skipPrep: { en: 'Start Now', my: 'ယခု စတင်မည်' },
    startPrep: { en: 'Prepare & Record', my: 'ပြင်ဆင်ပြီး အသံသွင်းမည်' },
    startRecording: { en: 'Start Recording', my: 'အသံသွင်းမည်' },
    stopRecording: { en: 'Stop Recording', my: 'ရပ်တန့်မည်' },
    recordingLive: { en: 'Recording...', my: 'အသံသွင်းနေသည်...' },
    reRecord: { en: 'Re-record', my: 'ပြန်လည် အသံသွင်းမည်' },
    recordingSaved: { en: 'Recording saved', my: 'အသံဖိုင် သိမ်းဆည်းပြီးပါပြီ' },
    maxTimeLabel: (sec: number): BilingualText => ({
      en: `Max ${sec}s`,
      my: `အများဆုံး ${sec} စက္ကန့်`,
    }),
    reRecordDisabled: {
      en: 'Re-recording is disabled in exam mode.',
      my: 'စာမေးပွဲတွင် ပြန်လည်အသံသွင်းခွင့် မရှိပါ။',
    },
    micDenied: {
      en: 'Microphone access was denied. Please allow microphone permission in your browser settings and try again.',
      my: 'မိုက်ခရိုဖုန်း အသုံးပြုခွင့် မရပါ။ ဘရောက်ဇာဆက်တင်တွင် မိုက်ခရိုဖုန်းကို ခွင့်ပြုပြီး ထပ်မံကြိုးစားပါ။',
    },
    micUnsupported: {
      en: 'Audio recording is not supported in this browser.',
      my: 'ဤဘရောက်ဇာတွင် အသံသွင်းခြင်းကို ပံ့ပိုးမထားပါ။',
    },
    // Phase 2 True / False / Not Given
    tfngTrue: { en: 'True', my: 'မှန်' },
    tfngFalse: { en: 'False', my: 'မှား' },
    tfngNotGiven: { en: 'Not Given', my: 'မဖော်ပြထားပါ' },
    // Phase 2 Matching
    matchingHint: {
      en: 'Tap an item on the left, then tap its match on the right — or use the dropdown.',
      my: 'ဘယ်ဘက်မှ အချက်ကို နှိပ်ပြီး ညာဘက်မှ တွဲဖက်အဖြေကို နှိပ်ပါ (သို့) ရွေးချယ်အကွက်ကို သုံးပါ။',
    },
    unpair: { en: 'Unpair', my: 'ဖြုတ်မည်' },
    selectMatch: { en: 'Choose match...', my: 'တွဲဖက်အဖြေ ရွေးပါ...' },
    leftColumn: { en: 'Prompts', my: 'အချက်များ' },
    rightColumn: { en: 'Matches', my: 'တွဲဖက်အဖြေများ' },
    // Phase 2 Reordering
    reorderingHint: {
      en: 'Drag items or use the Up / Down arrows to put them in the correct order.',
      my: 'မှန်ကန်သော အစီအစဉ်အတိုင်း စီရန် ဆွဲရွှေ့ပါ (သို့) အပေါ်/အောက် ခလုတ်များကို နှိပ်ပါ။',
    },
    moveUp: { en: 'Move up', my: 'အပေါ်သို့ ရွှေ့မည်' },
    moveDown: { en: 'Move down', my: 'အောက်သို့ ရွှေ့မည်' },
    // Phase 2 Word Bank
    wordBankHint: {
      en: 'Tap a word to fill the blank (or drag it in). Tap a filled blank to return the word.',
      my: 'ကွက်လပ်ဖြည့်ရန် စကားလုံးကို နှိပ်ပါ (သို့) ဆွဲထည့်ပါ။ ပြန်ဖယ်ရှားရန် ဖြည့်ထားသော ကွက်လပ်ကို နှိပ်ပါ။',
    },
    wordBankTitle: { en: 'Word Bank', my: 'စကားလုံးဘဏ်' },
    blankEmpty: { en: 'empty', my: 'ကွက်လပ်' },
    allWordsPlaced: {
      en: 'All words placed!',
      my: 'စကားလုံးအားလုံး ထည့်သွင်းပြီးပါပြီ!',
    },
    // Review helper for speaking
    pendingReviewNote: {
      en: 'Will be graded by your teacher',
      my: 'ဆရာ/ဆရာမက စစ်ဆေးအမှတ်ပေးပါမည်',
    },
    // Phase 3 Exam Mode hardening
    flagForReview: { en: 'Flag for Review', my: 'ပြန်စစ်ရန် မှတ်သားမည်' },
    flagged: { en: 'Flagged', my: 'မှတ်သားထားပြီး' },
    flaggedLabel: { en: 'Flagged', my: 'မှတ်သားထား' },
    fullscreenOn: { en: 'Fullscreen', my: 'မျက်နှာပြင်အပြည့်' },
    enterFullscreen: { en: 'Enter Fullscreen', my: 'မျက်နှာပြင်အပြည့် ဖွင့်မည်' },
    returnToFullscreen: { en: 'Return to Fullscreen', my: 'မျက်နှာပြင်အပြည့်သို့ ပြန်သွားမည်' },
    exitFullscreen: { en: 'Exit Fullscreen', my: 'မျက်နှာပြင်အပြည့်မှ ထွက်မည်' },
    autosaveActive: { en: 'Autosaved', my: 'အလိုအလျောက်သိမ်းပြီး' },
    copyBlockedToast: {
      en: 'Copy/paste is disabled during this exam.',
      my: 'ဤစာမေးပွဲအတွင်း ကူးယူ/ကူးထည့်ခြင်းကို ပိတ်ထားပါသည်။',
    },
    warningTitleTab: {
      en: 'Tab Switch Detected',
      my: 'စာမျက်နှာ/တက်ဘ် ပြောင်းသွားသည်ကို တွေ့ရှိပါသည်',
    },
    warningTitleFullscreen: {
      en: 'Fullscreen Exited',
      my: 'မျက်နှာပြင်အပြည့်မှ ထွက်သွားပါသည်',
    },
    warningBodyTab: (count: number, max: number): BilingualText => ({
      en: `You left the exam window (${count} of ${max} warnings). This activity has been recorded for your teacher.`,
      my: `သင်စာမေးပွဲဝင်းဒိုးမှ ထွက်သွားပါသည် (သတိပေးချက် ${count} / ${max})။ ဤလုပ်ဆောင်ချက်ကို ဆရာ/ဆရာမထံ မှတ်တမ်းတင်ထားပါသည်။`,
    }),
    warningBodyFullscreen: {
      en: 'Please return to fullscreen mode to continue your exam. This exit has been logged.',
      my: 'စာမေးပွဲကို ဆက်လက်ဖြေဆိုရန် မျက်နှာပြင်အပြည့် (Fullscreen) သို့ ပြန်ဝင်ပေးပါ။ ဤထွက်ခွာမှုကို မှတ်တမ်းတင်ထားပါသည်။',
    },
    warningExceeded: {
      en: 'Maximum tab switch limit reached. Your exam will now be submitted automatically.',
      my: 'တက်ဘ်ပြောင်းခွင့် အများဆုံးအကြိမ်ရေ ပြည့်သွားပါပြီ။ သင့်စာမေးပွဲကို အလိုအလျောက် တင်သွင်းပါမည်။',
    },
    dismissWarning: { en: 'I Understand, Continue', my: 'နားလည်ပါပြီ၊ ဆက်ဖြေမည်' },
    keyboardHint: {
      en: 'Tip: Use ← / → arrow keys or Alt+N / Alt+P to move between questions.',
      my: 'အကြံပြုချက် - မေးခွန်းများအကြား ပြောင်းရန် ← / → သို့မဟုတ် Alt+N / Alt+P ကို သုံးနိုင်ပါသည်။',
    },
    summaryAnswered: { en: 'Answered', my: 'ဖြေပြီး' },
    summaryUnanswered: { en: 'Unanswered', my: 'မဖြေရသေး' },
    summaryFlagged: { en: 'Flagged', my: 'မှတ်သားထား' },
    reviewFlaggedHint: {
      en: 'You can return to review flagged items before submitting.',
      my: 'တင်သွင်းမီ မှတ်သားထားသော မေးခွန်းများကို ပြန်လည်စစ်ဆေးနိုင်ပါသည်။',
    },
  },

  complete: {
    submittedTitle: { en: 'Submitted!', my: 'တင်သွင်းပြီးပါပြီ!' },
    allDoneTitle: { en: 'All Done!', my: 'ဖြေဆိုပြီးစီးပါပြီ!' },
    pendingReviewMessage: {
      en: 'Submitted! Your teacher will review your written responses soon.',
      my: 'တင်သွင်းပြီးပါပြီ။ သင့်အရေးဖြေဆိုချက်များကို ဆရာ/ဆရာမက မကြာမီ စစ်ဆေးပေးပါမည်။',
    },
    completedMessage: (title: string, name: string): BilingualText => ({
      en: `Great job completing "${title}", ${name}.`,
      my: `"${title}" ကို ဖြေဆိုပြီးစီးသည့်အတွက် ဂုဏ်ယူပါသည် ${name}။`,
    }),
    quizHigh: {
      en: 'Brilliant work! You nailed it!',
      my: 'အရမ်းတော်ပါတယ်။ အကောင်းဆုံး ဖြေဆိုနိုင်ခဲ့ပါသည်။',
    },
    quizMid: {
      en: 'Awesome job! Strong vocabulary instincts.',
      my: 'ကောင်းမွန်ပါတယ်။ ဆက်လက်ကြိုးစားပါ။',
    },
    quizLow: {
      en: 'Nice effort! Review the answers below and try again.',
      my: 'ကြိုးစားအားထုတ်မှု ကောင်းပါတယ်။ အောက်ပါအဖြေများကို ပြန်လည်လေ့လာကြည့်ပါ။',
    },
    yourScore: { en: 'Your Score', my: 'သင့်ရမှတ်' },
    skillBreakdown: { en: 'Skill Breakdown', my: 'စွမ်းရည်အလိုက် ရမှတ်' },
    answerReview: { en: 'Answer Review', my: 'အဖြေများ ပြန်လည်သုံးသပ်ချက်' },
    correctBadge: { en: 'Correct', my: 'မှန်' },
    incorrectBadge: { en: 'Incorrect', my: 'မှား' },
    yourAnswer: { en: 'Your answer:', my: 'သင့်အဖြေ:' },
    noAnswer: { en: 'No answer', my: 'မဖြေဆိုပါ' },
    correctAnswer: { en: 'Correct:', my: 'အဖြေမှန်:' },
    restartPreview: { en: 'Restart Preview', my: 'အစမ်းပြန်လည်စတင်မည်' },
    doneButton: { en: 'Done', my: 'ပြီးပါပြီ' },
  },

  notFound: {
    title: { en: 'Test not found', my: 'စာမေးပွဲကို ရှာမတွေ့ပါ' },
    backHome: { en: 'Back to SayarCheck', my: 'ပင်မစာမျက်နှာသို့ ပြန်သွားမည်' },
  },

  closed: {
    message: {
      en: 'This test is currently closed and no longer accepting responses.',
      my: 'ဤစာမေးပွဲကို လက်ရှိတွင် ပိတ်ထားပါသဖြင့် အဖြေလက်ခံခြင်း မရှိတော့ပါ။',
    },
    backHome: { en: 'Back Home', my: 'ပင်မစာမျက်နှာသို့' },
  },
};

export function pickText(text: BilingualText, locale: PortalLocale): string {
  if (locale === 'my') return text.my;
  return text.en;
}

export function resolveContent(
  en: string,
  my: string | undefined,
  locale: PortalLocale
): { primary: string; secondary?: string; primaryLang: 'en' | 'my' } {
  const hasMy = Boolean(my && my.trim().length > 0);
  if (locale === 'my') {
    return hasMy
      ? { primary: my!.trim(), primaryLang: 'my' }
      : { primary: en, primaryLang: 'en' };
  }
  if (locale === 'both' && hasMy) {
    return { primary: en, secondary: my!.trim(), primaryLang: 'en' };
  }
  return { primary: en, primaryLang: 'en' };
}

export function formatPointsLabel(points: number, locale: PortalLocale): string {
  if (locale === 'my') return `${points} မှတ်`;
  return `${points} ${points === 1 ? 'pt' : 'pts'}`;
}
