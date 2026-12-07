import { useState, useEffect, useCallback } from 'react';
import type {
  CEFRLevel,
  ClassRecord,
  LearnerProfile,
  KeyWordTransformation,
  MistakeLogItem,
  ModuleId,
  SavedVocabItem,
  UserProgressState,
} from '../types';

const STORAGE_KEY = 'lexis_ascent_progress_v1';

/** Local calendar date as YYYY-MM-DD (not UTC, so evenings in the Americas stay on the same day). */
export function localIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayIso(): string {
  return localIsoDate(new Date());
}

function getYesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localIsoDate(d);
}

const DEFAULT_STATE: UserProgressState = {
  xp: 60,
  streakDays: 1,
  lastActiveDate: getTodayIso(),
  completedIds: [],
  savedVocab: [
    {
      word: 'pervasive',
      pos: 'adjective',
      ipa: '/pəˈveɪ.sɪv/',
      definition: 'Spreading widely throughout an area or group of people; felt everywhere.',
      collocations: ['pervasive influence', 'pervasive sense of'],
      exampleSentence: 'Smartphone notifications have become a pervasive distraction in lecture halls.',
      savedAt: Date.now(),
    },
  ],
  mistakeLog: [],
  injectedTransformations: [],
  profile: null,
  lessonCompletions: {},
  activityLog: {},
  classHistory: [],
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function loadInitialState(): UserProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<UserProgressState>;
    const today = getTodayIso();
    const yesterday = getYesterdayIso();
    let streak = parsed.streakDays ?? 1;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      streak = parsed.lastActiveDate === yesterday ? streak + 1 : 1;
    }
    return {
      xp: typeof parsed.xp === 'number' ? parsed.xp : DEFAULT_STATE.xp,
      streakDays: streak,
      lastActiveDate: today,
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      savedVocab: Array.isArray(parsed.savedVocab) ? parsed.savedVocab : DEFAULT_STATE.savedVocab,
      mistakeLog: Array.isArray(parsed.mistakeLog) ? parsed.mistakeLog : [],
      injectedTransformations: Array.isArray(parsed.injectedTransformations)
        ? parsed.injectedTransformations
        : [],
      profile: isRecord(parsed.profile) ? (parsed.profile as unknown as LearnerProfile) : null,
      lessonCompletions: isRecord(parsed.lessonCompletions)
        ? (parsed.lessonCompletions as Record<string, string>)
        : {},
      activityLog: isRecord(parsed.activityLog) ? (parsed.activityLog as Record<string, number>) : {},
      classHistory: Array.isArray(parsed.classHistory) ? parsed.classHistory : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function computeCEFRFromXP(xp: number): {
  level: CEFRLevel;
  cambridgeScale: number;
  nextThreshold: number;
  progressPercent: number;
} {
  if (xp < 150) {
    return {
      level: 'B1',
      cambridgeScale: Math.min(152, 142 + Math.round((xp / 150) * 10)),
      nextThreshold: 150,
      progressPercent: Math.round((xp / 150) * 100),
    };
  }
  if (xp < 320) {
    return {
      level: 'B1+',
      cambridgeScale: Math.min(162, 153 + Math.round(((xp - 150) / 170) * 9)),
      nextThreshold: 320,
      progressPercent: Math.round(((xp - 150) / 170) * 100),
    };
  }
  if (xp < 520) {
    return {
      level: 'B2',
      cambridgeScale: Math.min(173, 163 + Math.round(((xp - 320) / 200) * 10)),
      nextThreshold: 520,
      progressPercent: Math.round(((xp - 320) / 200) * 100),
    };
  }
  if (xp < 780) {
    return {
      level: 'B2+',
      cambridgeScale: Math.min(179, 174 + Math.round(((xp - 520) / 260) * 5)),
      nextThreshold: 780,
      progressPercent: Math.round(((xp - 520) / 260) * 100),
    };
  }
  return {
    level: 'C1',
    cambridgeScale: Math.min(205, 180 + Math.round((xp - 780) / 35)),
    nextThreshold: 1000,
    progressPercent: 100,
  };
}

export function useProgressStore() {
  const [state, setState] = useState<UserProgressState>(() => loadInitialState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const awardXP = useCallback((amount: number, exerciseId?: string) => {
    setState((prev) => {
      const alreadyCompleted = exerciseId ? prev.completedIds.includes(exerciseId) : false;
      const effectiveXp = alreadyCompleted ? Math.max(5, Math.round(amount * 0.25)) : amount;
      const updatedCompleted =
        exerciseId && !alreadyCompleted ? [...prev.completedIds, exerciseId] : prev.completedIds;
      const today = getTodayIso();
      return {
        ...prev,
        xp: prev.xp + effectiveXp,
        lastActiveDate: today,
        completedIds: updatedCompleted,
        activityLog: { ...prev.activityLog, [today]: (prev.activityLog[today] ?? 0) + effectiveXp },
      };
    });
  }, []);

  const toggleSaveVocab = useCallback((item: Omit<SavedVocabItem, 'savedAt'>) => {
    setState((prev) => {
      const exists = prev.savedVocab.some((v) => v.word.toLowerCase() === item.word.toLowerCase());
      if (exists) {
        return {
          ...prev,
          savedVocab: prev.savedVocab.filter((v) => v.word.toLowerCase() !== item.word.toLowerCase()),
        };
      }
      return {
        ...prev,
        savedVocab: [{ ...item, savedAt: Date.now() }, ...prev.savedVocab],
      };
    });
  }, []);

  const logMistake = useCallback(
    (entry: { module: ModuleId; prompt: string; userAnswer: string; correction: string; rule: string }) => {
      setState((prev) => {
        const item: MistakeLogItem = {
          id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ...entry,
          createdAt: Date.now(),
        };
        return {
          ...prev,
          mistakeLog: [item, ...prev.mistakeLog].slice(0, 40),
        };
      });
    },
    []
  );

  const injectTransformationsFromSpeaking = useCallback((items: KeyWordTransformation[]) => {
    if (!items || items.length === 0) return;
    setState((prev) => {
      const tagged = items.map((t, idx) => ({
        ...t,
        id: `sp-kwt-${Date.now()}-${idx}`,
        source: 'speaking_mistake' as const,
      }));
      return {
        ...prev,
        injectedTransformations: [...tagged, ...prev.injectedTransformations].slice(0, 9),
      };
    });
  }, []);

  const clearMistake = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      mistakeLog: prev.mistakeLog.filter((m) => m.id !== id),
    }));
  }, []);

  const resetProgress = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState({ ...DEFAULT_STATE, lastActiveDate: getTodayIso() });
  }, []);

  const completeOnboarding = useCallback((profile: LearnerProfile) => {
    setState((prev) => ({ ...prev, profile }));
  }, []);

  const updateProfile = useCallback((patch: Partial<LearnerProfile>) => {
    setState((prev) => (prev.profile ? { ...prev, profile: { ...prev.profile, ...patch } } : prev));
  }, []);

  const completeLesson = useCallback((lessonId: string) => {
    setState((prev) => {
      if (prev.lessonCompletions[lessonId]) return prev;
      return { ...prev, lessonCompletions: { ...prev.lessonCompletions, [lessonId]: getTodayIso() } };
    });
  }, []);

  const recordClass = useCallback((record: Omit<ClassRecord, 'date'>) => {
    setState((prev) => ({
      ...prev,
      classHistory: [{ ...record, date: getTodayIso() }, ...prev.classHistory].slice(0, 50),
    }));
  }, []);

  return {
    state,
    cefrInfo: computeCEFRFromXP(state.xp),
    awardXP,
    toggleSaveVocab,
    logMistake,
    injectTransformationsFromSpeaking,
    clearMistake,
    resetProgress,
    completeOnboarding,
    updateProfile,
    completeLesson,
    recordClass,
  };
}

/** ISO dates (YYYY-MM-DD) for Monday..Sunday of the current week. */
export function currentWeekDates(): string[] {
  const now = new Date();
  const day = (now.getDay() + 6) % 7; // 0 = Monday
  const monday = new Date(now);
  monday.setDate(now.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return localIsoDate(d);
  });
}
