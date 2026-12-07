import React, { useEffect, useMemo, useState } from 'react';
import { Clock, MessageCircle, Radio, Sparkles } from 'lucide-react';
import type { CEFRLevel, ClassRecord, LiveClassSession } from '../types';
import { COURSE_LEVELS } from '../data/course';
import { TEACHERS, buildSchedule } from '../data/liveClasses';

interface LiveClassesProps {
  currentLevel: CEFRLevel;
  classHistory: ClassRecord[];
  onJoin: (session: LiveClassSession) => void;
}

const timeFmt = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });

export const LiveClasses: React.FC<LiveClassesProps> = ({ currentLevel, classHistory, onJoin }) => {
  const [filter, setFilter] = useState<CEFRLevel | 'all'>(currentLevel);
  const [tick, setTick] = useState(Date.now());
  const [privateTopic, setPrivateTopic] = useState('');
  const [privateLevel, setPrivateLevel] = useState<CEFRLevel>(currentLevel);

  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const schedule = useMemo(() => buildSchedule(new Date(tick), 6), [tick]);
  const visible = schedule.filter((c) => filter === 'all' || c.level === filter).slice(0, filter === 'all' ? 10 : 6);

  const startPrivate = () => {
    const topic = privateTopic.trim() || 'Free conversation about my week';
    const teacher = TEACHERS[Math.floor(Math.random() * TEACHERS.length)];
    onJoin({
      id: `private-${Date.now()}`,
      title: 'Clase privada',
      topic,
      level: privateLevel,
      teacherName: teacher.name,
      openingLine: "You chose the topic, so let's dive right in. What would you like to tell me first?",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Clases en vivo</h1>
        <p className="text-slate-600 mt-1">
          Clases de conversación 1:1 con un profesor de inteligencia artificial, 24 horas al día. Cada 30 minutos
          empieza una clase nueva para cada nivel; entra a la que está en vivo.
        </p>
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
        <section className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(['all', ...COURSE_LEVELS] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFilter(lvl)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                  filter === lvl
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {lvl === 'all' ? 'Todos los niveles' : lvl}
              </button>
            ))}
          </div>

          {visible.length === 0 && (
            <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl p-4">
              No hay clases de este nivel en las próximas horas. Prueba con otro nivel o abre una clase privada.
            </p>
          )}

          {visible.map((c) => (
            <article
              key={c.id}
              className={`bg-white rounded-2xl border p-4 flex flex-wrap items-center gap-4 ${
                c.status === 'live' ? 'border-rose-300 ring-1 ring-rose-100' : 'border-slate-200'
              }`}
            >
              <div className="w-16 text-center shrink-0">
                {c.status === 'live' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                    <Radio className="w-3.5 h-3.5" /> EN VIVO
                  </span>
                ) : (
                  <span className="font-mono text-sm font-semibold text-slate-700">{timeFmt.format(c.startsAt)}</span>
                )}
              </div>
              <div className="flex-1 min-w-[180px]">
                <p className="font-semibold text-slate-900">{c.title}</p>
                <p className="text-sm text-slate-500">
                  {c.topic} · Teacher {c.teacherName} ({c.teacherCity})
                </p>
              </div>
              <span className="font-mono text-xs font-semibold px-2 py-1 rounded-md bg-indigo-50 text-indigo-700">
                {c.level}
              </span>
              {c.status === 'live' ? (
                <button
                  type="button"
                  onClick={() => onJoin(c)}
                  className="px-4 py-2 rounded-lg bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600"
                >
                  Entrar
                </button>
              ) : (
                <span className="text-xs text-slate-400 flex items-center gap-1 w-[72px]">
                  <Clock className="w-3.5 h-3.5" /> Próxima
                </span>
              )}
            </article>
          ))}
        </section>

        <aside className="space-y-4">
          <section className="bg-gradient-to-br from-indigo-600 to-sky-500 text-white rounded-2xl p-5">
            <Sparkles className="w-5 h-5" />
            <h2 className="mt-2 text-lg font-semibold font-sans text-white">Clase privada ahora</h2>
            <p className="text-sm text-indigo-50 mt-1">Elige el tema que quieras y empieza al instante.</p>
            <input
              value={privateTopic}
              onChange={(e) => setPrivateTopic(e.target.value)}
              placeholder="Ej.: preparar mi entrevista en inglés"
              className="mt-3 w-full px-3 py-2.5 rounded-lg text-slate-900 text-sm focus:outline-none"
            />
            <div className="mt-2 flex gap-1.5">
              {COURSE_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setPrivateLevel(lvl)}
                  className={`flex-1 py-1.5 rounded-md text-xs font-mono font-semibold ${
                    privateLevel === lvl ? 'bg-white text-indigo-700' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={startPrivate}
              className="mt-3 w-full py-2.5 rounded-lg bg-white text-indigo-700 font-semibold text-sm hover:bg-indigo-50"
            >
              Empezar clase privada
            </button>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="font-semibold text-slate-900 font-sans flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-indigo-600" /> Tus últimas clases
            </h2>
            {classHistory.length === 0 ? (
              <p className="text-sm text-slate-500 mt-2">Aún no has tomado clases. ¡Entra a la que está en vivo!</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {classHistory.slice(0, 6).map((c) => (
                  <li key={c.id + c.date} className="py-2 flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0">
                      <span className="block font-medium text-slate-800 truncate">{c.title}</span>
                      <span className="block text-xs text-slate-500">{c.date}</span>
                    </span>
                    <span className="font-mono font-semibold text-emerald-700">{c.score}/10</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
