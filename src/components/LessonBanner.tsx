import React from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { SKILL_META, findUnit, type CourseLesson } from '../data/course';

/** XP a learner must earn inside a lesson before it can be marked complete. */
export const LESSON_XP_TARGET = 25;

interface LessonBannerProps {
  lesson: CourseLesson;
  xpEarned: number;
  onComplete: () => void;
  onExit: () => void;
}

export const LessonBanner: React.FC<LessonBannerProps> = ({ lesson, xpEarned, onComplete, onExit }) => {
  const unit = findUnit(lesson.unitId);
  const pct = Math.min(100, Math.round((xpEarned / LESSON_XP_TARGET) * 100));
  const ready = xpEarned >= LESSON_XP_TARGET;

  return (
    <div className="mb-6 rounded-2xl bg-white border border-indigo-200 shadow-sm p-4 sm:p-5 flex flex-wrap items-center gap-4">
      <button
        type="button"
        onClick={onExit}
        aria-label="Volver a mi curso"
        className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
      </button>
      <div className="flex-1 min-w-[200px]">
        <p className="text-xs font-semibold text-indigo-700">
          {lesson.level} · Unidad {unit?.number}: {unit?.title} · {SKILL_META[lesson.skill].label}
        </p>
        <p className="font-semibold text-slate-900">{lesson.title}</p>
        <p className="text-xs text-slate-500 mt-0.5">
          {ready
            ? '¡Listo! Ya puedes completar la lección (o seguir practicando).'
            : `Tema: ${lesson.topic}. Resuelve los ejercicios de abajo y gana ${LESSON_XP_TARGET} XP para completar la lección.`}
        </p>
        <div className="mt-2 flex items-center gap-2 max-w-xs">
          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${ready ? 'bg-emerald-500' : 'bg-indigo-600'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-mono text-slate-500">
            {Math.min(xpEarned, LESSON_XP_TARGET)}/{LESSON_XP_TARGET} XP
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onComplete}
        disabled={!ready}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
      >
        <CheckCircle2 className="w-4 h-4" /> Completar lección
      </button>
    </div>
  );
};
