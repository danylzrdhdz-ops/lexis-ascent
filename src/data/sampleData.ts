import type {
  GrammarSet,
  ListeningLabData,
  ReadingExerciseData,
  SpeakingScenario,
  WritingPrompt,
} from '../types';

export const INITIAL_GRAMMAR_SET: GrammarSet = {
  transformations: [
    {
      id: 'kwt-1',
      b1Sentence: 'I did not realize how difficult the negotiation would be until we sat down.',
      keyword: 'LITTLE',
      targetPrefix: '',
      targetSuffix: 'how arduous the negotiation would prove until we convened.',
      modelAnswer: 'Little did I realize',
      acceptableAnswers: ['Little did I realize', 'Little did I realise'],
      hint: 'Begin with the negative adverbial "Little" followed by auxiliary inversion.',
      grammarRule:
        'Negative inversion: When "little", "seldom", "rarely", or "not only" opens a clause for C1 emphasis, invert the auxiliary and subject (Little did I realize...).',
      source: 'standard',
    },
    {
      id: 'kwt-2',
      b1Sentence: 'If the team had not acted quickly, the software outage would have lasted all weekend.',
      keyword: 'BEEN',
      targetPrefix: 'Had it',
      targetSuffix: 'swift intervention, the outage would have persisted all weekend.',
      modelAnswer: 'not been for the team’s',
      acceptableAnswers: [
        "not been for the team's",
        'not been for the team’s',
        'not been for their',
      ],
      hint: 'Use inverted third conditional: "Had it not been for + noun phrase".',
      grammarRule:
        'Formal conditional inversion omits "if" and uses "Had it not been for + noun phrase" to express counterfactual dependency at C1 register.',
      source: 'standard',
    },
    {
      id: 'kwt-3',
      b1Sentence: 'The board probably did not approve the budget because the forecasts were unclear.',
      keyword: 'MAY',
      targetPrefix: 'The ambiguity of the forecasts',
      targetSuffix: 'the board withholding approval for the budget.',
      modelAnswer: 'may well have led to',
      acceptableAnswers: [
        'may well have led to',
        'may have led to',
        'may well have resulted in',
      ],
      hint: 'Pair "may well have" with a causal verb + preposition leading into the gerund clause.',
      grammarRule:
        'Modal epistemic hedging ("may well have + past participle") combined with nominalization ("the ambiguity of...") elevates B1 "because" clauses into concise C1 prose.',
      source: 'standard',
    },
  ],
  openCloze: {
    id: 'oc-1',
    title: 'The Paradox of Frictionless Design',
    topic: 'Digital Culture & Attention',
    textWithPlaceholders:
      'Modern interfaces are engineered to remove every conceivable obstacle, {{1}} the point where users rarely pause to reflect on their digital habits. {{2}} first glance, seamless navigation appears entirely beneficial; yet cognitive researchers warn that effortless consumption comes {{3}} a subtle cost. When decisions require virtually no deliberation, our capacity for sustained analysis gradually wears {{4}}. Rather than abandoning convenience altogether, designers ought to reintroduce deliberate moments of pause—not {{5}} as to frustrate users, but in order to restore agency {{6}} an increasingly automated environment.',
    blanks: [
      {
        id: 'oc-b1',
        index: 1,
        answer: 'to',
        acceptableAnswers: ['to'],
        hint: 'Fixed prepositional phrase meaning "reaching a specific degree".',
        explanation: '"To the point where..." is a high-utility C1 degree connector.',
        category: 'Preposition',
      },
      {
        id: 'oc-b2',
        index: 2,
        answer: 'At',
        acceptableAnswers: ['at', 'At'],
        hint: 'Common idiomatic opening before "first glance".',
        explanation: '"At first glance" introduces an initial impression before a contrasting reality.',
        category: 'Prepositional Phrase',
      },
      {
        id: 'oc-b3',
        index: 3,
        answer: 'at',
        acceptableAnswers: ['at'],
        hint: 'Collocation: "come ___ a cost".',
        explanation: '"Come at a cost" is the standard C1 collocation indicating trade-offs.',
        category: 'Collocation',
      },
      {
        id: 'oc-b4',
        index: 4,
        answer: 'away',
        acceptableAnswers: ['away', 'down', 'thin'],
        hint: 'Phrasal verb particle meaning "gradually erodes".',
        explanation: '"Wear away" (or "wear down" / "wear thin") conveys gradual erosion over time.',
        category: 'Phrasal Verb',
      },
      {
        id: 'oc-b5',
        index: 5,
        answer: 'so',
        acceptableAnswers: ['so'],
        hint: 'Purpose structure: "not ___ as to + infinitive".',
        explanation: '"Not so as to..." expresses negative purpose formally in C1 academic writing.',
        category: 'Discourse Linker',
      },
      {
        id: 'oc-b6',
        index: 6,
        answer: 'within',
        acceptableAnswers: ['within', 'in', 'amid'],
        hint: 'Preposition indicating containment inside an environment.',
        explanation: '"Within an increasingly automated environment" provides formal spatial precision.',
        category: 'Preposition',
      },
    ],
  },
  upgrades: [
    {
      id: 'upg-1',
      contextLabel: 'Executive Summary · Business Strategy',
      templateSentence:
        'Although the quarterly figures {{u1}}, we must {{u2}} before expanding into European markets.',
      targets: [
        {
          id: 'u1',
          b1Phrase: 'look really good right now',
          options: [
            {
              phrase: 'appear promising on the surface',
              register: 'C1 Formal · Hedged',
              nuance: 'Signals analytical caution rather than naive optimism.',
              isBestC1: true,
            },
            {
              phrase: 'are super nice today',
              register: 'A2/B1 Conversational',
              nuance: 'Too informal and vague for an executive briefing.',
              isBestC1: false,
            },
            {
              phrase: 'show big money gains',
              register: 'B1 Literal',
              nuance: 'Lacks idiomatic precision and appropriate corporate register.',
              isBestC1: false,
            },
          ],
        },
        {
          id: 'u2',
          b1Phrase: 'think carefully about the risks',
          options: [
            {
              phrase: 'weigh the inherent liabilities',
              register: 'C1 Executive Collocation',
              nuance: 'Precise business lexis showing measured risk assessment.',
              isBestC1: true,
            },
            {
              phrase: 'worry a lot about bad things',
              register: 'B1 Informal',
              nuance: 'Emotionally framed rather than analytical.',
              isBestC1: false,
            },
            {
              phrase: 'do a thinking session',
              register: 'Unnatural Collocation',
              nuance: '"Do a thinking session" is non-idiomatic in English.',
              isBestC1: false,
            },
          ],
        },
      ],
    },
    {
      id: 'upg-2',
      contextLabel: 'Academic Commentary · Urban Policy',
      templateSentence:
        'Expanding cycling infrastructure will {{u1}}, even if some commuters initially {{u2}}.',
      targets: [
        {
          id: 'u1',
          b1Phrase: 'make a very big difference',
          options: [
            {
              phrase: 'yield substantial dividends',
              register: 'C1 Idiomatic Formal',
              nuance: 'Expresses long-term measurable benefit beyond simple "big difference".',
              isBestC1: true,
            },
            {
              phrase: 'make huge changes fast',
              register: 'B1 General',
              nuance: 'Imprecise and lacks academic weight.',
              isBestC1: false,
            },
            {
              phrase: 'give much good results',
              register: 'Grammatically Flawed',
              nuance: '"Much" cannot modify plural countable "results".',
              isBestC1: false,
            },
          ],
        },
        {
          id: 'u2',
          b1Phrase: 'do not like the new rule',
          options: [
            {
              phrase: 'balk at the transition',
              register: 'C1 Lexical Verb',
              nuance: '"Balk at" vividly captures hesitant resistance to change.',
              isBestC1: true,
            },
            {
              phrase: 'say no to it angrily',
              register: 'B1 Literal',
              nuance: 'Overly simplistic and clunky.',
              isBestC1: false,
            },
            {
              phrase: 'refuse the bike road',
              register: 'Awkward Collocation',
              nuance: '"Bike road" is unnatural; C1 uses "cycling infrastructure" or "transition".',
              isBestC1: false,
            },
          ],
        },
      ],
    },
  ],
};

