import type { CEFRLevel, LiveClassSession } from '../types';

/** Fictional AI teacher personas. Every class is run by the AI tutor. */
export const TEACHERS = [
  { name: 'Emma', accent: 'británico', city: 'Londres' },
  { name: 'Marcus', accent: 'estadounidense', city: 'Chicago' },
  { name: 'Aisha', accent: 'canadiense', city: 'Toronto' },
  { name: 'Liam', accent: 'australiano', city: 'Sídney' },
  { name: 'Grace', accent: 'irlandés', city: 'Dublín' },
];

interface ClassTemplate {
  title: string;
  topic: string;
  levels: CEFRLevel[];
  openingLine: string;
}

const CLASS_TEMPLATES: ClassTemplate[] = [
  {
    title: 'Small talk sin miedo',
    topic: 'Small talk & first impressions',
    levels: ['B1', 'B1+'],
    openingLine: "Imagine we've just met at a conference coffee break. Introduce yourself and ask me something!",
  },
  {
    title: 'Entrevista de trabajo',
    topic: 'Job interviews',
    levels: ['B1+', 'B2', 'B2+'],
    openingLine: "Thanks for coming in today. To start, could you tell me a little about yourself and your experience?",
  },
  {
    title: 'En el aeropuerto y el hotel',
    topic: 'Travel situations: airports & hotels',
    levels: ['B1', 'B1+'],
    openingLine: "Good evening, welcome to the Grand Hotel. Do you have a reservation with us?",
  },
  {
    title: 'Reuniones en inglés',
    topic: 'Business meetings & giving opinions',
    levels: ['B2', 'B2+', 'C1'],
    openingLine: "Let's get started. The first item on the agenda is whether our team should move to a four-day week. What's your view?",
  },
  {
    title: 'Series, cine y música',
    topic: 'Movies, series & music',
    levels: ['B1', 'B1+', 'B2'],
    openingLine: "What's the last series or film that you really couldn't stop watching? Tell me about it — no spoilers!",
  },
  {
    title: 'Debate: tecnología y trabajo',
    topic: 'Debate: remote work and technology',
    levels: ['B2', 'B2+', 'C1'],
    openingLine: "Here's our motion for today: 'Remote work does more harm than good.' Do you agree or disagree, and why?",
  },
  {
    title: 'Presentaciones efectivas',
    topic: 'Presentations & public speaking',
    levels: ['B2+', 'C1'],
    openingLine: "You have one minute to pitch a product or idea you believe in. Ready? Go whenever you like.",
  },
  {
    title: 'Pronunciación y entonación',
    topic: 'Pronunciation, stress & intonation in everyday phrases',
    levels: ['B1', 'B1+', 'B2'],
    openingLine: "Today we'll work on sounding natural. Tell me about your weekend plans, and I'll help with rhythm and stress.",
  },
  {
    title: 'Atención al cliente',
    topic: 'Customer service & complaints',
    levels: ['B1+', 'B2'],
    openingLine: "Hello, thanks for calling customer support. How can I help you today?",
  },
  {
    title: 'Preparación Cambridge C1 / IELTS',
    topic: 'Cambridge C1 & IELTS speaking exam practice',
    levels: ['B2+', 'C1'],
    openingLine: "Let's practise exam-style. Some people say cities should ban cars from their centres. How far do you agree?",
  },
];

export interface ScheduledClass extends LiveClassSession {
  startsAt: Date;
  status: 'live' | 'upcoming';
  teacherCity: string;
}

/**
 * A new class starts every 30 minutes for every level, 24/7. The class of the
 * current slot is "live" (joinable) for its whole 30 minutes.
 */
export function buildSchedule(now: Date, slots = 4): ScheduledClass[] {
  const slotMs = 30 * 60 * 1000;
  const firstSlot = Math.floor(now.getTime() / slotMs) * slotMs;
  const levels: CEFRLevel[] = ['B1', 'B1+', 'B2', 'B2+', 'C1'];
  const out: ScheduledClass[] = [];
  for (let i = 0; i < slots; i++) {
    const start = firstSlot + i * slotMs;
    const slotIndex = start / slotMs;
    levels.forEach((level, levelIdx) => {
      const options = CLASS_TEMPLATES.filter((t) => t.levels.includes(level));
      const tpl = options[slotIndex % options.length];
      const teacher = TEACHERS[(slotIndex + levelIdx) % TEACHERS.length];
      out.push({
        id: `live-${slotIndex}-${level}`,
        title: tpl.title,
        topic: tpl.topic,
        level,
        teacherName: teacher.name,
        teacherCity: teacher.city,
        openingLine: tpl.openingLine,
        startsAt: new Date(start),
        status: i === 0 ? 'live' : 'upcoming',
      });
    });
  }
  return out;
}
