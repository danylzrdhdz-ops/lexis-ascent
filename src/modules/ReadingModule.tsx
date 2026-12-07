import React, { useEffect, useState } from 'react';
import {
  Volume2,
  Bookmark,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import type { ModuleId, ReadingExerciseData, ReadingWord, SavedVocabItem } from '../types';
import { INITIAL_READING_DATA } from '../data/sampleData';

interface ReadingModuleProps {
  /** When opened from a course lesson: topic & level to generate content for */
  lessonTopic?: string;
  lessonLevel?: string;
  savedVocab: SavedVocabItem[];
  onToggleSaveVocab: (item: Omit<SavedVocabItem, 'savedAt'>) => void;
  onAwardXP: (amount: number, exerciseId?: string) => void;
  onLogMistake: (entry: {
    module: ModuleId;
    prompt: string;
    userAnswer: string;
    correction: string;
    rule: string;
  }) => void;
}

const DOMAINS = [
  'Urban Architecture & Perception',
  'Cognitive Science & Memory',
  'Circular Economy & Materials',
  'Cultural Heritage & Digital Archives',
];

function shuffleOrder<T extends { correctPosition: number }>(items: T[]): T[] {
  const arr = [...items];
  // Deterministic non-trivial shuffle so it never starts already solved
  if (arr.length >= 4) {
    return [arr[2], arr[0], arr[3], arr[1]];
  }
  return arr.reverse();
}

export const ReadingModule: React.FC<ReadingModuleProps> = ({
  lessonTopic,
  lessonLevel,
  savedVocab,
  onToggleSaveVocab,
  onAwardXP,
  onLogMistake,
}) => {
  const [reading, setReading] = useState<ReadingExerciseData>(INITIAL_READING_DATA);
  const [selectedDomain, setSelectedDomain] = useState(lessonTopic ?? DOMAINS[0]);
  const domainOptions = lessonTopic && !DOMAINS.includes(lessonTopic) ? [lessonTopic, ...DOMAINS] : DOMAINS;
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [selectedWord, setSelectedWord] = useState<ReadingWord>(INITIAL_READING_DATA.words[0]);
  const [miniQuizChoices, setMiniQuizChoices] = useState<Record<string, number>>({});

  const [clozeChoices, setClozeChoices] = useState<Record<number, number>>({});
  const [clozeSubmitted, setClozeSubmitted] = useState(false);

  const [orderedBlocks, setOrderedBlocks] = useState(() =>
    shuffleOrder(INITIAL_READING_DATA.orderingBlocks)
  );
  const [orderChecked, setOrderChecked] = useState(false);

  const handleGenerateReading = async () => {
    setIsGenerating(true);
    setGenError(null);
    try {
      const res = await fetch('/api/reading/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: selectedDomain, level: lessonLevel }),
      });
      const data: ReadingExerciseData & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate reading module.');

      setReading(data);
      if (data.words?.[0]) setSelectedWord(data.words[0]);
      setMiniQuizChoices({});
      setClozeChoices({});
      setClozeSubmitted(false);
      setOrderedBlocks(shuffleOrder(data.orderingBlocks));
      setOrderChecked(false);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Generation error.');
    } finally {
      setIsGenerating(false);
    }
  };
  useEffect(() => {
    if (lessonTopic) handleGenerateReading();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const speakWord = (word: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(word);
      u.lang = 'en-GB';
      u.rate = 0.88;
      window.speechSynthesis.speak(u);
    }
  };

  const renderHighlightedParagraph = (paragraph: string) => {
    if (!reading.words.length) return paragraph;
    const escaped = reading.words.map((w) => w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');
    const parts = paragraph.split(regex);

    return parts.map((part, idx) => {
      const matchedWord = reading.words.find((w) => w.word.toLowerCase() === part.toLowerCase());
      if (!matchedWord) return <span key={idx}>{part}</span>;
      const isSelected = selectedWord?.word.toLowerCase() === matchedWord.word.toLowerCase();
      return (
        <button
          key={idx}
          type="button"
          onClick={() => setSelectedWord(matchedWord)}
          className={`inline px-1.5 py-0.5 mx-0.5 rounded font-medium transition-colors border-b-2 ${
            isSelected
              ? 'bg-blue-800 text-white border-blue-900'
              : 'bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100'
          }`}
        >
          {part}
        </button>
      );
    });
  };

  const renderMcClozePassage = () => {
    const parts = reading.clozePassage.split(/(\{\{\d+\}\})/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\{\{(\d+)\}\}$/);
      if (!match) return <span key={idx}>{part}</span>;
      const gapIdx = Number(match[1]);
      const item = reading.clozeItems.find((c) => c.index === gapIdx);
      if (!item) return null;
      const chosenIdx = clozeChoices[gapIdx];
      const chosenWord = chosenIdx !== undefined ? item.options[chosenIdx] : null;
      const isCorrect = clozeSubmitted && chosenIdx === item.correctIndex;

      return (
        <span
          key={idx}
          className={`inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded border text-sm font-semibold ${
            !clozeSubmitted
              ? chosenWord
                ? 'bg-blue-50 border-blue-300 text-blue-900'
                : 'bg-slate-100 border-slate-300 text-slate-500'
              : isCorrect
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          <span className="font-mono text-xs opacity-70">({gapIdx})</span>
          <span>{chosenWord || '______'}</span>
        </span>
      );
    });
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedBlocks.length) return;
    const copy = [...orderedBlocks];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setOrderedBlocks(copy);
    if (orderChecked) setOrderChecked(false);
  };

  const handleCheckCloze = () => {
    setClozeSubmitted(true);
    let score = 0;
    reading.clozeItems.forEach((item) => {
      const picked = clozeChoices[item.index];
      if (picked === item.correctIndex) {
        score += 1;
      } else if (picked !== undefined) {
        onLogMistake({
          module: 'reading',
          prompt: `Multiple-Choice Cloze (${reading.title}) · Gap ${item.index}`,
          userAnswer: item.options[picked],
          correction: item.options[item.correctIndex],
          rule: item.explanation,
        });
      }
    });
    if (score > 0) onAwardXP(score * 10, `${reading.id}-mc-cloze`);
  };

  const handleCheckOrder = () => {
    setOrderChecked(true);
    const allRight = orderedBlocks.every((b, idx) => b.correctPosition === idx);
    if (allRight) {
      onAwardXP(25, `${reading.id}-ordering`);
    }
  };

  const isSaved = selectedWord
    ? savedVocab.some((v) => v.word.toLowerCase() === selectedWord.word.toLowerCase())
    : false;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-blue-800">Module 03 · Lexical Precision &amp; Cohesion</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
            Reading &amp; Vocabulary in Context
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Click any highlighted C1 word in the passage to inspect its collocations, hear pronunciation, and save it to your Study Vault.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            aria-label="Reading domain"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-700"
          >
            {domainOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerateReading}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {isGenerating ? 'Generating Article...' : 'New Reading'}
          </button>
        </div>
      </div>

      {genError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{genError}</span>
        </div>
      )}

      {/* Split Reading + Lexicon Side Card */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <article className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <p className="text-xs text-slate-500">{reading.domain}</p>
            <h2 className="font-display text-2xl font-semibold text-slate-900 mt-1">
              {reading.title}
            </h2>
          </div>

          <div className="space-y-4 text-[16px] leading-[1.75] text-slate-800">
            {reading.articleParagraphs.map((para, pIdx) => (
              <p key={pIdx}>{renderHighlightedParagraph(para)}</p>
            ))}
          </div>
        </article>

        {/* Lexicon Inspector Side Card */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 lg:sticky lg:top-20">
          {selectedWord && (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-400">Lexicon Inspector</p>
                  <div className="flex flex-wrap items-baseline gap-2 mt-1">
                    <h3 className="font-display text-2xl font-semibold text-slate-900">
                      {selectedWord.lemma}
                    </h3>
                    <span className="font-mono text-xs text-slate-500">{selectedWord.ipa}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{selectedWord.pos}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakWord(selectedWord.lemma)}
                    aria-label="Pronounce word"
                    className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 hover:border-blue-600 hover:text-blue-800 transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onToggleSaveVocab({
                        word: selectedWord.lemma,
                        pos: selectedWord.pos,
                        ipa: selectedWord.ipa,
                        definition: selectedWord.definition,
                        collocations: selectedWord.collocations,
                        exampleSentence: selectedWord.exampleSentence,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                      isSaved
                        ? 'bg-blue-800 text-white border-blue-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {isSaved ? 'Saved' : 'Save'}
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <p className="text-slate-800 leading-relaxed">{selectedWord.definition}</p>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 italic">
                  “{selectedWord.exampleSentence}”
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">High-Value Collocations</p>
                  <p className="text-xs font-medium text-slate-800">
                    {selectedWord.collocations.join(' · ')}
                  </p>
                </div>
              </div>

              {/* Word Mini-Quiz */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">Quick Check</p>
                <p className="text-sm text-slate-800">{selectedWord.miniQuizQuestion}</p>
                <div className="space-y-1.5">
                  {selectedWord.miniQuizOptions.map((opt, idx) => {
                    const chosen = miniQuizChoices[selectedWord.word];
                    const answered = chosen !== undefined;
                    const isCorrect = idx === selectedWord.miniQuizCorrectIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (answered) return;
                          setMiniQuizChoices((prev) => ({ ...prev, [selectedWord.word]: idx }));
                          if (isCorrect) onAwardXP(10, `${reading.id}-word-${selectedWord.word}`);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs rounded-lg border transition-colors flex items-center justify-between ${
                          !answered
                            ? 'bg-white border-slate-200 hover:border-blue-600 text-slate-800'
                            : isCorrect
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                            : chosen === idx
                            ? 'bg-red-50 border-red-300 text-red-900'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <span>{opt}</span>
                        {answered && isCorrect && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                        {answered && chosen === idx && !isCorrect && (
                          <X className="w-3.5 h-3.5 text-red-700" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Below-Article Exercises: MC Cloze + Paragraph Ordering */}
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {/* Multiple-Choice Cloze */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Task 01 · Cambridge Part 1 Style</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              Multiple-Choice Cloze
            </h3>
            <p className="text-xs text-slate-600 mt-1">{reading.clozeIntroText}</p>
          </div>

          <p className="text-base leading-[1.9] text-slate-800 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            {renderMcClozePassage()}
          </p>

          <div className="space-y-4">
            {reading.clozeItems.map((item) => {
              const chosen = clozeChoices[item.index];
              return (
                <div key={item.id} className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-600">Gap ({item.index})</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {item.options.map((opt, oIdx) => {
                      const active = chosen === oIdx;
                      const isCorrect = oIdx === item.correctIndex;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => {
                            setClozeChoices((prev) => ({ ...prev, [item.index]: oIdx }));
                            if (clozeSubmitted) setClozeSubmitted(false);
                          }}
                          className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                            !clozeSubmitted
                              ? active
                                ? 'bg-blue-800 text-white border-blue-800'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-600'
                              : isCorrect
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                              : active
                              ? 'bg-red-50 text-red-900 border-red-400'
                              : 'bg-slate-50 text-slate-500 border-slate-200'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {clozeSubmitted && <p className="text-xs text-slate-600">{item.explanation}</p>}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCheckCloze}
            className="px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 transition-colors"
          >
            Check Cloze Choices
          </button>
        </section>

        {/* Paragraph Ordering */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Task 02 · Discourse Markers</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              {reading.orderingTitle}
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Reorder the four C1 segments from opening context to concluding synthesis.
            </p>
          </div>

          <div className="space-y-3">
            {orderedBlocks.map((block, idx) => {
              const isInRightPlace = orderChecked && block.correctPosition === idx;
              return (
                <div
                  key={block.id}
                  className={`p-4 rounded-lg border transition-colors flex items-start gap-3 ${
                    !orderChecked
                      ? 'bg-slate-50/70 border-slate-200'
                      : isInRightPlace
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : 'bg-amber-50/60 border-amber-300'
                  }`}
                >
                  <span className="font-mono text-xs font-semibold text-slate-500 pt-0.5 tabular-nums">
                    0{idx + 1}
                  </span>

                  <div className="flex-1 space-y-1.5">
                    <p className="text-sm text-slate-800 leading-relaxed">{block.text}</p>
                    {orderChecked && (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold">
                          {isInRightPlace ? 'Correct Position:' : `Target Position 0${block.correctPosition + 1}:`}{' '}
                        </span>
                        {block.discourseCue}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move paragraph up"
                      className="p-1.5 bg-white border border-slate-200 rounded hover:border-blue-600 disabled:opacity-35 transition-colors"
                    >
                      <ArrowUp className="w-3.5 h-3.5 text-slate-700" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, 1)}
                      disabled={idx === orderedBlocks.length - 1}
                      aria-label="Move paragraph down"
                      className="p-1.5 bg-white border border-slate-200 rounded hover:border-blue-600 disabled:opacity-35 transition-colors"
                    >
                      <ArrowDown className="w-3.5 h-3.5 text-slate-700" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCheckOrder}
            className="px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 transition-colors"
          >
            Check Paragraph Order
          </button>
        </section>
      </div>
    </div>
  );
};