export const INITIAL_LISTENING_LAB: ListeningLabData = {
  id: 'listen-1',
  title: 'The Architecture of Hybrid Work',
  topic: 'Business & Culture',
  format: 'dialogue',
  speakers: [
    { name: 'Clara', role: 'Workplace Sociologist' },
    { name: 'Julian', role: 'Podcast Host' },
  ],
  transcriptLines: [
    {
      speaker: 'Julian',
      text: 'Clara, many executives assumed that once remote tools matured, physical offices would become largely redundant. Yet that narrative hasn’t quite panned out, has it?',
    },
    {
      speaker: 'Clara',
      text: 'Not entirely, no. What we overlooked was the sheer value of serendipitous encounters—those brief corridor conversations that spark ideas you’d never schedule on a calendar.',
    },
    {
      speaker: 'Julian',
      text: 'Fair point, though surely some employees push back against mandates precisely because daily commutes eat into their autonomy.',
    },
    {
      speaker: 'Clara',
      text: 'Without question. Mandating attendance solely out of habit is counterproductive. Organizations that thrive are the ones that treat the office as a magnet rather than a mandate, giving teams a compelling rationale to gather.',
    },
    {
      speaker: 'Julian',
      text: 'So it boils down to intentionality rather than headcount on a Tuesday morning.',
    },
    {
      speaker: 'Clara',
      text: 'Precisely. When presence serves a clear collaborative purpose, resentment dissipates remarkably fast.',
    },
  ],
  dictationExcerptWithPlaceholders:
    'What we overlooked was the sheer value of {{1}}—those brief corridor conversations that {{2}} you’d never schedule on a calendar. Mandating attendance {{3}} habit is counterproductive. Organizations that thrive treat the office as a magnet rather than a mandate, giving teams a {{4}} to gather.',
  dictationBlanks: [
    {
      id: 'db-1',
      index: 1,
      answer: 'serendipitous encounters',
      acceptableAnswers: ['serendipitous encounters'],
      hint: 'Unplanned, fortunate meetings (2 words).',
    },
    {
      id: 'db-2',
      index: 2,
      answer: 'spark ideas',
      acceptableAnswers: ['spark ideas'],
      hint: 'Ignite creative thoughts (2 words).',
    },
    {
      id: 'db-3',
      index: 3,
      answer: 'solely out of',
      acceptableAnswers: ['solely out of'],
      hint: 'Only because of (3 words).',
    },
    {
      id: 'db-4',
      index: 4,
      answer: 'compelling rationale',
      acceptableAnswers: ['compelling rationale'],
      hint: 'A persuasive logical reason (2 words).',
    },
  ],
  questions: [
    {
      id: 'lq-1',
      question: 'What does Julian imply by saying "that narrative hasn’t quite panned out"?',
      options: [
        'Remote software failed technically in most corporations.',
        'Predictions about the complete disappearance of offices proved inaccurate.',
        'Employees unanimously requested a full five-day office return.',
        'Executives deliberately concealed productivity metrics.',
      ],
      correctIndex: 1,
      explanation:
        '"Pan out" means to turn out as expected. Julian uses polite understatement ("hasn’t quite") to note that the predicted demise of physical offices did not materialize.',
    },
    {
      id: 'lq-2',
      question: 'What is Clara’s attitude toward strict return-to-office mandates?',
      options: [
        'She endorses them as essential for mentoring junior staff.',
        'She views them as legally unenforceable in modern economies.',
        'She considers habit-driven mandates ineffective unless presence has a clear purpose.',
        'She believes commuting improves employee focus before meetings.',
      ],
      correctIndex: 2,
      explanation:
        'Clara contrasts "a magnet rather than a mandate," arguing that forcing attendance out of habit breeds resentment, whereas purposeful collaboration dissolves it.',
    },
    {
      id: 'lq-3',
      question: 'When Julian says "So it boils down to intentionality," he is:',
      options: [
        'Challenging Clara’s methodology with counter-evidence.',
        'Distilling Clara’s argument into its core takeaway.',
        'Changing the subject toward budget constraints.',
        'Expressing skepticism about collaborative software.',
      ],
      correctIndex: 1,
      explanation:
        '"Boil down to" is a classic C1 discourse marker used to summarize the essential principle of a preceding explanation.',
    },
  ],
  shadowingPhrases: [
    {
      id: 'sp-1',
      phrase: 'What we overlooked was the sheer value of serendipitous encounters.',
      stressGuide: 'WHAT we over-LOOKED was the SHEER VAL-ue of seren-DIP-itous en-COUN-ters.',
      meaningNote: 'Cleft "What we overlooked was..." creates dramatic rhetorical focus.',
    },
    {
      id: 'sp-2',
      phrase: 'Treat the office as a magnet rather than a mandate.',
      stressGuide: 'TREAT the OF-fice as a MAG-net RA-ther than a MAN-date.',
      meaningNote: 'Alliterative contrast ("magnet" vs "mandate") adds persuasive polish.',
    },
    {
      id: 'sp-3',
      phrase: 'When presence serves a clear purpose, resentment dissipates.',
      stressGuide: 'When PRES-ence serves a CLEAR PUR-pose, re-SENT-ment DIS-si-pates.',
      meaningNote: '"Dissipates" (gradually disappears) elevates simple "goes away".',
    },
  ],
};

