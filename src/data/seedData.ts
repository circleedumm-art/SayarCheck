import type { Submission, Test } from '../types/sayarcheck';
import { gradeSubmission } from '../utils/grading';
import { createSampleListeningWavUrl } from '../utils/sampleAudio';

export const DEMO_OWNER_ID = 'demo-teacher-001';

const daysAgo = (days: number, hours = 0) =>
  new Date(Date.now() - (days * 24 + hours) * 3600 * 1000).toISOString();

export function createSeedTests(ownerId: string = DEMO_OWNER_ID): Test[] {
  return [
    {
      id: 'test-vocab-quiz',
      ownerId,
      title: 'Everyday Travel Vocabulary Boost',
      titleMy: 'နေ့စဉ် ခရီးသွားဝေါဟာရ စမ်းသပ်ချက်',
      description:
        'A quick, upbeat check on essential travel phrases, airport terms, and collocations for B1 learners.',
      descriptionMy:
        'B1 အဆင့် သင်ယူသူများအတွက် မရှိမဖြစ် ခရီးသွားစကားစုများ၊ လေဆိပ်သုံးဝေါဟာရများနှင့် စကားလုံးတွဲသုံးပုံများကို မြန်မြန်ဆန်ဆန် စစ်ဆေးပေးမည့် ပဟေဠိဖြစ်ပါသည်။',
      mode: 'quiz',
      status: 'published',
      shareCode: 'TRV101',
      settings: {
        timeLimitMinutes: 8,
        passScorePercent: 70,
        shuffleQuestions: false,
        showInstantFeedback: true,
      },
      createdAt: daysAgo(6),
      updatedAt: daysAgo(2),
      sections: [
        {
          id: 'sec-vocab-1',
          title: 'Airport & Boarding Essentials',
          titleMy: 'လေဆိပ်နှင့် လေယာဉ်တက်ရန် အခြေခံဝေါဟာရများ',
          skill: 'vocabulary',
          questions: [
            {
              id: 'q-v1',
              type: 'mcq_single',
              skill: 'vocabulary',
              prompt:
                'Which document do you receive after checking in that shows your seat number and gate?',
              promptMy:
                'Check-in ဝင်ပြီးနောက် သင့်ထိုင်ခုံနံပါတ်နှင့် ထွက်ခွာမည့်ဂိတ်ကို ဖော်ပြထားသော မည်သည့်စာရွက်စာတမ်းကို ရရှိပါသနည်း?',
              points: 2,
              options: [
                { id: 'opt-a', text: 'Boarding pass', textMy: 'လေယာဉ်တက်ခွင့်ကတ် (Boarding pass)' },
                { id: 'opt-b', text: 'Travel brochure', textMy: 'ခရီးသွားလမ်းညွှန်စာစောင်' },
                { id: 'opt-c', text: 'Luggage tag', textMy: 'ခရီးဆောင်အိတ် တံဆိပ်ပြား' },
                { id: 'opt-d', text: 'Arrival card', textMy: 'ဆိုက်ရောက်ကတ်' },
              ],
              correctAnswers: ['opt-a'],
            },
            {
              id: 'q-v2',
              type: 'mcq_multi',
              skill: 'vocabulary',
              prompt:
                'Select ALL verbs that naturally collocate with "a flight".',
              promptMy:
                '"a flight" နှင့် သဘာဝကျကျ တွဲသုံးနိုင်သော ကြိယာ အားလုံးကို ရွေးပါ။',
              points: 3,
              options: [
                { id: 'opt-a', text: 'catch', textMy: 'catch (မီအောင်လိုက်စီးသည်)' },
                { id: 'opt-b', text: 'miss', textMy: 'miss (လွတ်သွားသည်)' },
                { id: 'opt-c', text: 'do', textMy: 'do (လုပ်သည်)' },
                { id: 'opt-d', text: 'board', textMy: 'board (လေယာဉ်ပေါ်တက်သည်)' },
              ],
              correctAnswers: ['opt-a', 'opt-b', 'opt-d'],
            },
            {
              id: 'q-v3',
              type: 'short_answer',
              skill: 'vocabulary',
              prompt:
                'What do you call the temporary stop at an intermediate airport between two connecting flights?',
              promptMy:
                'ဆက်စပ်လေယာဉ် ၂ စီးကြား ကြားခံလေဆိပ်တွင် ခေတ္တရပ်နားခြင်းကို အင်္ဂလိပ်လို မည်သို့ခေါ်သနည်း?',
              points: 2,
              correctAnswers: ['layover'],
              acceptedVariants: ['a layover', 'stopover', 'a stopover'],
              placeholder: 'Type one word...',
              placeholderMy: 'အင်္ဂလိပ်စကားလုံး တစ်လုံး ရိုက်ထည့်ပါ...',
            },
            {
              id: 'q-v4',
              type: 'dropdown',
              skill: 'vocabulary',
              prompt:
                'We arrived two hours early so we could pass through ___ without rushing.',
              promptMy:
                'မအလျင်လိုဘဲ ___ ကို ဖြတ်သန်းနိုင်ရန် ကျွန်ုပ်တို့ ၂ နာရီစောပြီး ရောက်ခဲ့ကြသည်။',
              points: 2,
              options: [
                { id: 'opt-a', text: 'security', textMy: 'security (လုံခြုံရေးစစ်ဆေးဂိတ်)' },
                { id: 'opt-b', text: 'itinerary', textMy: 'itinerary (ခရီးစဉ်အစီအစဉ်)' },
                { id: 'opt-c', text: 'souvenir', textMy: 'souvenir (အမှတ်တရလက်ဆောင်)' },
                { id: 'opt-d', text: 'accommodation', textMy: 'accommodation (တည်းခိုရန်နေရာ)' },
              ],
              correctAnswers: ['opt-a'],
            },
            {
              id: 'q-v5',
              type: 'mcq_single',
              skill: 'vocabulary',
              prompt:
                'If your suitcase is heavier than the airline limit, you may have to pay an ___ baggage fee.',
              promptMy:
                'သင့်ခရီးဆောင်အိတ်က လေကြောင်းလိုင်း ကန့်သတ်အလေးချိန်ထက် ပိုလေးပါက ___ အိတ်ပိုကြေး ပေးရနိုင်ပါသည်။',
              points: 1,
              options: [
                { id: 'opt-a', text: 'extraordinary', textMy: 'extraordinary (ထူးခြားသော)' },
                { id: 'opt-b', text: 'excess', textMy: 'excess (ပိုလျှံသော)' },
                { id: 'opt-c', text: 'external', textMy: 'external (ပြင်ပ)' },
                { id: 'opt-d', text: 'exchange', textMy: 'exchange (လဲလှယ်ခြင်း)' },
              ],
              correctAnswers: ['opt-b'],
            },
          ],
        },
      ],
    },
    {
      id: 'test-reading-grammar',
      ownerId,
      title: 'B1–B2 Reading & Grammar Diagnostic',
      titleMy: 'B1–B2 အဖတ်နှင့် သဒ္ဒါ စွမ်းရည်စစ်ဆေးချက်',
      description:
        'A calm diagnostic assessment measuring reading comprehension, tense accuracy, and short written reasoning.',
      descriptionMy:
        'အဖတ်နားလည်မှု၊ ကာလသုံးမှန်ကန်မှုနှင့် အခြေခံသဒ္ဒါစွမ်းရည်များကို စိတ်အေးချမ်းသာစွာ စစ်ဆေးပေးမည့် အကဲဖြတ်ချက် ဖြစ်ပါသည်။',
      mode: 'assessment',
      status: 'published',
      shareCode: 'RDG204',
      settings: {
        timeLimitMinutes: 25,
        passScorePercent: 65,
        shuffleQuestions: false,
        showInstantFeedback: false,
      },
      createdAt: daysAgo(12),
      updatedAt: daysAgo(4),
      sections: [
        {
          id: 'sec-read-1',
          title: 'Reading Comprehension',
          titleMy: 'အဖတ်စွမ်းရည် နားလည်မှု',
          skill: 'reading',
          passage:
            'Over the past decade, urban rooftop gardens have expanded rapidly across major cities. What began as a handful of volunteer projects has evolved into a practical strategy for lowering summer temperatures inside buildings. A thin layer of soil and hardy plants absorbs solar heat that dark concrete roofs would otherwise reflect back into the neighborhood. In addition to cooling benefits, these green spaces capture rainwater during heavy storms and give office workers a quiet place to step away from their screens. However, building owners still hesitate due to installation costs and ongoing maintenance requirements.',
          passageMy:
            'လွန်ခဲ့သည့် ဆယ်စုနှစ်အတွင်း မြို့ကြီးများ၌ အိမ်ခေါင်မိုးပေါ် ဥယျာဉ်စိုက်ပျိုးခြင်းသည် လျင်မြန်စွာ တိုးပွားလာခဲ့သည်။ စေတနာ့ဝန်ထမ်း စီမံကိန်းအနည်းငယ်အဖြစ် စတင်ခဲ့ရာမှ ယခုအခါ နွေရာသီတွင် အဆောက်အအုံအတွင်း အပူချိန်လျှော့ချပေးသည့် လက်တွေ့ကျသော နည်းလမ်းတစ်ခု ဖြစ်လာခဲ့သည်။ မြေဆီလွှာအပါးနှင့် ခံနိုင်ရည်ရှိသော အပင်များသည် ကွန်ကရစ်ခေါင်မိုးအမည်းများက ပတ်ဝန်းကျင်သို့ ပြန်လည်ထုတ်လွှတ်မည့် နေရောင်ခြည်အပူကို စုပ်ယူပေးသည်။ အေးမြစေသည့်အပြင် မိုးသည်းထန်ချိန်တွင် မိုးရေကို သိုလှောင်ပေးပြီး ရုံးဝန်ထမ်းများ ဖန်သားပြင်များမှ ခေတ္တအနားယူနိုင်မည့် တိတ်ဆိတ်သောနေရာကိုပါ ဖန်တီးပေးသည်။ သို့သော် တပ်ဆင်မှုကုန်ကျစရိတ်နှင့် ပြုပြင်ထိန်းသိမ်းရမှုများကြောင့် အဆောက်အအုံပိုင်ရှင်များမှာ တုံ့ဆိုင်းနေကြဆဲ ဖြစ်သည်။',
          questions: [
            {
              id: 'q-r1',
              type: 'mcq_single',
              skill: 'reading',
              prompt:
                'What is the main purpose of the passage?',
              promptMy:
                'ဤစာပိုဒ်၏ အဓိကရည်ရွယ်ချက်မှာ အဘယ်နည်း?',
              points: 3,
              options: [
                { id: 'opt-a', text: 'To explain how to grow vegetables indoors', textMy: 'အိမ်တွင်းဟင်းသီးဟင်းရွက် စိုက်ပျိုးနည်းကို ရှင်းပြရန်' },
                { id: 'opt-b', text: 'To describe the benefits and one challenge of rooftop gardens', textMy: 'ခေါင်မိုးပေါ်ဥယျာဉ်များ၏ အကျိုးကျေးဇူးများနှင့် စိန်ခေါ်မှုတစ်ခုကို ဖော်ပြရန်' },
                { id: 'opt-c', text: 'To argue that office buildings should ban concrete roofs', textMy: 'ရုံးအဆောက်အအုံများတွင် ကွန်ကရစ်ခေါင်မိုးများ ပိတ်ပင်သင့်ကြောင်း ဆွေးနွေးရန်' },
                { id: 'opt-d', text: 'To criticize volunteer gardening programs', textMy: 'စေတနာ့ဝန်ထမ်း ဥယျာဉ်စီမံကိန်းများကို ဝေဖန်ရန်' },
              ],
              correctAnswers: ['opt-b'],
            },
            {
              id: 'q-r2',
              type: 'mcq_multi',
              skill: 'reading',
              prompt:
                'According to the passage, which TWO benefits do rooftop gardens provide?',
              promptMy:
                'စာပိုဒ်အရ ခေါင်မိုးပေါ်ဥယျာဉ်များမှ ရရှိနိုင်သော အကျိုးကျေးဇူး (၂) ခုကို ရွေးပါ။',
              points: 3,
              options: [
                { id: 'opt-a', text: 'Capturing rainwater during heavy storms', textMy: 'မိုးသည်းထန်ချိန်တွင် မိုးရေကို သိုလှောင်ပေးခြင်း' },
                { id: 'opt-b', text: 'Eliminating all building maintenance costs', textMy: 'ပြုပြင်ထိန်းသိမ်းစရိတ် အားလုံးကို လျှော့ချပေးခြင်း' },
                { id: 'opt-c', text: 'Helping lower summer building temperatures', textMy: 'နွေရာသီ အဆောက်အအုံအပူချိန်ကို လျှော့ချပေးခြင်း' },
                { id: 'opt-d', text: 'Generating wind electricity for offices', textMy: 'ရုံးများအတွက် လေအားလျှပ်စစ် ထုတ်လုပ်ပေးခြင်း' },
              ],
              correctAnswers: ['opt-a', 'opt-c'],
            },
            {
              id: 'q-r3',
              type: 'short_answer',
              skill: 'reading',
              prompt:
                'Which two-word phrase in the passage describes why dark roofs heat neighborhoods?',
              promptMy:
                'အမည်းရောင်ခေါင်မိုးများက ပတ်ဝန်းကျင်ကို ပူစေသည့်အကြောင်း စာပိုဒ်တွင်ပါသော အင်္ဂလိပ်စကားလုံး (၂) လုံးတွဲ စကားစုကို ရေးပါ။',
              points: 2,
              correctAnswers: ['solar heat'],
              acceptedVariants: ['absorbs solar heat'],
              placeholder: 'Enter phrase from the passage',
              placeholderMy: 'စာပိုဒ်ထဲမှ စကားစုကို ရိုက်ထည့်ပါ',
            },
          ],
        },
        {
          id: 'sec-gram-1',
          title: 'Grammar in Context',
          titleMy: 'စာကြောင်းအသုံးအနှုန်းဆိုင်ရာ သဒ္ဒါ',
          skill: 'grammar',
          questions: [
            {
              id: 'q-g1',
              type: 'dropdown',
              skill: 'grammar',
              prompt:
                'By the time the workshop starts tomorrow, the team ___ all the slides.',
              promptMy:
                'မနက်ဖြန် အလုပ်ရုံဆွေးနွေးပွဲ စတင်ချိန်တွင် အဖွဲ့သည် slide အားလုံးကို ___။',
              points: 2,
              options: [
                { id: 'opt-a', text: 'will have finished', textMy: 'will have finished (ပြီးစီးနေပြီဖြစ်မည်)' },
                { id: 'opt-b', text: 'has finished', textMy: 'has finished (ပြီးစီးပြီးပြီ)' },
                { id: 'opt-c', text: 'is finishing', textMy: 'is finishing (ပြီးဆုံးနေဆဲဖြစ်သည်)' },
                { id: 'opt-d', text: 'would finish', textMy: 'would finish (ပြီးစီးလိမ့်မည်)' },
              ],
              correctAnswers: ['opt-a'],
            },
            {
              id: 'q-g2',
              type: 'short_answer',
              skill: 'grammar',
              prompt:
                'Complete the conditional sentence with one word: "If I ___ known about the traffic, I would have left earlier."',
              promptMy:
                'ဝါကျကို အင်္ဂလိပ်စကားလုံး တစ်လုံးဖြင့် ဖြည့်စွက်ပါ: "If I ___ known about the traffic, I would have left earlier."',
              points: 2,
              correctAnswers: ['had'],
              acceptedVariants: [],
              placeholder: 'One word',
              placeholderMy: 'စကားလုံး တစ်လုံး',
            },
            {
              id: 'q-g3',
              type: 'mcq_single',
              skill: 'grammar',
              prompt:
                'Choose the sentence with the most accurate reported speech.',
              promptMy:
                'Reported speech အမှန်ကန်ဆုံး ဝါကျကို ရွေးပါ။',
              points: 3,
              options: [
                { id: 'opt-a', text: 'She said me she was tired.' },
                { id: 'opt-b', text: 'She told that she will be late.' },
                { id: 'opt-c', text: 'She told us that she had submitted the report.' },
                { id: 'opt-d', text: 'She said us she submits the report.' },
              ],
              correctAnswers: ['opt-c'],
            },
          ],
        },
      ],
    },
    {
      id: 'test-midterm-exam',
      ownerId,
      title: 'Midterm English Proficiency Exam',
      description:
        'Timed formal examination covering reading analysis, grammar accuracy, and an essay response graded by your teacher.',
      mode: 'exam',
      status: 'published',
      shareCode: 'EXM509',
      settings: {
        timeLimitMinutes: 45,
        passScorePercent: 60,
        shuffleQuestions: false,
        showInstantFeedback: false,
        requireFullscreen: true,
        detectTabSwitches: true,
        maxTabSwitches: 3,
        blockCopyPaste: true,
        shuffleOptions: true,
        autoSubmitOnLimit: false,
      },
      createdAt: daysAgo(15),
      updatedAt: daysAgo(1),
      sections: [
        {
          id: 'sec-exam-read',
          title: 'Part A: Academic Reading',
          skill: 'reading',
          passage:
            'Sleep researchers increasingly emphasize that memory consolidation happens not only during deep rest, but also in the quieter cycles of REM sleep. Students who review flashcards briefly before bed and sleep a full eight hours consistently outperform peers who pull an all-nighter with the same total study time. The brain uses those uninterrupted hours to reorganize new vocabulary, prune irrelevant details, and strengthen neural pathways linked to problem-solving.',
          questions: [
            {
              id: 'q-e1',
              type: 'mcq_single',
              skill: 'reading',
              prompt:
                'Which study strategy does the passage suggest is most effective?',
              points: 4,
              options: [
                { id: 'opt-a', text: 'Studying continuously through the night before an exam' },
                { id: 'opt-b', text: 'Reviewing briefly before a full night of sleep' },
                { id: 'opt-c', text: 'Replacing flashcards with loud group discussions' },
                { id: 'opt-d', text: 'Sleeping fewer than six hours to stay alert' },
              ],
              correctAnswers: ['opt-b'],
            },
            {
              id: 'q-e2',
              type: 'dropdown',
              skill: 'grammar',
              prompt:
                'Neither the instructor nor the students ___ prepared for the sudden power outage.',
              points: 3,
              options: [
                { id: 'opt-a', text: 'was' },
                { id: 'opt-b', text: 'were' },
                { id: 'opt-c', text: 'is' },
                { id: 'opt-d', text: 'has been' },
              ],
              correctAnswers: ['opt-b'],
            },
            {
              id: 'q-e3',
              type: 'short_answer',
              skill: 'vocabulary',
              prompt:
                'Write the synonym from the passage that means "remove or trim away" (one word).',
              points: 3,
              correctAnswers: ['prune'],
              acceptedVariants: ['to prune'],
              placeholder: 'Single word from passage',
            },
          ],
        },
        {
          id: 'sec-exam-write',
          title: 'Part B: Extended Writing',
          skill: 'writing',
          questions: [
            {
              id: 'q-e4',
              type: 'long_answer',
              skill: 'writing',
              prompt:
                'Some educators argue that timed exams accurately measure mastery, while others believe project-based assessments better reflect real-world ability. Discuss both views and give your own opinion with at least one specific example.',
              points: 10,
              placeholder: 'Write your structured essay response here...',
              minWords: 80,
              maxWords: 220,
            },
          ],
        },
      ],
    },
    {
      id: 'test-full-skills-p2',
      ownerId,
      title: 'Full Skills Mini Check',
      titleMy: 'ဘာသာစကားစွမ်းရည်စုံ အတိုချုံးစစ်ဆေးချက်',
      description:
        'Try every Phase 2 interactive type: Listening audio, True / False / Not Given, Matching, Reordering, Word Bank, and Speaking voice recording.',
      descriptionMy:
        'Phase 2 အပြန်အလှန်မေးခွန်းအမျိုးအစားအားလုံး (အနားထောင်၊ မှန်/မှား/မဖော်ပြထား၊ တွဲစပ်၊ အစီအစဉ်စီ၊ စကားလုံးဘဏ်နှင့် အသံသွင်းပြောဆိုမှု) ကို စမ်းသပ်ဖြေဆိုနိုင်ပါသည်။',
      mode: 'assessment',
      status: 'published',
      shareCode: 'SKL305',
      settings: {
        timeLimitMinutes: 20,
        passScorePercent: 65,
        shuffleQuestions: false,
        showInstantFeedback: true,
      },
      createdAt: daysAgo(1),
      updatedAt: daysAgo(0, 2),
      sections: [
        {
          id: 'sec-skl-listen',
          title: 'Part 1: Listening & Reading Checks',
          titleMy: 'အပိုင်း ၁ - နားထောင်မှုနှင့် အဖတ်စစ်ဆေးချက်',
          skill: 'listening',
          audioUrl: createSampleListeningWavUrl(),
          maxAudioPlays: 2,
          passage:
            'Attention passengers: the morning express train to Mandalay departs from Platform 4 at 8:30 AM. Please keep your ticket ready for inspection before boarding. Refreshments are available in Car 3.',
          passageMy:
            'ခရီးသည်များခင်ဗျာ - မန္တလေးမြို့သို့ ထွက်ခွာမည့် နံနက်ပိုင်း အမြန်ရထားသည် ပလက်ဖောင်း ၄ မှ နံနက် ၈ နာရီ ၃၀ မိနစ်တွင် ထွက်ခွာပါမည်။ ရထားပေါ်မတက်မီ လက်မှတ်ကို အသင့်ပြင်ထားပေးပါ။ စားသောက်ဖွယ်ရာများကို အတွဲ ၃ တွင် ဝယ်ယူနိုင်ပါသည်။',
          questions: [
            {
              id: 'q-s1',
              type: 'true_false_ng',
              skill: 'reading',
              prompt:
                'The express train to Mandalay offers free breakfast in Car 3.',
              promptMy:
                'မန္တလေးအမြန်ရထား အတွဲ ၃ တွင် နံနက်စာ အခမဲ့ကျွေးမွေးပါသည်။',
              points: 2,
              correctAnswers: ['not_given'],
            },
          ],
        },
        {
          id: 'sec-skl-interactive',
          title: 'Part 2: Vocabulary & Grammar Interactions',
          titleMy: 'အပိုင်း ၂ - ဝေါဟာရနှင့် သဒ္ဒါ လေ့ကျင့်ခန်းများ',
          skill: 'vocabulary',
          questions: [
            {
              id: 'q-s2',
              type: 'matching',
              skill: 'vocabulary',
              prompt: 'Match each English word with its closest synonym.',
              promptMy: 'အင်္ဂလိပ်စကားလုံးတစ်ခုစီကို အဓိပ္ပာယ်တူစကားလုံးနှင့် တွဲစပ်ပါ။',
              points: 4,
              pairs: [
                {
                  id: 'mp-1',
                  left: 'Begin',
                  leftMy: 'စတင်သည်',
                  right: 'Start',
                  rightMy: 'အစပြုသည်',
                },
                {
                  id: 'mp-2',
                  left: 'Tiny',
                  leftMy: 'သေးငယ်သော',
                  right: 'Small',
                  rightMy: 'အရွယ်ငယ်သော',
                },
                {
                  id: 'mp-3',
                  left: 'Assist',
                  leftMy: 'ကူညီသည်',
                  right: 'Help',
                  rightMy: 'ပံ့ပိုးကူညီသည်',
                },
                {
                  id: 'mp-4',
                  left: 'Reply',
                  leftMy: 'ပြန်ကြားသည်',
                  right: 'Answer',
                  rightMy: 'အဖြေပေးသည်',
                },
              ],
            },
            {
              id: 'q-s3',
              type: 'reordering',
              skill: 'grammar',
              prompt:
                'Put the dialogue lines in the most natural order.',
              promptMy:
                'စကားပြောစာကြောင်းများကို သဘာဝကျသော အစီအစဉ်အတိုင်း စီပါ။',
              points: 3,
              sequenceItems: [
                {
                  id: 'sq-1',
                  text: 'Good morning! Can I help you?',
                  textMy: 'မင်္ဂလာနံနက်ခင်းပါ၊ ဘာကူညီပေးရမလဲ?',
                },
                {
                  id: 'sq-2',
                  text: 'Yes, I would like a ticket to Yangon, please.',
                  textMy: 'ဟုတ်ကဲ့၊ ရန်ကုန်သွား လက်မှတ်တစ်စောင် လိုချင်ပါတယ်။',
                },
                {
                  id: 'sq-3',
                  text: 'Sure, the next bus leaves at 10 AM.',
                  textMy: 'ရပါတယ်၊ နောက်တစ်စီးက မနက် ၁၀ နာရီ ထွက်ပါမယ်။',
                },
              ],
            },
            {
              id: 'q-s4',
              type: 'word_bank',
              skill: 'grammar',
              prompt: 'Complete the sentence using words from the bank.',
              promptMy: 'စကားလုံးဘဏ်ထဲမှ စကားလုံးများဖြင့် ဝါကျကို ဖြည့်စွက်ပါ။',
              points: 4,
              sentenceTemplate: 'She ___ English every ___ before work.',
              sentenceTemplateMy: 'သူမသည် အလုပ်မသွားမီ ___ တိုင်း အင်္ဂလိပ်စာ ___။',
              wordBank: ['practices', 'morning', 'practiced', 'yesterday'],
              correctAnswers: ['practices', 'morning'],
            },
          ],
        },
        {
          id: 'sec-skl-speak',
          title: 'Part 3: Speaking Response',
          titleMy: 'အပိုင်း ၃ - အပြောစွမ်းရည် အသံသွင်းဖြေဆိုမှု',
          skill: 'speaking',
          questions: [
            {
              id: 'q-s5',
              type: 'audio_response',
              skill: 'speaking',
              prompt:
                'Introduce yourself briefly and talk about your favorite way to practice English.',
              promptMy:
                'သင့်ကိုယ်သင် အတိုချုံးမိတ်ဆက်ပြီး အင်္ဂလိပ်စာလေ့ကျင့်ရန် သင်အကြိုက်ဆုံးနည်းလမ်းကို ပြောပြပါ။',
              points: 5,
              prepSeconds: 5,
              maxRecordSeconds: 60,
              allowReRecord: true,
            },
          ],
        },
      ],
    },
  ];
}

