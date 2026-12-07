import React, { useState, useRef } from 'react';
import {
  Mic,
  Square,
  Send,
  Volume2,
  Check,
  Sparkles,
  ArrowRight,
  Loader2,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import type {
  KeyWordTransformation,
  ModuleId,
  SpeakingScenario,
  SpeakingSessionSummary,
  SpeakingTurn,
} from '../types';
import { SPEAKING_SCENARIOS } from '../data/sampleData';

interface SpeakingModuleProps {
  onAwardXP: (amount: number, exerciseId?: string) => void;
  onLogMistake: (entry: {
    module: ModuleId;
    prompt: string;
    userAnswer: string;
    correction: string;
    rule: string;
  }) => void;
  onInjectTransformations: (items: KeyWordTransformation[]) => void;
  onNavigateToGrammar: () => void;
}

export const SpeakingModule: React.FC<SpeakingModuleProps> = ({
  onAwardXP,
  onLogMistake,
  onInjectTransformations,
  onNavigateToGrammar,
}) => {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const scenario: SpeakingScenario = SPEAKING_SCENARIOS[scenarioIdx];

  const [turns, setTurns] = useState<SpeakingTurn[]>([
    {
      id: 'init-examiner',
      speaker: 'examiner',
      text: SPEAKING_SCENARIOS[0].openingPrompt,
      timestamp: Date.now(),
    },
  ]);
  const [phraseBank, setPhraseBank] = useState(SPEAKING_SCENARIOS[0].phraseBank);
  const [litPhraseIds, setLitPhraseIds] = useState<string[]>([]);

  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summary, setSummary] = useState<SpeakingSessionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const switchScenario = (idx: number) => {
    const next = SPEAKING_SCENARIOS[idx];
    setScenarioIdx(idx);
    setTurns([
      {
        id: `init-${next.id}`,
        speaker: 'examiner',
        text: next.openingPrompt,
        timestamp: Date.now(),
      },
    ]);
    setPhraseBank(next.phraseBank);
    setLitPhraseIds([]);
    setSummary(null);
    setError(null);
    setInputText('');
  };

  const speakExaminerText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-GB';
      u.rate = 0.96;
      window.speechSynthesis.speak(u);
    }
  };

  const handleSendTurn = async (overrideText?: string) => {
    const message = (overrideText ?? inputText).trim();
    if (!message || isSending) return;

    setError(null);
    const candidateTurn: SpeakingTurn = {
      id: `cand-${Date.now()}`,
      speaker: 'candidate',
      text: message,
      timestamp: Date.now(),
    };

    // Instant client-side phrase detection for responsive feedback
    const localHits = phraseBank
      .filter((p) => p.matchPatterns.some((pat) => message.toLowerCase().includes(pat.toLowerCase())))
      .map((p) => p.id);

    if (localHits.length > 0) {
      setLitPhraseIds((prev) => Array.from(new Set([...prev, ...localHits])));
    }

    const updatedHistory = [...turns, candidateTurn];
    setTurns(updatedHistory);
    if (!overrideText) setInputText('');
    setIsSending(true);

    try {
      const res = await fetch('/api/speaking/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: {
            title: scenario.title,
            examinerRole: scenario.examinerRole,
            phraseBank,
          },
          history: updatedHistory,
          candidateMessage: message,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Examiner reply failed.');

      const matchedFromServer: string[] = Array.isArray(data.matchedPhraseIds)
        ? data.matchedPhraseIds
        : [];
      const allLit = Array.from(new Set([...litPhraseIds, ...localHits, ...matchedFromServer]));
      setLitPhraseIds(allLit);

      const examinerTurn: SpeakingTurn = {
        id: `exam-${Date.now()}`,
        speaker: 'examiner',
        text: data.examinerReply,
        timestamp: Date.now(),
      };
      setTurns((prev) => [...prev, examinerTurn]);
      if (Array.isArray(data.nextPhraseBank) && data.nextPhraseBank.length === 3) {
        setPhraseBank(data.nextPhraseBank);
        setLitPhraseIds([]);
      }
      onAwardXP(12 + localHits.length * 6);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Roleplay error.');
    } finally {
      setIsSending(false);
    }
  };

  const startVoiceCapture = async () => {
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
          setIsTranscribing(true);
          try {
            const res = await fetch('/api/speaking/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType: blob.type }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Transcription failed.');
            if (data.transcript) {
              setInputText((prev) => (prev ? `${prev} ${data.transcript}` : data.transcript));
            }
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Voice transcription failed.');
          } finally {
            setIsTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setError('Microphone permission denied or unavailable. You can type your response below.');
    }
  };

  const stopVoiceCapture = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleEndSession = async () => {
    setIsSummarizing(true);
    setError(null);
    try {
      const res = await fetch('/api/speaking/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: scenario.title,
          turns,
        }),
      });
      const data: SpeakingSessionSummary & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to summarize speaking session.');

      setSummary(data);
      onAwardXP(data.xpEarned || 40, `speaking-${scenario.id}-${turns.length}`);

      data.detectedMistakes?.forEach((m) => {
        onLogMistake({
          module: 'speaking',
          prompt: `Speaking Roleplay (${scenario.title})`,
          userAnswer: m.originalSlip,
          correction: m.c1Correction,
          rule: m.rule,
        });
      });

      if (data.generatedTransformations?.length) {
        onInjectTransformations(data.generatedTransformations);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summary failed.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const candidateTurnCount = turns.filter((t) => t.speaker === 'candidate').length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-blue-800">Module 05 · Live Cambridge Examiner</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
            Speaking Roleplay Arena
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Converse via voice or text with a Cambridge CAE examiner. Incorporate C1 phrases from the drawer, then convert your session slips into personalized Module 1 grammar drills.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SPEAKING_SCENARIOS.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => switchScenario(idx)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                scenarioIdx === idx
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {sc.partLabel}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Arena + C1 Phrase Bank Drawer */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">{scenario.examinerRole}</p>
              <h2 className="font-display text-lg font-semibold text-slate-900">{scenario.title}</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => switchScenario(scenarioIdx)}
                aria-label="Restart roleplay"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleEndSession}
                disabled={candidateTurnCount === 0 || isSummarizing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                {isSummarizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {isSummarizing ? 'Generating Drills...' : 'End Session & Build Drills'}
              </button>
            </div>
          </div>

          {/* Conversation Feed */}
          <div className="p-6 space-y-4 max-h-[430px] overflow-y-auto">
            {turns.map((turn) => {
              const isExaminer = turn.speaker === 'examiner';
              return (
                <div
                  key={turn.id}
                  className={`flex flex-col ${isExaminer ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-1.5 ${
                      isExaminer
                        ? 'bg-slate-50 border border-slate-200 text-slate-800'
                        : 'bg-blue-800 text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`text-xs font-semibold ${
                          isExaminer ? 'text-slate-500' : 'text-blue-100'
                        }`}
                      >
                        {isExaminer ? 'Examiner' : 'You'}
                      </span>
                      {isExaminer && (
                        <button
                          type="button"
                          onClick={() => speakExaminerText(turn.text)}
                          aria-label="Listen to examiner"
                          className="text-slate-400 hover:text-blue-800 transition-colors"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p>{turn.text}</p>
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Examiner is formulating follow-up...</span>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <div className="p-4 border-t border-slate-200 bg-slate-50/70 rounded-b-xl space-y-3">
            <div className="flex items-end gap-2">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startVoiceCapture}
                  disabled={isTranscribing || isSending}
                  aria-label="Record voice response"
                  className="p-2.5 bg-white border border-slate-200 text-slate-700 rounded-lg hover:border-blue-600 hover:text-blue-800 disabled:opacity-50 transition-colors shrink-0"
                >
                  {isTranscribing ? (
                    <Loader2 className="w-5 h-5 animate-spin text-blue-800" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoiceCapture}
                  aria-label="Stop recording"
                  className="p-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors shrink-0"
                >
                  <Square className="w-5 h-5" />
                </button>
              )}

              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendTurn();
                  }
                }}
                rows={2}
                placeholder={
                  isRecording
                    ? 'Recording microphone...'
                    : isTranscribing
                    ? 'Transcribing speech...'
                    : 'Type or record your C1 response (Press Enter to send)...'
                }
                className="flex-1 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-700 resize-none"
              />

              <button
                type="button"
                onClick={() => handleSendTurn()}
                disabled={!inputText.trim() || isSending}
                aria-label="Send response"
                className="px-4 py-2.5 bg-blue-800 text-white rounded-lg hover:bg-blue-900 disabled:opacity-50 transition-colors shrink-0 inline-flex items-center gap-1.5 text-sm font-medium"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </div>
          </div>
        </div>

        {/* Hint / C1 Phrase Bank Drawer */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-400">Turn Support</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              C1 Phrase Bank
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Weave these expressions into your next turn—each card lights up when used. Click one to insert it as a starter.
            </p>
          </div>

          <div className="space-y-3">
            {phraseBank.map((item) => {
              const isLit =
                litPhraseIds.includes(item.id) ||
                item.matchPatterns.some((pat) => inputText.toLowerCase().includes(pat.toLowerCase()));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setInputText((prev) =>
                      prev ? `${prev.trim()} ${item.phrase} ` : `${item.phrase} `
                    )
                  }
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors space-y-1 ${
                    isLit
                      ? 'bg-emerald-50 border-emerald-400'
                      : 'bg-slate-50 border-slate-200 hover:border-blue-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">{item.functionLabel}</span>
                    {isLit && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <Check className="w-3.5 h-3.5" /> Used
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">“{item.phrase}”</p>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Post-Session Summary & Auto-Generated Module 1 Drills */}
      {summary && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-medium text-blue-800">Session Assessment Complete</p>
              <h3 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                Speaking Estimate: {summary.cefrBand} ·{' '}
                <span className="font-mono tabular-nums">{summary.cambridgeScore}/210</span>
              </h3>
            </div>
            <span className="font-mono text-sm font-semibold text-emerald-700">
              +{summary.xpEarned} XP Awarded
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <p className="text-xs font-semibold text-slate-500">Fluency &amp; Coherence</p>
              <p className="text-slate-800">{summary.fluencyNote}</p>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <p className="text-xs font-semibold text-slate-500">Lexical Resource</p>
              <p className="text-slate-800">{summary.lexicalNote}</p>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <p className="text-xs font-semibold text-slate-500">Grammatical Range</p>
              <p className="text-slate-800">{summary.grammarNote}</p>
            </div>
          </div>

          {summary.detectedMistakes.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-display text-lg font-semibold text-slate-900">
                    Personalized Drills Added to Module 1
                  </h4>
                  <p className="text-xs text-slate-600">
                    {summary.generatedTransformations.length} interactive Key Word Transformations have been created from your conversation slips.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateToGrammar}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 transition-colors"
                >
                  Practice in Module 1
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {summary.detectedMistakes.map((m, i) => (
                  <div key={i} className="p-4 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                    <p className="text-red-700">
                      <strong>Said:</strong> {m.originalSlip}
                    </p>
                    <p className="text-emerald-800 font-medium">
                      <strong>C1 Upgrade:</strong> {m.c1Correction}
                    </p>
                    <p className="text-slate-600">{m.rule}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