export const INITIAL_READING_DATA: ReadingExerciseData = {
  id: 'read-1',
  title: 'Reclaiming the Acoustic Commons',
  domain: 'Urban Architecture & Perception',
  articleParagraphs: [
    'Walk through almost any major metropolis at dusk and you will encounter a pervasive, low-frequency hum—the cumulative soundtrack of ventilation shafts, delivery fleets, and distant rail lines. For decades, urban planners treated sound merely as an inevitable byproduct of density, intervening only when decibel thresholds triggered regulatory alarms. Yet a growing cohort of acoustic architects argues that this reactive posture squanders a vital civic asset.',
    'Rather than pursuing sterile silence—an unattainable and arguably undesirable goal in vibrant neighborhoods—contemporary soundscape design focuses on perceptual masking. By introducing rustling birch canopies or stepped water channels alongside arterial roads, engineers can soften harsh mechanical frequencies without erecting forbidding concrete barriers. In effect, the city’s sonic texture shifts from abrasive intrusion to ambient coherence.',
    'Crucially, such interventions carry tangible public-health ramifications. Longitudinal studies demonstrate that chronic exposure to erratic traffic noise elevates cortisol levels even during sleep, subtly eroding cardiovascular resilience. Conversely, neighborhoods with thoughtfully curated soundscapes report stronger social cohesion, as residents linger in plazas no longer dominated by acoustic fatigue. Reimagining how cities sound, it turns out, is inseparable from rethinking how citizens inhabit shared space.',
  ],
  words: [
    {
      word: 'pervasive',
      lemma: 'pervasive',
      pos: 'adjective',
      ipa: '/pəˈveɪ.sɪv/',
      definition: 'Spreading widely throughout an area or group of people; felt everywhere.',
      collocations: ['pervasive influence', 'pervasive sense of', 'become increasingly pervasive'],
      exampleSentence: 'Smartphone notifications have become a pervasive distraction in lecture halls.',
      miniQuizQuestion: 'Which noun collocates most naturally with "pervasive" in formal prose?',
      miniQuizOptions: ['pervasive influence', 'pervasive chair', 'pervasive quickly'],
      miniQuizCorrectIndex: 0,
    },
    {
      word: 'squanders',
      lemma: 'squander',
      pos: 'verb',
      ipa: '/ˈskwɒn.dər/',
      definition: 'To waste money, time, or an opportunity in a careless or foolish way.',
      collocations: ['squander an opportunity', 'squander resources', 'squander a lead'],
      exampleSentence: 'Failing to invest in preventive maintenance squanders public funds.',
      miniQuizQuestion: 'What is the closest C1 synonym for "squander"?',
      miniQuizOptions: ['conserve', 'fritter away', 'accumulate'],
      miniQuizCorrectIndex: 1,
    },
    {
      word: 'forbidding',
      lemma: 'forbidding',
      pos: 'adjective',
      ipa: '/fəˈbɪd.ɪŋ/',
      definition: 'Appearing unfriendly, harsh, or intimidating in scale or demeanor.',
      collocations: ['forbidding facade', 'forbidding landscape', 'forbidding presence'],
      exampleSentence: 'The fortress’s forbidding walls discouraged any casual approach.',
      miniQuizQuestion: 'In the article, "forbidding concrete barriers" implies structures that feel:',
      miniQuizOptions: ['illegally constructed', 'unwelcoming and oppressive', 'acoustically transparent'],
      miniQuizCorrectIndex: 1,
    },
    {
      word: 'abrasive',
      lemma: 'abrasive',
      pos: 'adjective',
      ipa: '/əˈbreɪ.sɪv/',
      definition: 'Harsh, grating, or rough in manner or sensory quality.',
      collocations: ['abrasive tone', 'abrasive noise', 'abrasive personality'],
      exampleSentence: 'His abrasive remarks alienated potential allies during the summit.',
      miniQuizQuestion: 'Which contrast does the author draw with "abrasive intrusion"?',
      miniQuizOptions: ['sterile silence', 'ambient coherence', 'regulatory alarms'],
      miniQuizCorrectIndex: 1,
    },
    {
      word: 'ramifications',
      lemma: 'ramification',
      pos: 'noun (plural)',
      ipa: '/ˌræm.ɪ.fɪˈkeɪ.ʃənz/',
      definition: 'Complex, often unwelcome or far-reaching consequences of an action or event.',
      collocations: ['far-reaching ramifications', 'ethical ramifications', 'carry ramifications'],
      exampleSentence: 'Delaying grid modernization carries serious economic ramifications.',
      miniQuizQuestion: 'How does "ramifications" differ from simple "results"?',
      miniQuizOptions: [
        'It refers exclusively to mathematical totals.',
        'It implies branching, complex downstream consequences.',
        'It only applies to positive outcomes.',
      ],
      miniQuizCorrectIndex: 1,
    },
    {
      word: 'curated',
      lemma: 'curate',
      pos: 'adjective / past participle',
      ipa: '/kjʊəˈreɪ.tɪd/',
      definition: 'Carefully chosen, arranged, and organized with deliberate aesthetic or functional intent.',
      collocations: ['thoughtfully curated', 'curated collection', 'curated experience'],
      exampleSentence: 'The festival featured a tightly curated lineup of independent filmmakers.',
      miniQuizQuestion: 'Why does the author pair "thoughtfully" with "curated soundscapes"?',
      miniQuizOptions: [
        'To stress intentional, selective acoustic design.',
        'To suggest sounds are locked inside museums.',
        'To criticize artificial water features.',
      ],
      miniQuizCorrectIndex: 0,
    },
  ],
  clozeIntroText: 'Complete the follow-up commentary by selecting the most precise C1 lexical choice for each gap.',
  clozePassage:
    'Municipal authorities are gradually waking {{1}} to the economic value of quieter streetscapes. In Copenhagen, pilot corridors that replaced asphalt with porous rubberized paving saw resident complaints {{2}} by nearly forty percent within six months. Crucially, the initiative did not {{3}} commercial deliveries; instead, it balanced logistical necessity with human wellbeing, setting a {{4}} for mid-sized cities worldwide.',
  clozeItems: [
    {
      id: 'rc-1',
      index: 1,
      options: ['up', 'out', 'over', 'across'],
      correctIndex: 0,
      explanation: '"Wake up to (a reality)" is the standard phrasal verb meaning to become aware of something previously ignored.',
    },
    {
      id: 'rc-2',
      index: 2,
      options: ['dwindle', 'plummet', 'subside', 'evaporate'],
      correctIndex: 1,
      explanation: '"Plummet by nearly forty percent" collocates naturally with sharp, quantifiable percentage drops.',
    },
    {
      id: 'rc-3',
      index: 3,
      options: ['curtail', 'refrain', 'abstain', 'withhold'],
      correctIndex: 0,
      explanation: '"Curtail" (reduce or restrict in extent) fits commercial operations; "refrain" and "abstain" require "from".',
    },
    {
      id: 'rc-4',
      index: 4,
      options: ['precedent', 'tradition', 'sample', 'pretext'],
      correctIndex: 0,
      explanation: '"Set a precedent for" is the exact C1 collocation for establishing a model followed by others.',
    },
  ],
  orderingTitle: 'Cohesion & Discourse Sequencing',
  orderingBlocks: [
    {
      id: 'ob-1',
      label: 'Excerpt I',
      text: 'Historically, municipal noise ordinances relied almost exclusively on punitive fines levied against late-night construction crews.',
      correctPosition: 0,
      discourseCue: 'Opens the historical baseline ("Historically...").',
    },
    {
      id: 'ob-2',
      label: 'Excerpt II',
      text: 'Such enforcement, however, addressed only acute spikes in volume while leaving persistent background roar untouched.',
      correctPosition: 1,
      discourseCue: '"Such enforcement, however..." refers directly back to punitive fines.',
    },
    {
      id: 'ob-3',
      label: 'Excerpt III',
      text: 'Recognizing this blind spot, forward-thinking councils now integrate acoustic modeling at the earliest blueprint stage.',
      correctPosition: 2,
      discourseCue: '"Recognizing this blind spot..." pivots from the flaw to the modern solution.',
    },
    {
      id: 'ob-4',
      label: 'Excerpt IV',
      text: 'As a result, acoustic comfort is evolving from an afterthought into a foundational pillar of urban livability.',
      correctPosition: 3,
      discourseCue: '"As a result..." delivers the concluding synthesis.',
    },
  ],
};

