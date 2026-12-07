import React, { useMemo } from 'react';
import { ArrowRight, Award, CalendarCheck, Flame, PlayCircle, Radio, Star, Video } from 'lucide-react';
import type { LearnerProfile, LiveClassSession, ClassRecord } from '../types';
import { LEVEL_INFO, SKILL_META, findUnit, type CourseLesson, type CourseProgress } from '../data/course';
import { buildSchedule } from '../data/liveClasses';
import { currentWeekDates } from '../store/useProgressStore';

interface HomeDashboardProps {
  profile: LearnerProfile;
  progress: CourseProgress;
  xp: number;
  streakDays: number;
  activityLog: Record<string, number>;
  lessonCompletions: Record<string, string>;
  classHistory: ClassRecord[];
  onStartLesson: (lesson: CourseLesson) => void;
  onJoinClass: (session: LiveClassSession) => void;
  onNavigate: (view: 'course' | 'classes' | 'certificates') => void;
}

const DAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  profile,
  progress,
  xp,
  streakDays,
  activityLog,
  lessonCompletions,
  classHistory,
  onStartLesson,
  onJoinClass,
  onNavigate,
}) => {
  const week = currentWeekDates();
  const weekSet = new Set(week);
  const lessonsThisWeek = Object.values(lessonCompletions).filter((d) => weekSet.has(d)).length;
  const weeklyPct = Math.min(100, Math.round((lessonsThisWeek / profile.weeklyLessonGoal) * 100));
  const schedule = useMemo(() => buildSchedule(new Date(), 1), []);
  const liveNow = schedule.find((c) => c.status === 'live' && c.level === progress.currentLevel) ?? schedule[0];
  const next = progress.nextLesson;
  const nextUnit = next ? findUnit(next.unitId) : undefined;
  const today = week[(new Date().getDay() + 6) % 7];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">
          {greeting()}, {profile.name}
        </h1>
        <p className="text-slate-600 mt-1">
          Nivel {progress.currentLevel} · {LEVEL_INFO[progress.currentLevel].name}. Sigue así, cada lección cuenta.
        </p>
      </div>

      {/* Continue course */}
      <section className="rounded-2xl bg-gradient-to-br from-indigo-700 to-indigo-500 text-white p-6 sm:p-8 shadow-lg">
        {next && nextUnit ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="min-w-0">
              <p className="text-indigo-100 text-sm font-medium">
                Continúa tu curso · {next.level} · Unidad {nextUnit.number}: {nextUnit.title}
              </p>
              <h2 className="text-2xl font-semibold mt-1 text-white">{next.title}</h2>
              <p className="text-indigo-100 text-sm mt-1">
                {SKILL_META[next.skill].verb} · {next.minutes} min
              </p>
              <div className="mt-4 max-w-sm">
                <div className="flex justify-between text-xs text-indigo-100 mb-1">
                  <span>Progreso del nivel {progress.currentLevel}</span>
                  <span className="font-mono">{progress.levelPercent}%</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-300 rounded-full" style={{ width: `${progress.levelPercent}%` }} />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onStartLesson(next)}
              className="shrink-0 inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-indigo-700 font-semibold hover:bg-indigo-50 transition-colors"
            >
              <PlayCircle className="w-5 h-5" /> Empezar lección
            </button>
          </div>
        ) : (
          <div>
            <h2 className="text-2xl font-semibold text-white">¡Completaste todo el curso!</h2>
            <p className="text-indigo-100 mt-1">Sigue practicando en las clases en vivo y en la práctica libre.</p>
          </div>
        )}
      </section>

      <div className="grid md:grid-cols-3 gap-4">
        {/* Weekly goal */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CalendarCheck className="w-4 h-4 text-indigo-600" /> Meta semanal
          </div>
          <p className="mt-3 text-3xl font-semibold text-slate-900">
            {lessonsThisWeek}
            <span className="text-base font-medium text-slate-400"> / {profile.weeklyLessonGoal} lecciones</span>
          </p>
          <div className="mt-3 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${weeklyPct}%` }} />
          </div>
          <div className="mt-4 flex justify-between">
            {week.map((d, i) => {
              const active = (activityLog[d] ?? 0) > 0;
              return (
                <div key={d} className="flex flex-col items-center gap-1">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${
                      active
                        ? 'bg-emerald-500 text-white'
                        : d === today
                        ? 'border-2 border-indigo-300 text-indigo-700'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {DAY_LABELS[i]}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Stats */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-2 gap-4">
          <div>
            <Flame className="w-5 h-5 text-orange-500" />
            <p className="mt-2 text-2xl font-semibold text-slate-900">{streakDays}</p>
            <p className="text-xs text-slate-500">días de racha</p>
          </div>
          <div>
            <Star className="w-5 h-5 text-amber-500" />
            <p className="mt-2 text-2xl font-semibold text-slate-900">{xp}</p>
            <p className="text-xs text-slate-500">puntos XP</p>
          </div>
          <div>
            <Video className="w-5 h-5 text-sky-600" />
            <p className="mt-2 text-2xl font-semibold text-slate-900">{classHistory.length}</p>
            <p className="text-xs text-slate-500">clases tomadas</p>
          </div>
          <button type="button" onClick={() => onNavigate('certificates')} className="text-left group">
            <Award className="w-5 h-5 text-indigo-600" />
            <p className="mt-2 text-2xl font-semibold text-slate-900">{progress.completedLevels.length}</p>
            <p className="text-xs text-slate-500 group-hover:text-indigo-700">certificados</p>
          </button>
        </section>

        {/* Live class */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Radio className="w-4 h-4 text-rose-500" /> Clase en vivo
            </span>
            {liveNow?.status === 'live' && (
              <span className="text-xs font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                Ahora
              </span>
            )}
          </div>
          {liveNow && (
            <>
              <p className="mt-3 font-semibold text-slate-900">{liveNow.title}</p>
              <p className="text-sm text-slate-500">
                {liveNow.level} · Teacher {liveNow.teacherName} (IA)
              </p>
              <div className="mt-auto pt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => onJoinClass(liveNow)}
                  className="flex-1 py-2.5 rounded-lg bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600"
                >
                  Entrar a clase
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('classes')}
                  className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm text-slate-700 hover:bg-slate-50"
                >
                  Horario
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Tu progreso en el curso</h3>
          <button
            type="button"
            onClick={() => onNavigate('course')}
            className="text-sm font-medium text-indigo-700 hover:text-indigo-900 flex items-center gap-1"
          >
            Ver mi curso <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-slate-500 mt-1">
          {progress.lessonsDone} de {progress.lessonsTotal} lecciones completadas en total
        </p>
        <div className="mt-3 h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full"
            style={{ width: `${Math.round((progress.lessonsDone / progress.lessonsTotal) * 100)}%` }}
          />
        </div>
      </section>
    </div>
  );
};
