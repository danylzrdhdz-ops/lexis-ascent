import type { CEFRLevel, ModuleId } from '../types';

export const COURSE_LEVELS: CEFRLevel[] = ['B1', 'B1+', 'B2', 'B2+', 'C1'];

export const LEVEL_INFO: Record<CEFRLevel, { name: string; description: string }> = {
  B1: {
    name: 'Intermedio',
    description: 'Te comunicas en situaciones cotidianas, viajes y trabajo con frases sencillas y conectadas.',
  },
  'B1+': {
    name: 'Intermedio alto',
    description: 'Das opiniones, cuentas experiencias y entiendes la idea principal de audios y textos reales.',
  },
  B2: {
    name: 'Avanzado',
    description: 'Debates con fluidez, entiendes noticias y escribes textos claros y detallados.',
  },
  'B2+': {
    name: 'Avanzado alto',
    description: 'Usas el inglés con precisión en reuniones, presentaciones y contextos académicos.',
  },
  C1: {
    name: 'Dominio operativo',
    description: 'Te expresas con naturalidad y matices, al nivel que exigen Cambridge C1 e IELTS 7+.',
  },
};

export type LessonSkill = ModuleId;

export interface CourseLesson {
  id: string;
  unitId: string;
  level: CEFRLevel;
  skill: LessonSkill;
  title: string;
  /** English topic sent to the AI generators */
  topic: string;
  minutes: number;
}

export interface CourseUnit {
  id: string;
  level: CEFRLevel;
  number: number;
  title: string;
  topic: string;
  grammarFocus: string;
  /** Opening line the AI teacher uses in this unit's conversation class */
  classOpener: string;
  lessons: CourseLesson[];
}

export const SKILL_META: Record<LessonSkill, { label: string; verb: string }> = {
  reading: { label: 'Lectura y vocabulario', verb: 'Lee y aprende palabras nuevas' },
  listening: { label: 'Comprensión auditiva', verb: 'Escucha, dicta y repite' },
  grammar: { label: 'Gramática en contexto', verb: 'Practica la estructura de la unidad' },
  speaking: { label: 'Clase de conversación', verb: 'Habla con tu profesor IA' },
  writing: { label: 'Escritura guiada', verb: 'Escribe y recibe corrección' },
};

const LESSON_ORDER: LessonSkill[] = ['reading', 'listening', 'grammar', 'speaking', 'writing'];
const LESSON_MINUTES: Record<LessonSkill, number> = {
  reading: 15,
  listening: 15,
  grammar: 15,
  speaking: 20,
  writing: 20,
};

const UNIT_SEED: Record<
  CEFRLevel,
  Array<{ title: string; topic: string; grammarFocus: string; classOpener: string }>
> = {
  B1: [
    {
      title: 'Mi vida diaria',
      topic: 'Daily Routines & Habits',
      grammarFocus: 'Present simple vs. continuous',
      classOpener: "Let's start easy: what does a normal weekday look like for you, from the moment you wake up?",
    },
    {
      title: 'De viaje',
      topic: 'Travel & Tourism',
      grammarFocus: 'Past simple vs. present perfect',
      classOpener: 'Tell me about the best trip you have ever taken. Where did you go and what made it special?',
    },
    {
      title: 'Trabajo y profesiones',
      topic: 'Work & Careers',
      grammarFocus: 'Modals of obligation & advice',
      classOpener: 'What do you do for a living, or what would you like to do? What do you enjoy most about it?',
    },
    {
      title: 'Salud y bienestar',
      topic: 'Health & Wellbeing',
      grammarFocus: 'First conditional & future forms',
      classOpener: 'What do you usually do to stay healthy, and is there a habit you would like to change?',
    },
  ],
  'B1+': [
    {
      title: 'Tecnología cotidiana',
      topic: 'Technology in Everyday Life',
      grammarFocus: 'Comparatives, superlatives & quantifiers',
      classOpener: 'Which app or gadget could you not live without, and why?',
    },
    {
      title: 'Comida y cultura',
      topic: 'Food & Culture',
      grammarFocus: 'Used to / would for past habits',
      classOpener: 'Describe a traditional dish from your country. How is it made and when do people eat it?',
    },
    {
      title: 'Educación y aprendizaje',
      topic: 'Education & Learning',
      grammarFocus: 'Gerunds & infinitives',
      classOpener: 'Think about your best teacher ever. What did they do differently?',
    },
    {
      title: 'Dinero y compras',
      topic: 'Money & Shopping',
      grammarFocus: 'Second conditional',
      classOpener: 'If you suddenly received a thousand dollars, what would you spend it on?',
    },
  ],
  B2: [
    {
      title: 'Medios y noticias',
      topic: 'Media & News Literacy',
      grammarFocus: 'Reported speech',
      classOpener: 'Where do you get your news from, and how do you know if a story is reliable?',
    },
    {
      title: 'Medio ambiente',
      topic: 'Environment & Climate Change',
      grammarFocus: 'Passive voice in all tenses',
      classOpener: 'What environmental problem worries you most in the city or region where you live?',
    },
    {
      title: 'Ciudades y vivienda',
      topic: 'Cities, Housing & Urban Life',
      grammarFocus: 'Relative clauses (defining & non-defining)',
      classOpener: 'Would you rather live in a big city or a small town? Convince me.',
    },
    {
      title: 'Relaciones y sociedad',
      topic: 'Relationships & Society',
      grammarFocus: 'Third & mixed conditionals',
      classOpener: 'How have friendships changed now that so much of our social life happens online?',
    },
  ],
  'B2+': [
    {
      title: 'Negocios y emprendimiento',
      topic: 'Business & Entrepreneurship',
      grammarFocus: 'Linking words for contrast & concession',
      classOpener: 'If you could start any business tomorrow, what would it be and who would your customers be?',
    },
    {
      title: 'Ciencia e innovación',
      topic: 'Science & Innovation',
      grammarFocus: 'Future perfect & future continuous',
      classOpener: 'Which scientific breakthrough do you think will change our lives most in the next twenty years?',
    },
    {
      title: 'Arte y creatividad',
      topic: 'Arts & Creativity',
      grammarFocus: 'Participle clauses',
      classOpener: 'Is creativity something you are born with, or can it be learned? What do you think?',
    },
    {
      title: 'Retos globales',
      topic: 'Global Challenges & Migration',
      grammarFocus: 'Advanced modals of deduction',
      classOpener: 'What do you think is the biggest challenge the world will face in the coming decade?',
    },
  ],
  C1: [
    {
      title: 'Liderazgo y negociación',
      topic: 'Leadership & Negotiation',
      grammarFocus: 'Inversion for emphasis',
      classOpener: 'What separates a good manager from a truly great leader, in your experience?',
    },
    {
      title: 'Ética de la inteligencia artificial',
      topic: 'Ethics of Artificial Intelligence',
      grammarFocus: 'Cleft sentences',
      classOpener: 'Should there be limits on what AI is allowed to decide for us? Where would you draw the line?',
    },
    {
      title: 'Economía del comportamiento',
      topic: 'Behavioural Economics',
      grammarFocus: 'Hedging & softening language',
      classOpener: 'Why do you think people so often make financial decisions that are not in their best interest?',
    },
    {
      title: 'Debate y persuasión',
      topic: 'Public Discourse & Persuasion',
      grammarFocus: 'Nominalisation & formal register',
      classOpener: 'What makes a speech or argument genuinely persuasive rather than just loud?',
    },
  ],
};