export function createSeedSubmissions(tests: Test[], ownerId: string = DEMO_OWNER_ID): Submission[] {
  const vocabQuiz = tests.find((t) => t.id === 'test-vocab-quiz');
  const readingAssessment = tests.find((t) => t.id === 'test-reading-grammar');
  const midtermExam = tests.find((t) => t.id === 'test-midterm-exam');

  const submissions: Submission[] = [];

  if (vocabQuiz) {
    const a1 = {
      'q-v1': 'opt-a',
      'q-v2': ['opt-a', 'opt-b', 'opt-d'],
      'q-v3': 'Layover',
      'q-v4': 'opt-a',
      'q-v5': 'opt-b',
    };
    const g1 = gradeSubmission(vocabQuiz, a1);
    submissions.push({
      id: 'sub-001',
      testId: vocabQuiz.id,
      ownerId,
      studentName: 'May Thu Aung',
      studentRef: 'SL-204',
      answers: a1,
      ...g1,
      startedAt: daysAgo(1, 5),
      submittedAt: daysAgo(1, 4),
    });

    const a2 = {
      'q-v1': 'opt-a',
      'q-v2': ['opt-a', 'opt-b'],
      'q-v3': 'stopover',
      'q-v4': 'opt-a',
      'q-v5': 'opt-c',
    };
    const g2 = gradeSubmission(vocabQuiz, a2);
    submissions.push({
      id: 'sub-002',
      testId: vocabQuiz.id,
      ownerId,
      studentName: 'Kyaw Zin Htet',
      studentRef: 'SL-211',
      answers: a2,
      ...g2,
      startedAt: daysAgo(0, 8),
      submittedAt: daysAgo(0, 7),
    });
  }

  if (readingAssessment) {
    const a3 = {
      'q-r1': 'opt-b',
      'q-r2': ['opt-a', 'opt-c'],
      'q-r3': 'solar heat',
      'q-g1': 'opt-a',
      'q-g2': 'had',
      'q-g3': 'opt-c',
    };
    const g3 = gradeSubmission(readingAssessment, a3);
    submissions.push({
      id: 'sub-003',
      testId: readingAssessment.id,
      ownerId,
      studentName: 'Nadia Rahman',
      studentRef: 'SL-118',
      answers: a3,
      ...g3,
      startedAt: daysAgo(2, 3),
      submittedAt: daysAgo(2, 2),
    });

    const a4 = {
      'q-r1': 'opt-b',
      'q-r2': ['opt-a', 'opt-b'],
      'q-r3': 'concrete roofs',
      'q-g1': 'opt-b',
      'q-g2': 'had',
      'q-g3': 'opt-c',
    };
    const g4 = gradeSubmission(readingAssessment, a4);
    submissions.push({
      id: 'sub-004',
      testId: readingAssessment.id,
      ownerId,
      studentName: 'Min Khant Zaw',
      studentRef: 'SL-125',
      answers: a4,
      ...g4,
      startedAt: daysAgo(0, 14),
      submittedAt: daysAgo(0, 13),
    });
  }

  if (midtermExam) {
    const a5 = {
      'q-e1': 'opt-b',
      'q-e2': 'opt-b',
      'q-e3': 'prune',
      'q-e4':
        'Timed exams and project-based assessments each reveal different strengths. On one hand, timed exams check whether students can recall core grammar and reading strategies independently under pressure. On the other hand, projects allow learners to research deeply, revise drafts, and collaborate as they would in a real workplace. In my own English class, building a podcast project improved my fluency far more than memorizing test rules alone. Overall, combining short timed checks with meaningful projects creates the fairest evaluation.',
    };
    const g5 = gradeSubmission(midtermExam, a5);
    submissions.push({
      id: 'sub-005',
      testId: midtermExam.id,
      ownerId,
      studentName: 'Hnin Ei Phyu',
      studentRef: 'SL-309',
      answers: a5,
      ...g5,
      integrityLog: {
        tabSwitchCount: 3,
        fullscreenExitCount: 1,
        events: [
          { type: 'tab_switch', at: daysAgo(0, 3.8) },
          { type: 'fullscreen_exit', at: daysAgo(0, 3.6) },
          { type: 'copy_blocked', at: daysAgo(0, 3.5) },
          { type: 'tab_switch', at: daysAgo(0, 3.35) },
          { type: 'tab_switch', at: daysAgo(0, 3.15) },
        ],
      },
      startedAt: daysAgo(0, 4),
      submittedAt: daysAgo(0, 3),
    });

    const a6 = {
      'q-e1': 'opt-b',
      'q-e2': 'opt-a',
      'q-e3': 'prune',
      'q-e4':
        'While timed tests are useful for comparing many students quickly, they can create unnecessary stress and do not always reflect what a learner can produce with time to think. Project-based assessments encourage creativity, critical thinking, and practical communication. For instance, preparing a presentation for our midterm required both writing accuracy and confident speaking. Therefore, schools should use projects alongside shorter exams to measure progress accurately.',
    };
    const manual6 = {
      'q-e4': {
        score: 9,
        feedback:
          'Clear thesis, strong personal example, and cohesive paragraph structure. Minor punctuation tweak possible in sentence 1.',
      },
    };
    const g6 = gradeSubmission(midtermExam, a6, manual6);
    submissions.push({
      id: 'sub-006',
      testId: midtermExam.id,
      ownerId,
      studentName: 'Daniel Sok',
      studentRef: 'SL-315',
      answers: a6,
      manualGrades: manual6,
      ...g6,
      startedAt: daysAgo(1, 20),
      submittedAt: daysAgo(1, 19),
    });
  }

  const fullSkills = tests.find((t) => t.id === 'test-full-skills-p2');
  if (fullSkills) {
    const a7 = {
      'q-s1': 'not_given',
      'q-s2': {
        'mp-1': 'mp-1',
        'mp-2': 'mp-2',
        'mp-3': 'mp-4',
        'mp-4': 'mp-3',
      },
      'q-s3': ['sq-1', 'sq-2', 'sq-3'],
      'q-s4': ['practices', 'yesterday'],
      'q-s5': {
        audioDataUrl: createSampleListeningWavUrl(),
        durationSeconds: 4,
        mimeType: 'audio/wav',
      },
    };
    const g7 = gradeSubmission(fullSkills, a7);
    submissions.push({
      id: 'sub-007',
      testId: fullSkills.id,
      ownerId,
      studentName: 'Su Myat Noe',
      studentRef: 'SL-402',
      answers: a7,
      ...g7,
      startedAt: daysAgo(0, 2),
      submittedAt: daysAgo(0, 1),
    });
  }

  return submissions;
}
