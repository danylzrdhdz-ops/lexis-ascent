import type { CEFRLevel } from '../types';

export interface PlacementQuestion {
  id: string;
  band: CEFRLevel;
  prompt: string;
  options: string[];
  correctIndex: number;
}

/** 15 questions, 3 per band, ordered from easiest to hardest. */
export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pt-1',
    band: 'B1',
    prompt: 'I ___ to the gym three times a week.',
    options: ['go', 'am going', 'goes', 'going'],
    correctIndex: 0,
  },
  {
    id: 'pt-2',
    band: 'B1',
    prompt: 'Have you ever ___ to Canada?',
    options: ['went', 'been', 'go', 'gone to'],
    correctIndex: 1,
  },
  {
    id: 'pt-3',
    band: 'B1',
    prompt: "If it rains tomorrow, we ___ the picnic.",
    options: ['cancel', 'would cancel', "'ll cancel", 'cancelled'],
    correctIndex: 2,
  },
  {
    id: 'pt-4',
    band: 'B1+',
    prompt: 'When I was a child, I ___ play football every Saturday.',
    options: ['was used to', 'used to', 'use to', 'am used to'],
    correctIndex: 1,
  },
  {
    id: 'pt-5',
    band: 'B1+',
    prompt: "She's really looking forward ___ her family next month.",
    options: ['to see', 'seeing', 'to seeing', 'see'],
    correctIndex: 2,
  },
  {
    id: 'pt-6',
    band: 'B1+',
    prompt: 'If I ___ more time, I would learn to play the piano.',
    options: ['have', 'had', 'would have', 'will have'],
    correctIndex: 1,
  },
  {
    id: 'pt-7',
    band: 'B2',
    prompt: 'The new bridge ___ by the end of next year.',
    options: ['will have been built', 'will build', 'is building', 'has been built'],
    correctIndex: 0,
  },
  {
    id: 'pt-8',
    band: 'B2',
    prompt: 'He told me that he ___ the report the day before.',
    options: ['has finished', 'had finished', 'finishes', 'was finish'],
    correctIndex: 1,
  },
  {
    id: 'pt-9',
    band: 'B2',
    prompt: 'Choose the best word: The company decided to ___ the meeting until Friday.',
    options: ['put off', 'put up', 'put out', 'put across'],
    correctIndex: 0,
  },
  {
    id: 'pt-10',
    band: 'B2+',
    prompt: 'If she had taken the job in London, she ___ in England now.',
    options: ['would live', 'would be living', 'will be living', 'had lived'],
    correctIndex: 1,
  },
  {
    id: 'pt-11',
    band: 'B2+',
    prompt: '___ the bad weather, the event was a huge success.',
    options: ['Although', 'Despite', 'However', 'Even though'],
    correctIndex: 1,
  },
  {
    id: 'pt-12',
    band: 'B2+',
    prompt: 'He ___ have left already — his coat is still here.',
    options: ["mustn't", "can't", "shouldn't", "needn't"],
    correctIndex: 1,
  },
  {
    id: 'pt-13',
    band: 'C1',
    prompt: '___ had I arrived than the phone started ringing.',
    options: ['Hardly', 'No sooner', 'Barely', 'Scarcely'],
    correctIndex: 1,
  },
  {
    id: 'pt-14',
    band: 'C1',
    prompt: "It was only after the merger ___ the scale of the debt became clear.",
    options: ['when', 'which', 'that', 'what'],
    correctIndex: 2,
  },
  {
    id: 'pt-15',
    band: 'C1',
    prompt: 'Choose the most natural collocation: The proposal ___ widespread criticism.',
    options: ['made', 'drew', 'did', 'took'],
    correctIndex: 1,
  },
];

export function levelFromPlacementScore(correct: number): CEFRLevel {
  if (correct >= 13) return 'C1';
  if (correct >= 11) return 'B2+';
  if (correct >= 9) return 'B2';
  if (correct >= 6) return 'B1+';
  return 'B1';
}
