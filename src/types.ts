export type CEFRLevel = 'B1' | 'B1+' | 'B2' | 'B2+' | 'C1';

export type ModuleId = 'grammar' | 'listening' | 'reading' | 'writing' | 'speaking';

export interface KeyWordTransformation {
  id: string;
  b1Sentence: string;
  keyword: string;
  targetPrefix: string;
  targetSuffix: string;
  modelAnswer: string;
  acceptableAnswers: string[];
  hint: string;
  grammarRule: string;
  source?: 'standard' | 'speaking_mistake';
}

export interface TransformationGradeResult {
  isCorrect: boolean;
  score: number; // 0 to 2 (Cambridge CAE style: 0, 1, 2)
  userFullSentence: string;
  idealSentence: string;
  diffTokens: Array<{
    text: string;
    status: 'match' | 'missing' | 'extra' | 'replaced';
  }>;
  explanation: string;
  grammarRule: string;
  xpEarned: number;
}

export interface OpenClozeBlank {
  id: string;
  index: number;
  answer: string;
  acceptableAnswers: string[];
  hint: string;
  explanation: string;
  category: string; // e.g., "Preposition", "Discourse Linker", "Phrasal Verb"
}

export interface OpenClozeExercise {
  id: string;
  title: string;
  topic: string;
  /** Segments alternating prose and blank placeholders marked as {{1}}, {{2}}, etc. */
  textWithPlaceholders: string;
  blanks: OpenClozeBlank[];
}

export interface UpgradeOption {
  phrase: string;
  register: string;
  nuance: string;
  isBestC1: boolean;
}

export interface UpgradeTarget {
  id: string;
  b1Phrase: string;
  options: UpgradeOption[];
}

export interface SentenceUpgradeExercise {
  id: string;
  contextLabel: string;
  /** Sentence containing {{id}} markers for clickable B1 phrases */
  templateSentence: string;
  targets: UpgradeTarget[];
}

export interface GrammarSet {
  transformations: KeyWordTransformation[];
  openCloze: OpenClozeExercise;
  upgrades: SentenceUpgradeExercise[];
}

export interface DictationBlank {
  id: string;
  index: number;
  answer: string;
  acceptableAnswers: string[];
  hint: string;
}

export interface ListeningQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ShadowingPhrase {
  id: string;
  phrase: string;
  stressGuide: string;
  meaningNote: string;
}

export interface ListeningLabData {
  id: string;
  title: string;
  topic: string;
  format: 'dialogue' | 'monologue';
  speakers: Array<{ name: string; role: string }>;
  transcriptLines: Array<{ speaker: string; text: string }>;
  dictationExcerptWithPlaceholders: string;
  dictationBlanks: DictationBlank[];
  questions: ListeningQuestion[];
  shadowingPhrases: ShadowingPhrase[];
}

export interface ShadowingFeedback {
  transcript: string;
  accuracyScore: number;
  fluencyFeedback: string;
  pronunciationTips: string[];
  xpEarned: number;
}

export interface ReadingWord {
  word: string;
  lemma: string;
  pos: string;
  ipa: string;
  definition: string;
  collocations: string[];
  exampleSentence: string;
  miniQuizQuestion: string;
  miniQuizOptions: string[];
  miniQuizCorrectIndex: number;
}

