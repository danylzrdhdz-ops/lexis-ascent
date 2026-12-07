import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Lightbulb,
  Loader2,
  Mic,
  PhoneOff,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ClassFeedback, ClassTurn, LiveClassSession, ModuleId, SavedVocabItem } from '../types';

interface LiveClassRoomProps {
  session: LiveClassSession;
  studentName: string;
  savedVocab: SavedVocabItem[];
  onExit: () => void;
  onFinished: (feedback: ClassFeedback) => void;
  onAwardXP: (amount: number, exerciseId?: string) => void;
  onToggleSaveVocab: (item: Omit<SavedVocabItem, 'savedAt'>) => void;
  onLogMistake: (entry: { module: ModuleId; prompt: string; userAnswer: string; correction: string; rule: string }) => void;
}

function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}

function formatElapsed(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export const LiveClassRoom: React.FC<LiveClassRoomProps> = ({
  session,
  studentName,
  savedVocab,
  onExit,
  onFinished,
  onAwardXP,
  onToggleSaveVocab,
  onLogMistake,
}) => {
  const opening = `Hi ${studentName}, I'm ${session.teacherName}! Welcome to today's class: ${session.topic}. ${session.openingLine}`;
  const [turns, setTurns] = useState<ClassTurn[]>([{ id: 't-0', speaker: 'teacher', text: opening }]);
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [voiceOn, setVoiceOn] = useState(true);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [feedback, setFeedback] = useState<ClassFeedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(Date.now());

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    if (voiceOn) speak(opening);
    return () => {
      window.clearInterval(id);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns, sending]);

  const studentTurnCount = turns.filter((t) => t.speaker === 'student').length;

  const send = async (text?: string) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setError(null);
    const studentTurn: ClassTurn = { id: `s-${Date.now()}`, speaker: 'student', text: message };
    const history = [...turns, studentTurn];
    setTurns(history);
    setInput('');
    setSuggestions([]);
    setSending(true);
    try {
      const res = await fetch('/api/class/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: session.level,
          topic: session.topic,
          teacherName: session.teacherName,
          studentName,
          history: history.map(({ speaker, text: t }) => ({ speaker, text: t })),
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'El profesor no pudo responder.');
      setTurns((prev) => [
        ...prev.map((t) => (t.id === studentTurn.id ? { ...t, correction: data.correction ?? null } : t)),
        { id: `t-${Date.now()}`, speaker: 'teacher', text: data.teacherReply },
      ]);
      setSuggestions(Array.isArray(data.suggestedReplies) ? data.suggestedReplies.slice(0, 2) : []);
      if (voiceOn && data.teacherReply) speak(data.teacherReply);
      onAwardXP(8);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de conexión.');
    } finally {
      setSending(false);
    }
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = typeof reader.result === 'string' ? reader.result.split(',')[1] : '';
          if (!base64) return;
          setTranscribing(true);
          try {
            const res = await fetch('/api/speaking/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType: blob.type }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'No se pudo transcribir el audio.');
            if (data.transcript) setInput((prev) => (prev ? `${prev} ${data.transcript}` : data.transcript));
          } catch (err) {
            setError(err instanceof Error ? err.message : 'No se pudo transcribir el audio.');
          } finally {
            setTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('No pudimos acceder al micrófono. Revisa los permisos del navegador o escribe tu respuesta.');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const finishClass = async () => {
    if (studentTurnCount === 0) {
      onExit();
      return;
    }
    setFinishing(true);
    setError(null);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    try {
      const res = await fetch('/api/class/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: session.level,
          topic: session.topic,
          history: turns.map(({ speaker, text }) => ({ speaker, text })),
        }),
      });
      const data: ClassFeedback & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo generar el reporte.');
      setFeedback(data);
      onAwardXP(data.xpEarned || 30, `class-${session.id}`);
      (data.mistakes ?? []).forEach((m) =>
        onLogMistake({
          module: 'speaking',
          prompt: `Clase: ${session.title}`,
          userAnswer: m.original,
          correction: m.corrected,
          rule: m.explanationEs,
        })
      );
      onFinished(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar el reporte.');
    } finally {
      setFinishing(false);
    }
  };

  if (feedback) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={onExit}
          className="text-sm text-slate-600 hover:text-slate-900 flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>
        <section className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white p-6">
          <p className="text-emerald-50 text-sm">Reporte de clase · {session.title}</p>
          <div className="flex items-end gap-4 mt-2">
            <span className="font-display text-6xl font-semibold">{feedback.score}</span>
            <span className="text-emerald-50 pb-2">/ 10 · +{feedback.xpEarned} XP</span>
          </div>
          <p className="mt-3 text-white/95">{feedback.summaryEs}</p>
        </section>

        <div className="grid md:grid-cols-2 gap-4">
          <section className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 font-sans">Lo que hiciste bien</h3>
            <ul className="mt-3 space-y-2">
              {feedback.strengthsEs.map((s) => (
                <li key={s} className="flex gap-2 text-sm text-slate-700">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> {s}
                </li>
              ))}
            </ul>
          </section>
          <section className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 font-sans">Para mejorar</h3>
            <ul className="mt-3 space-y-2">
              {feedback.improvementsEs.map((s) => (
                <li key={s} className="flex gap-2 text-sm text-slate-700">
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" /> {s}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {feedback.mistakes.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 font-sans">Correcciones</h3>
            <p className="text-xs text-slate-500">Se guardaron en tu registro de errores para repasarlas.</p>
            <ul className="mt-3 space-y-3">
              {feedback.mistakes.map((m) => (
                <li key={m.original} className="text-sm">
                  <span className="line-through text-rose-600">{m.original}</span>
                  <span className="mx-2 text-slate-400">→</span>
                  <span className="font-semibold text-emerald-700">{m.corrected}</span>
                  <p className="text-slate-600 mt-0.5">{m.explanationEs}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 font-sans">Vocabulario nuevo</h3>
          <ul className="mt-3 divide-y divide-slate-100">
            {feedback.newVocabulary.map((v) => {
              const saved = savedVocab.some((s) => s.word.toLowerCase() === v.word.toLowerCase());
              return (
                <li key={v.word} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {v.word} <span className="font-normal text-slate-500">— {v.meaningEs}</span>
                    </p>
                    <p className="text-sm text-slate-600 italic">{v.example}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleSaveVocab({
                        word: v.word,
                        pos: '',
                        ipa: '',
                        definition: v.meaningEs,
                        collocations: [],
                        exampleSentence: v.example,
                      })
                    }
                    aria-label={saved ? 'Quitar de mi vocabulario' : 'Guardar en mi vocabulario'}
                    className={`p-2 rounded-lg border ${
                      saved ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    {saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-9rem)] min-h-[520px] bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {/* Class header */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-400 to-amber-300 flex items-center justify-center font-semibold text-slate-900 shrink-0">
            {session.teacherName[0]}
          </span>
          <div className="min-w-0">
            <p className="font-semibold truncate">{session.title}</p>
            <p className="text-xs text-slate-300 truncate">
              Teacher {session.teacherName} · Profesor IA · Nivel {session.level}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-mono bg-rose-500/90 px-2 py-1 rounded-md">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> EN VIVO {formatElapsed(now - startedAt)}
          </span>
          <button
            type="button"
            onClick={() => {
              if (voiceOn && 'speechSynthesis' in window) window.speechSynthesis.cancel();
              setVoiceOn((v) => !v);
            }}
            aria-label={voiceOn ? 'Silenciar voz del profesor' : 'Activar voz del profesor'}
            className="p-2 rounded-md hover:bg-white/10"
          >
            {voiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={finishClass}
            disabled={finishing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-sm font-semibold disabled:opacity-60"
          >
            {finishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <PhoneOff className="w-4 h-4" />}
            {studentTurnCount === 0 ? 'Salir' : 'Terminar clase'}
          </button>
        </div>
      </div>

      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 bg-slate-50">
        {turns.map((t) => (
          <div key={t.id} className={`flex ${t.speaker === 'student' ? 'justify-end' : 'justify-start'}`}>
            <div className="max-w-[85%] space-y-1.5">
              <div
                className={`px-4 py-3 rounded-2xl text-[15px] leading-relaxed ${
                  t.speaker === 'student'
                    ? 'bg-indigo-600 text-white rounded-br-md'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md'
                }`}
              >
                {t.text}
                {t.speaker === 'teacher' && (
                  <button
                    type="button"
                    onClick={() => speak(t.text)}
                    aria-label="Escuchar"
                    className="ml-2 inline-flex align-middle text-slate-400 hover:text-indigo-600"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {t.correction && (
                <div className="text-sm bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  <p>
                    <span className="line-through text-rose-600">{t.correction.original}</span>
                    <span className="mx-1.5 text-slate-400">→</span>
                    <span className="font-semibold text-emerald-700">{t.correction.corrected}</span>
                  </p>
                  <p className="text-slate-600 text-xs mt-0.5">{t.correction.explanationEs}</p>
                </div>
              )}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> {session.teacherName} está escribiendo…
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200 p-3 sm:p-4 space-y-2.5 bg-white">
        {error && (
          <p className="text-sm text-rose-700 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> {error}
          </p>
        )}
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <span className="text-xs text-slate-500 self-center">¿Te atoraste? Prueba:</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setInput(s)}
                className="text-xs px-2.5 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 text-left"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={transcribing}
            aria-label={recording ? 'Detener grabación' : 'Hablar'}
            className={`p-3 rounded-xl shrink-0 transition-colors ${
              recording ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {transcribing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : recording ? (
              <Square className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </button>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder={recording ? 'Grabando… pulsa el cuadrado para terminar' : 'Responde en inglés (o pulsa el micrófono)'}
            className="flex-1 resize-none px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:border-indigo-600 text-[15px]"
          />
          <button
            type="button"
            onClick={() => send()}
            disabled={!input.trim() || sending}
            aria-label="Enviar"
            className="p-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 shrink-0"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
