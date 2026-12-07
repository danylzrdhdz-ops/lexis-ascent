import React, { useState } from 'react';
import { ArrowRight, Briefcase, Check, GraduationCap, Heart, Plane, Trophy } from 'lucide-react';
import type { CEFRLevel, LearnerProfile, LearningGoal } from '../types';
import { PLACEMENT_QUESTIONS, levelFromPlacementScore } from '../data/placementTest';
import { COURSE_LEVELS, LEVEL_INFO } from '../data/course';

interface OnboardingProps {
  onComplete: (profile: LearnerProfile) => void;
}

const GOALS: Array<{ id: LearningGoal; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'work', label: 'Crecer en mi trabajo', icon: Briefcase },
  { id: 'travel', label: 'Viajar con confianza', icon: Plane },
  { id: 'exam', label: 'Aprobar Cambridge / IELTS', icon: Trophy },
  { id: 'studies', label: 'Estudiar en el extranjero', icon: GraduationCap },
  { id: 'personal', label: 'Crecimiento personal', icon: Heart },
];

const WEEKLY_OPTIONS = [
  { value: 3, label: 'Relajado', detail: '3 lecciones por semana' },
  { value: 5, label: 'Constante', detail: '5 lecciones por semana' },
  { value: 7, label: 'Intensivo', detail: '7 lecciones por semana' },
];

type Step = 'welcome' | 'goal' | 'test' | 'result';

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState<LearningGoal>('work');
  const [weekly, setWeekly] = useState(5);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [chosenLevel, setChosenLevel] = useState<CEFRLevel | null>(null);
  const [skipped, setSkipped] = useState(false);

  const correct = answers.filter((a, i) => a === PLACEMENT_QUESTIONS[i].correctIndex).length;
  const placedLevel = skipped ? 'B1' : levelFromPlacementScore(correct);
  const finalLevel = chosenLevel ?? placedLevel;

  const answerQuestion = (optionIdx: number) => {
    const next = [...answers, optionIdx];
    setAnswers(next);
    if (next.length >= PLACEMENT_QUESTIONS.length) {
      setStep('result');
    } else {
      setQIdx(next.length);
    }
  };

  const finish = () => {
    onComplete({
      name: name.trim() || 'Estudiante',
      goal,
      weeklyLessonGoal: weekly,
      startLevel: finalLevel,
      placementScore: skipped ? null : correct,
      createdAt: Date.now(),
    });
  };

  const stepNumber = { welcome: 1, goal: 2, test: 3, result: 4 }[step];

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-700 via-indigo-600 to-sky-500 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-8 pt-7 pb-4 flex items-center justify-between">
          <span className="font-display text-xl font-semibold text-slate-900">Lexis Ascent</span>
          <span className="text-xs font-medium text-slate-500">Paso {stepNumber} de 4</span>
        </div>
        <div className="h-1 bg-slate-100 mx-8 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-600 transition-all duration-500"
            style={{ width: `${(stepNumber / 4) * 100}%` }}
          />
        </div>

        <div className="p-8">
          {step === 'welcome' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-3xl font-semibold text-slate-900">Aprende inglés para siempre</h1>
                <p className="mt-2 text-slate-600">
                  Un curso completo de B1 a C1 con lecciones guiadas, clases de conversación 1:1 con un profesor de
                  inteligencia artificial disponible 24/7 y certificados por nivel.
                </p>
              </div>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">¿Cómo te llamas?</span>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && setStep('goal')}
                  placeholder="Tu nombre"
                  className="mt-1.5 w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <button
                type="button"
                onClick={() => setStep('goal')}
                className="w-full py-3.5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                Comenzar <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {step === 'goal' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">¿Para qué quieres aprender inglés?</h2>
                <p className="mt-1 text-sm text-slate-600">Usaremos tu objetivo para recomendarte clases.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {GOALS.map((g) => {
                  const Icon = g.icon;
                  const active = goal === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoal(g.id)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm font-medium transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                      {g.label}
                    </button>
                  );
                })}
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700 mb-2">Tu meta semanal</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {WEEKLY_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => setWeekly(o.value)}
                      className={`px-3 py-3 rounded-xl border text-center transition-colors ${
                        weekly === o.value
                          ? 'border-indigo-600 bg-indigo-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-slate-900">{o.label}</span>
                      <span className="block text-xs text-slate-500 mt-0.5">{o.detail}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-900">Examen de nivelación (5 minutos)</p>
                <p className="text-sm text-slate-600 mt-1">
                  15 preguntas para ubicarte en el nivel correcto del curso.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSkipped(true);
                    setStep('result');
                  }}
                  className="flex-1 py-3 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50"
                >
                  Saltar examen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSkipped(false);
                    setAnswers([]);
                    setQIdx(0);
                    setStep('test');
                  }}
                  className="flex-[2] py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 flex items-center justify-center gap-2"
                >
                  Hacer examen <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 'test' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-500">
                  Pregunta {qIdx + 1} de {PLACEMENT_QUESTIONS.length}
                </span>
                <span className="text-xs text-slate-400">Elige la opción correcta</span>
              </div>
              <p className="text-xl font-medium text-slate-900 leading-relaxed">{PLACEMENT_QUESTIONS[qIdx].prompt}</p>
              <div className="grid gap-2.5">
                {PLACEMENT_QUESTIONS[qIdx].options.map((opt, i) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => answerQuestion(i)}
                    className="w-full text-left px-4 py-3.5 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 transition-colors font-medium text-slate-800"
                  >
                    <span className="inline-block w-6 text-slate-400">{String.fromCharCode(65 + i)}.</span>
                    {opt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => answerQuestion(-1)}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                No lo sé
              </button>
            </div>
          )}

          {step === 'result' && (
            <div className="space-y-6">
              {!skipped ? (
                <div className="text-center">
                  <p className="text-sm text-slate-500">
                    Respondiste bien {correct} de {PLACEMENT_QUESTIONS.length}
                  </p>
                  <p className="mt-3 text-sm font-medium text-indigo-700">Tu nivel recomendado</p>
                  <p className="font-display text-6xl font-semibold text-slate-900 mt-1">{placedLevel}</p>
                  <p className="text-lg font-medium text-slate-700">{LEVEL_INFO[placedLevel].name}</p>
                  <p className="text-sm text-slate-600 mt-2 max-w-sm mx-auto">{LEVEL_INFO[placedLevel].description}</p>
                </div>
              ) : (
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">Elige tu nivel inicial</h2>
                  <p className="text-sm text-slate-600 mt-1">Puedes cambiarlo más tarde desde tu perfil.</p>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">
                  {skipped ? 'Nivel' : '¿Prefieres otro nivel? Puedes ajustarlo:'}
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {COURSE_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setChosenLevel(lvl)}
                      className={`py-2.5 rounded-lg border font-mono text-sm font-semibold transition-colors ${
                        finalLevel === lvl
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <ul className="space-y-2 text-sm text-slate-700">
                {[
                  '4 unidades por nivel, 5 lecciones por unidad',
                  'Clases de conversación 1:1 con profesor IA, a cualquier hora',
                  'Certificado al completar cada nivel',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> {t}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={finish}
                className="w-full py-3.5 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 flex items-center justify-center gap-2"
              >
                Empezar mi curso en {finalLevel} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