export interface ReadingClozeItem {
  id: string;
  index: number;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ReadingOrderBlock {
  id: string;
  label: string;
  text: string;
  correctPosition: number; // 0-indexed
  discourseCue: string;
}

export interface ReadingExerciseData {
  id: string;
  title: string;
  domain: string;
  /** Main ~250 word text; target vocabulary words match `words[].word` */
  articleParagraphs: string[];
  words: ReadingWord[];
  clozeIntroText: string;
  /** Text with {{1}}, {{2}}, etc. for Multiple Choice Cloze */
  clozePassage: string;
  clozeItems: ReadingClozeItem[];
  orderingTitle: string;
  orderingBlocks: ReadingOrderBlock[];
}

export interface WritingPrompt {
  id: string;
  taskType: 'Formal Proposal' | 'Opinion Essay' | 'Persuasive Executive Email' | 'Editorial Review';
  title: string;
  scenario: string;
  wordTargetMin: number;
  wordTargetMax: number;
  targetExpressions: Array<{
    id: string;
    expression: string;
    matchPatterns: string[];
    usageNote: string;
  }>;
}

export interface WritingUpgradeItem {
  id: string;
  b1Segment: string;
  c1Replacement: string;
  category: string;
  rationale: string;
}

export interface WritingEvaluation {
  cefrBand: CEFRLevel;
  cambridgeScore: number; // 140 - 210
  overallSummary: string;
  criteria: {
    content: number;
    communicativeAchievement: number;
    organisation: number;
    language: number;
  };
  upgrades: WritingUpgradeItem[];
  xpEarned: number;
}

export interface SpeakingScenario {
  id: string;
  partLabel: string;
  title: string;
  examinerRole: string;
  openingPrompt: string;
  phraseBank: Array<{
    id: string;
    phrase: string;
    functionLabel: string;
    matchPatterns: string[];
  }>;
}

export interface SpeakingTurn {
  id: string;
  speaker: 'examiner' | 'candidate';
  text: string;
  timestamp: number;
  usedPhrases?: string[];
}

export interface SpeakingSessionSummary {
  cefrBand: CEFRLevel;
  cambridgeScore: number;
  fluencyNote: string;
  lexicalNote: string;
  grammarNote: string;
  detectedMistakes: Array<{
    originalSlip: string;
    c1Correction: string;
    rule: string;
  }>;
  generatedTransformations: KeyWordTransformation[];
  xpEarned: number;
}

export interface SavedVocabItem {
  word: string;
  pos: string;
  ipa: string;
  definition: string;
  collocations: string[];
  exampleSentence: string;
  savedAt: number;
}

export interface MistakeLogItem {
  id: string;
  module: ModuleId;
  prompt: string;
  userAnswer: string;
  correction: string;
  rule: string;
  createdAt: number;
}

export type LearningGoal = 'work' | 'travel' | 'exam' | 'studies' | 'personal';

export interface LearnerProfile {
  name: string;
  goal: LearningGoal;
  /** Lessons per week the learner commits to */
  weeklyLessonGoal: number;
  /** Level assigned by the placement test (or chosen manually) */
  startLevel: CEFRLevel;
  placementScore: number | null;
  createdAt: number;
}

export interface ClassRecord {
  id: string;
  title: string;
  topic: string;
  date: string;
  score: number;
}

export interface UserProgressState {
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  completedIds: string[];
  savedVocab: SavedVocabItem[];
  mistakeLog: MistakeLogItem[];
  injectedTransformations: KeyWordTransformation[];
  profile: LearnerProfile | null;
  /** lessonId -> ISO date of completion */
  lessonCompletions: Record<string, string>;
  /** ISO date -> XP earned that day */
  activityLog: Record<string, number>;
  classHistory: ClassRecord[];
}

/* ---------------------------- Live classes ---------------------------- */

export interface ClassTurn {
  id: string;
  speaker: 'teacher' | 'student';
  text: string;
  correction?: ClassCorrection | null;
}

export interface ClassCorrection {
  original: string;
  corrected: string;
  explanationEs: string;
}

export interface ClassFeedback {
  score: number; // 1-10
  summaryEs: string;
  strengthsEs: string[];
  improvementsEs: string[];
  newVocabulary: Array<{ word: string; meaningEs: string; example: string }>;
  mistakes: ClassCorrection[];
  xpEarned: number;
}

export interface LiveClassSession {
  id: string;
  title: string;
  topic: string;
  level: CEFRLevel;
  teacherName: string;
  openingLine: string;
  /** Set when the class belongs to a course lesson */
  lessonId?: string;
}