export const INITIAL_WRITING_PROMPT: WritingPrompt = {
  id: 'wp-1',
  taskType: 'Formal Proposal',
  title: 'Modernizing Your Organization’s Hybrid Learning Stipend',
  scenario:
    'Your company’s executive committee is reviewing its annual professional development budget. Write a concise formal proposal (140–220 words) recommending that the firm shift funds from static conference travel toward personalized, cohort-based skills stipends. Include all four target C1 expressions below.',
  wordTargetMin: 140,
  wordTargetMax: 220,
  targetExpressions: [
    {
      id: 'te-1',
      expression: 'In light of',
      matchPatterns: ['in light of'],
      usageNote: 'Formal causal opening ("In light of recent shifts...").',
    },
    {
      id: 'te-2',
      expression: 'yield substantial returns',
      matchPatterns: ['yield substantial returns', 'yields substantial returns', 'yielding substantial returns'],
      usageNote: 'Executive collocation for high-value outcomes.',
    },
    {
      id: 'te-3',
      expression: 'Not only ... but also',
      matchPatterns: ['not only'],
      usageNote: 'Correlative emphasis (try inverting after "Not only" for extra C1 credit!).',
    },
    {
      id: 'te-4',
      expression: 'mitigate the risk of',
      matchPatterns: ['mitigate the risk', 'mitigating the risk', 'mitigates the risk'],
      usageNote: 'Formal risk-management phrasing.',
    },
  ],
};

