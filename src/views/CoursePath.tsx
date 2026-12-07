import React, { useState } from 'react';
import { BookOpen, Check, Headphones, Lock, MessageSquare, PenTool, Sparkles } from 'lucide-react';
import type { CEFRLevel, ModuleId } from '../types';
import {
  COURSE_LEVELS,
  LEVEL_INFO,
  SKILL_META,
  unitsForLevel,
  type CourseLesson,
  type CourseProgress,
} from '../data/course';

interface CoursePathProps {
  progress: CourseProgress;
  lessonCompletions: Record<string, string>;
  onStartLesson: (lesson: CourseLesson) => void;
}

const SKILL_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  reading: BookOpen,
  listening: Headphones,
  grammar: Sparkles,
  speaking: MessageSquare,
  writing: PenTool,
};

export const CoursePath: React.FC<CoursePathProps> = ({ progress, lessonCompletions, onStartLesson }) => {
  const [level, setLevel] = useState<CEFRLevel>(progress.currentLevel);
  const currentIdx = COURSE_LEVELS.indexOf(progress.currentLevel);
  const levelIdx = COURSE_LEVELS.indexOf(level);
  const locked = levelIdx > currentIdx;
  const units = unitsForLevel(level);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Mi curso</h1>
        <p className="text-slate-600 mt-1">
          Cada nivel tiene 4 unidades. Completa las 5 lecciones de cada unidad para avanzar y obtener tu certificado.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Niveles">
        {COURSE_LEVELS.map((lvl, i) => {
          const done = progress.completedLevels.includes(lvl);
          const isLocked = i > currentIdx;
          return (
            <button
              key={lvl}
              type="button"
              role="tab"
              aria-selected={lvl === level}
              onClick={() => setLevel(lvl)}
              className={`shrink-0 px-4 py-2.5 rounded-xl border text-left transition-colors ${
                lvl === level
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <span className="flex items-center gap-1.5 font-mono font-semibold text-sm">
                {lvl}
                {done && <Check className="w-3.5 h-3.5" />}
                {isLocked && <Lock className="w-3.5 h-3.5 opacity-70" />}
              </span>
              <span className={`block text-xs ${lvl === level ? 'text-indigo-100' : 'text-slate-500'}`}>
                {LEVEL_INFO[lvl].name}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <p className="text-sm text-slate-700">{LEVEL_INFO[level].description}</p>
        {locked && (
          <p className="mt-2 text-sm font-medium text-amber-700 flex items-center gap-1.5">
            <Lock className="w-4 h-4" /> Completa el nivel {progress.currentLevel} para desbloquear este nivel.
          </p>
        )}
      </div>

      <div className="space-y-4">
        {units.map((unit) => {
          const done = unit.lessons.filter((l) => lessonCompletions[l.id]).length;
          return (
            <section key={unit.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-indigo-700">
                    UNIDAD {unit.number} · {unit.topic}
                  </p>
                  <h2 className="text-lg font-semibold text-slate-900 font-sans">{unit.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Gramática: {unit.grammarFocus}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${done === 5 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                      style={{ width: `${(done / unit.lessons.length) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    {done}/{unit.lessons.length}
                  </span>
                </div>
              </div>
              <ol className="divide-y divide-slate-100">
                {unit.lessons.map((lesson, i) => {
                  const Icon = SKILL_ICONS[lesson.skill];
                  const completed = Boolean(lessonCompletions[lesson.id]);
                  const isNext = progress.nextLesson?.id === lesson.id;
                  return (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onStartLesson(lesson)}
                        className={`w-full px-5 py-3.5 flex items-center gap-4 text-left transition-colors ${
                          locked ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50'
                        } ${isNext ? 'bg-indigo-50/60' : ''}`}
                      >
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            completed
                              ? 'bg-emerald-500 text-white'
                              : isNext
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {completed ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs text-slate-500">
                            Lección {i + 1} · {SKILL_META[lesson.skill].label} · {lesson.minutes} min
                          </span>
                          <span className="block text-sm font-semibold text-slate-900 truncate">{lesson.title}</span>
                        </span>
                        {isNext && !locked && (
                          <span className="text-xs font-semibold text-indigo-700 shrink-0">Siguiente</span>
                        )}
                        {completed && <span className="text-xs text-emerald-700 shrink-0">Completada</span>}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
};
