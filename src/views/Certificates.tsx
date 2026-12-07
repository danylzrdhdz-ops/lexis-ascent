import React, { useState } from 'react';
import { Award, Lock, Printer, X } from 'lucide-react';
import type { CEFRLevel } from '../types';
import { ALL_LESSONS, COURSE_LEVELS, LEVEL_INFO } from '../data/course';

interface CertificatesProps {
  studentName: string;
  completedLevels: CEFRLevel[];
  lessonCompletions: Record<string, string>;
}

const dateFmt = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });

export const Certificates: React.FC<CertificatesProps> = ({ studentName, completedLevels, lessonCompletions }) => {
  const [open, setOpen] = useState<CEFRLevel | null>(null);

  const completionDate = (lvl: CEFRLevel) => {
    const dates = ALL_LESSONS.filter((l) => l.level === lvl)
      .map((l) => lessonCompletions[l.id])
      .filter(Boolean)
      .sort();
    const last = dates[dates.length - 1];
    return last ? dateFmt.format(new Date(`${last}T12:00:00`)) : '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Certificados</h1>
        <p className="text-slate-600 mt-1">Obtienes un certificado al completar todas las lecciones de un nivel.</p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {COURSE_LEVELS.map((lvl) => {
          const earned = completedLevels.includes(lvl);
          const lessons = ALL_LESSONS.filter((l) => l.level === lvl);
          const done = lessons.filter((l) => lessonCompletions[l.id]).length;
          return (
            <article
              key={lvl}
              className={`rounded-2xl border p-5 ${earned ? 'bg-white border-amber-300' : 'bg-slate-50 border-slate-200'}`}
            >
              <div className="flex items-center justify-between">
                {earned ? <Award className="w-7 h-7 text-amber-500" /> : <Lock className="w-6 h-6 text-slate-400" />}
                <span className="font-mono font-semibold text-slate-700">{lvl}</span>
              </div>
              <p className="mt-3 font-semibold text-slate-900">Inglés {LEVEL_INFO[lvl].name}</p>
              <p className="text-sm text-slate-500">
                {done} / {lessons.length} lecciones
              </p>
              <div className="mt-3 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={`h-full ${earned ? 'bg-amber-400' : 'bg-indigo-500'}`}
                  style={{ width: `${(done / lessons.length) * 100}%` }}
                />
              </div>
              {earned && (
                <button
                  type="button"
                  onClick={() => setOpen(lvl)}
                  className="mt-4 w-full py-2 rounded-lg bg-amber-400 text-slate-900 text-sm font-semibold hover:bg-amber-300"
                >
                  Ver certificado
                </button>
              )}
            </article>
          );
        })}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:bg-white print:p-0">
          <div className="relative w-full max-w-3xl">
            <div className="flex justify-end gap-2 mb-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white text-sm font-semibold text-slate-800"
              >
                <Printer className="w-4 h-4" /> Imprimir / PDF
              </button>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Cerrar"
                className="p-2 rounded-lg bg-white text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="print-area bg-white rounded-xl p-3">
              <div className="border-4 border-double border-amber-400 rounded-lg px-8 sm:px-14 py-12 text-center">
                <p className="text-xs tracking-[0.3em] text-slate-500 font-semibold">CERTIFICADO DE NIVEL</p>
                <p className="font-display text-3xl font-semibold text-slate-900 mt-2">Lexis Ascent</p>
                <p className="mt-8 text-slate-600">Se otorga a</p>
                <p className="font-display text-4xl sm:text-5xl font-semibold text-indigo-800 mt-2">{studentName}</p>
                <p className="mt-6 text-slate-600 max-w-md mx-auto">
                  por completar satisfactoriamente las 20 lecciones del nivel
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {open} · Inglés {LEVEL_INFO[open].name}
                </p>
                <p className="text-sm text-slate-500 mt-1">Marco Común Europeo de Referencia (MCER)</p>
                <p className="mt-10 text-sm text-slate-600">{completionDate(open)}</p>
                <p className="mt-6 text-[11px] text-slate-400">
                  Certificado de progreso dentro de la plataforma. No sustituye un examen oficial.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
