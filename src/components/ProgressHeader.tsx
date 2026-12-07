import React from 'react';
import { Flame, Menu, Star } from 'lucide-react';
import type { CEFRLevel } from '../types';
import { COURSE_LEVELS } from '../data/course';

interface ProgressHeaderProps {
  currentLevel: CEFRLevel;
  levelPercent: number;
  xp: number;
  streakDays: number;
  onOpenMobileNav: () => void;
}

export const ProgressHeader: React.FC<ProgressHeaderProps> = ({
  currentLevel,
  levelPercent,
  xp,
  streakDays,
  onOpenMobileNav,
}) => {
  const activeIdx = COURSE_LEVELS.indexOf(currentLevel);

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-8 py-3 print:hidden">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Abrir menú"
            className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div
            className="flex items-center gap-1"
            role="progressbar"
            aria-label="Nivel actual"
            aria-valuenow={activeIdx + 1}
            aria-valuemin={1}
            aria-valuemax={COURSE_LEVELS.length}
          >
            {COURSE_LEVELS.map((step, idx) => (
              <div
                key={step}
                className={`relative px-2 py-0.5 text-xs font-mono tabular-nums rounded overflow-hidden ${
                  idx < activeIdx
                    ? 'bg-emerald-100 text-emerald-800 font-medium'
                    : idx === activeIdx
                    ? 'bg-indigo-100 text-indigo-900 font-semibold'
                    : 'text-slate-400'
                }`}
              >
                {idx === activeIdx && (
                  <span
                    className="absolute inset-y-0 left-0 bg-indigo-600/25"
                    style={{ width: `${levelPercent}%` }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative">{step}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5 font-semibold text-slate-900" title="Días de racha">
            <Flame className="w-4 h-4 text-orange-500" />
            <span className="tabular-nums">{streakDays}</span>
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-slate-900" title="Puntos de experiencia">
            <Star className="w-4 h-4 text-amber-500" />
            <span className="tabular-nums">{xp}</span>
            <span className="text-xs font-normal text-slate-500">XP</span>
          </span>
        </div>
      </div>
    </header>
  );
};