export const COURSE_UNITS: CourseUnit[] = COURSE_LEVELS.flatMap((level) =>
  UNIT_SEED[level].map((seed, idx) => {
    const unitId = `${level}-u${idx + 1}`;
    return {
      id: unitId,
      level,
      number: idx + 1,
      ...seed,
      lessons: LESSON_ORDER.map((skill) => ({
        id: `${unitId}-${skill}`,
        unitId,
        level,
        skill,
        title: skill === 'grammar' ? seed.grammarFocus : `${SKILL_META[skill].label}: ${seed.title.toLowerCase()}`,
        topic: skill === 'grammar' ? `${seed.topic} — ${seed.grammarFocus}` : seed.topic,
        minutes: LESSON_MINUTES[skill],
      })),
    };
  })
);

export const ALL_LESSONS: CourseLesson[] = COURSE_UNITS.flatMap((u) => u.lessons);

export function findLesson(id: string): CourseLesson | undefined {
  return ALL_LESSONS.find((l) => l.id === id);
}

export function findUnit(id: string): CourseUnit | undefined {
  return COURSE_UNITS.find((u) => u.id === id);
}

export function unitsForLevel(level: CEFRLevel): CourseUnit[] {
  return COURSE_UNITS.filter((u) => u.level === level);
}

export interface CourseProgress {
  currentLevel: CEFRLevel;
  levelPercent: number;
  nextLesson: CourseLesson | null;
  completedLevels: CEFRLevel[];
  lessonsDone: number;
  lessonsTotal: number;
}

export function computeCourseProgress(
  startLevel: CEFRLevel,
  completions: Record<string, string>
): CourseProgress {
  const startIdx = COURSE_LEVELS.indexOf(startLevel);
  const completedLevels = COURSE_LEVELS.filter((lvl) =>
    ALL_LESSONS.filter((l) => l.level === lvl).every((l) => completions[l.id])
  );

  let currentLevel: CEFRLevel = COURSE_LEVELS[COURSE_LEVELS.length - 1];
  for (let i = startIdx; i < COURSE_LEVELS.length; i++) {
    if (!completedLevels.includes(COURSE_LEVELS[i])) {
      currentLevel = COURSE_LEVELS[i];
      break;
    }
  }

  const levelLessons = ALL_LESSONS.filter((l) => l.level === currentLevel);
  const done = levelLessons.filter((l) => completions[l.id]).length;
  const nextLesson =
    ALL_LESSONS.slice(ALL_LESSONS.findIndex((l) => l.level === startLevel)).find((l) => !completions[l.id]) ??
    null;

  return {
    currentLevel,
    levelPercent: Math.round((done / levelLessons.length) * 100),
    nextLesson,
    completedLevels,
    lessonsDone: Object.keys(completions).length,
    lessonsTotal: ALL_LESSONS.length,
  };
}