export const SPEAKING_SCENARIOS: SpeakingScenario[] = [
  {
    id: 'sp-sc-1',
    partLabel: 'CAE Speaking · Part 4',
    title: 'Automation & Meaningful Work',
    examinerRole: 'Senior Cambridge CAE Examiner',
    openingPrompt:
      'Welcome to the discussion. Some economists argue that AI automation will free people from repetitive tasks so they can pursue more creative careers, while others fear a widening skills divide. To what extent do you think societies are prepared for this transition?',
    phraseBank: [
      {
        id: 'pb-1',
        phrase: 'It strikes me that',
        functionLabel: 'Measured Stance',
        matchPatterns: ['it strikes me that', 'strikes me that'],
      },
      {
        id: 'pb-2',
        phrase: 'That said, we ought to bear in mind',
        functionLabel: 'Balanced Concession',
        matchPatterns: ['bear in mind', 'that said'],
      },
      {
        id: 'pb-3',
        phrase: 'hinges largely on',
        functionLabel: 'Causal Precision',
        matchPatterns: ['hinges largely on', 'hinges on'],
      },
    ],
  },
  {
    id: 'sp-sc-2',
    partLabel: 'CAE Speaking · Part 3',
    title: 'Revitalizing Regional Rail vs. Urban Highways',
    examinerRole: 'Cambridge Policy Panel Examiner',
    openingPrompt:
      'Imagine a metropolitan region has a fixed infrastructure grant. Would investing primarily in high-speed regional rail yield greater long-term benefits than widening commuter highways? Walk me through your reasoning.',
    phraseBank: [
      {
        id: 'pb-4',
        phrase: 'From a long-term standpoint',
        functionLabel: 'Strategic Framing',
        matchPatterns: ['long-term standpoint', 'from a long-term'],
      },
      {
        id: 'pb-5',
        phrase: 'While there is merit in',
        functionLabel: 'Polite Counterpoint',
        matchPatterns: ['while there is merit', 'there is merit in'],
      },
      {
        id: 'pb-6',
        phrase: 'tip the scales in favor of',
        functionLabel: 'C1 Idiom',
        matchPatterns: ['tip the scales', 'tips the scales'],
      },
    ],
  },
];
