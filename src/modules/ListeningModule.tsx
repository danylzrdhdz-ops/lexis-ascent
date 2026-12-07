import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Mic,
  Square,
  RefreshCw,
  Check,
  X,
  Volume2,
  Loader2,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import type { ListeningLabData, ModuleId, ShadowingFeedback } from '../types';
import { INITIAL_LISTENING_LAB } from '../data/sampleData';

interface ListeningModuleProps {
  /** When opened from a course lesson: topic & level to generate content for */
  lessonTopic?: string;
  lessonLevel?: string;
  onAwardXP: (amount: number, exerciseId?: string) => void;
  onLogMistake: (entry: {
    module: ModuleId;
    prompt: string;
    userAnswer: string;
    correction: string;
    rule: string;
  }) => void;
}

const TOPICS = [
  'Business & Culture',
  'Technology & Ethics',
  'Climate Policy & Cities',
  'Media & Attention Economy',
];

export const ListeningModule: React.FC<ListeningModuleProps> = ({ onAwardXP, onLogMistake, lessonTopic, lessonLevel }) => {
  const [lab, setLab] = useState<ListeningLabData>(INITIAL_LISTENING_LAB);
  const [selectedTopic, setSelectedTopic] = useState(lessonTopic ?? TOPICS[0]);
  const topicOptions = lessonTopic && !TOPICS.includes(lessonTopic) ? [lessonTopic, ...TOPICS] : TOPICS;
  const [selectedFormat, setSelectedFormat] = useState<'dialogue' | 'monologue'>('dialogue');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Audio playback state
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [progress, setProgress] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Dictation state
  const [dictInputs, setDictInputs] = useState<Record<number, string>>({});
  const [dictChecked, setDictChecked] = useState(false);

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Shadowing state
  const [activeShadowId, setActiveShadowId] = useState(INITIAL_LISTENING_LAB.shadowingPhrases[0].id);
  const [isRecording, setIsRecording] = useState(false);
  const [isEvaluatingShadow, setIsEvaluatingShadow] = useState(false);
  const [shadowFeedback, setShadowFeedback] = useState<Record<string, ShadowingFeedback>>({});
  const [shadowError, setShadowError] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<unknown>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleGenerateLab = async () => {
    setIsGenerating(true);
    setGenError(null);
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setIsPlaying(false);
    setProgress(0);

    try {
      const res = await fetch('/api/listening/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: selectedTopic, format: selectedFormat, level: lessonLevel }),
      });
      const data: ListeningLabData & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate listening lab.');

      setLab(data);
      setDictInputs({});
      setDictChecked(false);
      setQuizAnswers({});
      setShadowFeedback({});
      setShowTranscript(false);
      if (data.shadowingPhrases?.[0]) {
        setActiveShadowId(data.shadowingPhrases[0].id);
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Generation error.');
    } finally {
      setIsGenerating(false);
    }
  };
  useEffect(() => {
    if (lessonTopic) handleGenerateLab();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const playWithSpeechSynthesisFallback = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const fullText = lab.transcriptLines.map((l) => l.text).join(' ');
    const utter = new SpeechSynthesisUtterance(fullText);
    utter.lang = 'en-GB';
    utter.rate = playbackRate;
    utter.onend = () => setIsPlaying(false);
    setIsPlaying(true);
    window.speechSynthesis.speak(utter);
  };

  const handleTogglePlay = async () => {
    setAudioNotice(null);

    if (isPlaying) {
      if (audioRef.current && audioUrl) {
        audioRef.current.pause();
      } else if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      return;
    }

    if (audioUrl && audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
      await audioRef.current.play();
      setIsPlaying(true);
      return;
    }

    // Synthesize high-quality Gemini TTS audio on demand
    setIsSynthesizing(true);
    try {
      const res = await fetch('/api/listening/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcriptLines: lab.transcriptLines,
          format: lab.format,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'TTS synthesis unavailable');
      }
      const byteCharacters = atob(data.audioBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      // Play once audio element mounts/updates
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.playbackRate = playbackRate;
          audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      }, 60);
    } catch {
      setAudioNotice('Using browser speech engine for playback.');
      playWithSpeechSynthesisFallback();
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleReplay = () => {
    if (audioRef.current && audioUrl) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
      setIsPlaying(true);
    } else {
      playWithSpeechSynthesisFallback();
    }
  };

  const handleCheckDictation = () => {
    setDictChecked(true);
    let hits = 0;
    lab.dictationBlanks.forEach((b) => {
      const entered = (dictInputs[b.index] ?? '').trim().toLowerCase();
      const valid = [b.answer, ...b.acceptableAnswers].map((x) => x.toLowerCase());
      if (valid.includes(entered)) {
        hits += 1;
      } else if (entered) {
        onLogMistake({
          module: 'listening',
          prompt: `Listening Dictation (${lab.title}) · Gap ${b.index}`,
          userAnswer: dictInputs[b.index] || '(blank)',
          correction: b.answer,
          rule: b.hint,
        });
      }
    });
    if (hits > 0) {
      onAwardXP(hits * 10, `${lab.id}-dictation`);
    }
  };

  const speakPhrase = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB';
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    }
  };

  const startShadowRecording = async () => {
    setShadowError(null);
    setLiveTranscript('');

    // Start optional browser SpeechRecognition alongside MediaRecorder for instant fallback transcript
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    let capturedTranscript = '';
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (ev) => {
          const text = Array.from(ev.results)
            .map((r) => r[0]?.transcript ?? '')
            .join(' ')
            .trim();
          capturedTranscript = text;
          setLiveTranscript(text);
        };
        rec.start();
        speechRecRef.current = rec;
      } catch {
        // Ignore if unavailable
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (speechRecRef.current && typeof (speechRecRef.current as { stop: () => void }).stop === 'function') {
          try {
            (speechRecRef.current as { stop: () => void }).stop();
          } catch {
            // ignore
          }
        }

        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = typeof reader.result === 'string' ? reader.result.split(',')[1] : '';
          await evaluateShadowing(base64, blob.type, capturedTranscript);
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setShadowError('Microphone access was denied or unavailable. Please allow microphone permissions to use the Shadowing Recorder.');
    }
  };

  const stopShadowRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const evaluateShadowing = async (audioBase64: string, mimeType: string, browserTranscript: string) => {
    const activePhrase = lab.shadowingPhrases.find((p) => p.id === activeShadowId);
    if (!activePhrase) return;
    setIsEvaluatingShadow(true);
    setShadowError(null);

    try {
      const res = await fetch('/api/listening/evaluate-shadowing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetPhrase: activePhrase.phrase,
          audioBase64,
          mimeType,
          browserTranscript: browserTranscript || liveTranscript,
        }),
      });
      const data: ShadowingFeedback & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not evaluate shadowing.');

      setShadowFeedback((prev) => ({ ...prev, [activePhrase.id]: data }));
      onAwardXP(data.xpEarned || 18, `${lab.id}-${activePhrase.id}`);
    } catch (err) {
      setShadowError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setIsEvaluatingShadow(false);
    }
  };

  const renderDictationPassage = () => {
    const parts = lab.dictationExcerptWithPlaceholders.split(/(\{\{\d+\}\})/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\{\{(\d+)\}\}$/);
      if (!match) return <span key={idx}>{part}</span>;
      const num = Number(match[1]);
      const blank = lab.dictationBlanks.find((b) => b.index === num);
      const val = dictInputs[num] ?? '';
      const ok =
        dictChecked &&
        blank &&
        [blank.answer, ...blank.acceptableAnswers].some(
          (a) => a.toLowerCase() === val.trim().toLowerCase()
        );

      return (
        <span key={idx} className="inline-flex items-baseline gap-1 mx-1">
          <input
            type="text"
            value={val}
            onChange={(e) => {
              setDictInputs((prev) => ({ ...prev, [num]: e.target.value }));
              if (dictChecked) setDictChecked(false);
            }}
            placeholder={`Phrase ${num}...`}
            aria-label={`Dictation phrase ${num}`}
            className={`w-44 px-2.5 py-0.5 text-sm font-medium border-b-2 bg-slate-50 rounded-t focus:outline-none ${
              !dictChecked
                ? 'border-slate-300 focus:border-blue-700'
                : ok
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : 'border-red-500 bg-red-50 text-red-900'
            }`}
          />
          {dictChecked && blank && !ok && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              {blank.answer}
            </span>
          )}
        </span>
      );
    });
  };

  const activeShadowPhrase = lab.shadowingPhrases.find((p) => p.id === activeShadowId) || lab.shadowingPhrases[0];

  return (
    <div className="space-y-8">
      {/* Header & Generator */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-blue-800">Module 02 · Audio Comprehension &amp; Prosody</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
            Listening &amp; Shadowing Lab
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Train your ear on natural C1 discourse, transcribe key collocations, infer speaker attitude, and refine pronunciation with live shadowing feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            aria-label="Listening topic"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-700"
          >
            {topicOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={selectedFormat}
            onChange={(e) => setSelectedFormat(e.target.value as 'dialogue' | 'monologue')}
            aria-label="Audio format"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-700"
          >
            <option value="dialogue">Two-Speaker Dialogue</option>
            <option value="monologue">Expert Monologue</option>
          </select>

          <button
            type="button"
            onClick={handleGenerateLab}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {isGenerating ? 'Creating Lab...' : 'New Audio Lab'}
          </button>
        </div>
      </div>

      {genError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{genError}</span>
        </div>
      )}

      {/* Audio Player Deck */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{lab.topic}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{lab.format}</span>
              <span aria-hidden="true">·</span>
              <span>{lab.speakers.map((s) => `${s.name} (${s.role})`).join(' & ')}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900 mt-1">{lab.title}</h2>
          </div>

          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            {showTranscript ? 'Hide Transcript' : 'Reveal Transcript'}
          </button>
        </div>

        <audio
          ref={audioRef}
          onTimeUpdate={() => {
            if (audioRef.current && audioRef.current.duration) {
              setProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            setProgress(100);
          }}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={isSynthesizing}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isSynthesizing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            {isSynthesizing ? 'Synthesizing Audio...' : isPlaying ? 'Pause' : 'Play Audio'}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay from start"
            className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-[160px] h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-800 transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
            {[0.85, 1.0, 1.15].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                  playbackRate === rate
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>

        {audioNotice && <p className="text-xs text-slate-500">{audioNotice}</p>}

        {showTranscript && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5 text-sm">
            {lab.transcriptLines.map((line, i) => (
              <p key={i} className="text-slate-800 leading-relaxed">
                <strong className="text-slate-950 font-semibold">{line.speaker}: </strong>
                {line.text}
              </p>
            ))}
          </div>
        )}
      </section>

      {/* Task A & B Grid */}
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {/* Task A: Dictation Gap-Fill */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Task 01 · Precision Listening</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              Dictation Gap-Fill
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Listen closely and type the missing C1 collocations heard in the recording.
            </p>
          </div>

          <div className="text-base leading-[2.1] text-slate-800">{renderDictationPassage()}</div>

          <div className="space-y-1.5 pt-1">
            {lab.dictationBlanks.map((b) => (
              <p key={b.id} className="text-xs text-slate-500">
                <span className="font-mono font-medium text-slate-700">({b.index})</span> {b.hint}
              </p>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCheckDictation}
            className="px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 transition-colors"
          >
            Verify Dictation
          </button>
        </section>

        {/* Task B: Comprehension & Inference */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Task 02 · Attitude &amp; Nuance</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              Comprehension &amp; Inference Quiz
            </h3>
          </div>

          <div className="space-y-6">
            {lab.questions.map((q, qIdx) => {
              const chosen = quizAnswers[q.id];
              const isAnswered = chosen !== undefined;
              const isCorrect = chosen === q.correctIndex;

              return (
                <div key={q.id} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const picked = chosen === oIdx;
                      const correctOpt = oIdx === q.correctIndex;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => {
                            if (isAnswered) return;
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                            if (oIdx === q.correctIndex) {
                              onAwardXP(15, `${lab.id}-${q.id}`);
                            } else {
                              onLogMistake({
                                module: 'listening',
                                prompt: q.question,
                                userAnswer: opt,
                                correction: q.options[q.correctIndex],
                                rule: q.explanation,
                              });
                            }
                          }}
                          className={`w-full text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                            !isAnswered
                              ? 'bg-white border-slate-200 hover:border-blue-600 text-slate-800'
                              : correctOpt
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium'
                              : picked
                              ? 'bg-red-50 border-red-300 text-red-900'
                              : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                        >
                          <span>{opt}</span>
                          {isAnswered && correctOpt && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                          {isAnswered && picked && !correctOpt && <X className="w-4 h-4 text-red-700 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <p className={`text-xs ${isCorrect ? 'text-emerald-800' : 'text-slate-600'}`}>
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Task C: Shadowing Recorder */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Task 03 · Pronunciation &amp; Rhythm</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              Shadowing Recorder
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Select a C1 phrase, listen to its cadence, then record yourself mimicking stress and linking.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {lab.shadowingPhrases.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setActiveShadowId(p.id);
                setShadowError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                activeShadowPhrase.id === p.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Phrase {idx + 1}
              {shadowFeedback[p.id] ? ` · ${shadowFeedback[p.id].accuracyScore}%` : ''}
            </button>
          ))}
        </div>

        {activeShadowPhrase && (
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <p className="font-display text-xl font-medium text-slate-900">
                  “{activeShadowPhrase.phrase}”
                </p>
                <p className="font-mono text-xs text-blue-800">{activeShadowPhrase.stressGuide}</p>
                <p className="text-xs text-slate-600">{activeShadowPhrase.meaningNote}</p>
              </div>

              <button
                type="button"
                onClick={() => speakPhrase(activeShadowPhrase.phrase)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:border-blue-600 transition-colors shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-blue-800" />
                Hear Model
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startShadowRecording}
                  disabled={isEvaluatingShadow}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 disabled:opacity-60 transition-colors"
                >
                  {isEvaluatingShadow ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                  {isEvaluatingShadow ? 'Analyzing Pronunciation...' : 'Record Shadowing'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopShadowRecording}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  <Square className="w-4 h-4" />
                  Stop &amp; Analyze
                </button>
              )}

              {isRecording && (
                <span className="text-xs font-medium text-red-700">
                  Recording microphone... {liveTranscript && `“${liveTranscript}”`}
                </span>
              )}
            </div>

            {shadowError && <p className="text-sm text-red-700">{shadowError}</p>}

            {shadowFeedback[activeShadowPhrase.id] && (
              <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    Accuracy Score:{' '}
                    <span className="font-mono text-blue-800 tabular-nums">
                      {shadowFeedback[activeShadowPhrase.id].accuracyScore}%
                    </span>
                  </span>
                  <span className="font-mono text-xs text-emerald-700 font-medium">
                    +{shadowFeedback[activeShadowPhrase.id].xpEarned} XP
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Heard: “{shadowFeedback[activeShadowPhrase.id].transcript}”
                </p>
                <p className="text-sm text-slate-800">
                  {shadowFeedback[activeShadowPhrase.id].fluencyFeedback}
                </p>
                <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                  {shadowFeedback[activeShadowPhrase.id].pronunciationTips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
