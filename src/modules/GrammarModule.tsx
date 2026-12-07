import React, { useEffect, useState } from 'react';
import { Check, X, Lightbulb, RefreshCw, ArrowRight, AlertTriangle, Loader2 } from 'lucide-react';
import type {
  GrammarSet,
  KeyWordTransformation,
  ModuleId,
  TransformationGradeResult,
} from '../types';
import { INITIAL_GRAMMAR_SET } from '../data/sampleData';

interface GrammarModuleProps {
  /** When opened from a course lesson: topic & level to generate content for */
  lessonTopic?: string;
  lessonLevel?: string;
  injectedTransformations: KeyWordTransformation[];
  completedIds: string[];
  onAwardXP: (amount: number, exerciseId?: string) => void;
  onLogMistake: (entry: {
    module: ModuleId;
    prompt: string;
    userAnswer: string;
    correction: string;
    rule: string;
  }) => void;
}

type GrammarTab = 'transformations' | 'cloze' | 'upgrades';

export const GrammarModule: React.FC<GrammarModuleProps> = ({
  lessonTopic,
  lessonLevel,
  injectedTransformations,
  completedIds,
  onAwardXP,
  onLogMistake,
}) => {
  const [activeTab, setActiveTab] = useState<GrammarTab>('transformations');
  const [grammarSet, setGrammarSet] = useState<GrammarSet>(INITIAL_GRAMMAR_SET);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [previousTopics, setPreviousTopics] = useState<string[]>(['Digital Culture & Attention']);

  // Transformations state
  const [kwtInputs, setKwtInputs] = useState<Record<string, string>>({});
  const [kwtHints, setKwtHints] = useState<Record<string, boolean>>({});
  const [kwtResults, setKwtResults] = useState<Record<string, TransformationGradeResult>>({});
  const [kwtLoading, setKwtLoading] = useState<Record<string, boolean>>({});
  const [kwtErrors, setKwtErrors] = useState<Record<string, string>>({});

  // Open Cloze state
  const [clozeInputs, setClozeInputs] = useState<Record<number, string>>({});
  const [clozeChecked, setClozeChecked] = useState(false);
  const [clozeHintIdx, setClozeHintIdx] = useState<number | null>(null);

  // Sentence Upgrade state
  const [activeUpgradeTarget, setActiveUpgradeTarget] = useState<{
    exerciseId: string;
    targetId: string;
  } | null>(null);
  const [selectedUpgrades, setSelectedUpgrades] = useState<Record<string, string>>({});

  const allTransformations = [...injectedTransformations, ...grammarSet.transformations];

  const handleGenerateNewSet = async () => {
    setIsGenerating(true);
    setGenError(null);
    const topics = [
      'Sustainable Architecture',
      'Behavioral Economics',
      'Media Literacy & Public Discourse',
      'Global Supply Chains',
      'Scientific Innovation & Ethics',
    ];
    const nextTopic =
      lessonTopic && !previousTopics.includes(lessonTopic)
        ? lessonTopic
        : topics[previousTopics.length % topics.length];

    try {
      const res = await fetch('/api/grammar/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: nextTopic, previousTopics, level: lessonLevel }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate new exercise set.');
      }
      setGrammarSet(data);
      setPreviousTopics((prev) => [...prev, nextTopic]);
      setKwtInputs({});
      setKwtHints({});
      setKwtResults({});
      setKwtErrors({});
      setClozeInputs({});
      setClozeChecked(false);
      setClozeHintIdx(null);
      setSelectedUpgrades({});
      setActiveUpgradeTarget(null);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Could not generate new exercises.');
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (lessonTopic) handleGenerateNewSet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGradeTransformation = async (item: KeyWordTransformation) => {
    const userInput = (kwtInputs[item.id] ?? '').trim();
    if (!userInput) return;

    setKwtLoading((prev) => ({ ...prev, [item.id]: true }));
    setKwtErrors((prev) => ({ ...prev, [item.id]: '' }));

    try {
      const res = await fetch('/api/grammar/grade-transformation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          b1Sentence: item.b1Sentence,
          keyword: item.keyword,
          targetPrefix: item.targetPrefix,
          targetSuffix: item.targetSuffix,
          userInput,
          modelAnswer: item.modelAnswer,
        }),
      });
      const result: TransformationGradeResult & { error?: string } = await res.json();
      if (!res.ok) {
        throw new Error(result.error || 'Failed to grade transformation.');
      }
      setKwtResults((prev) => ({ ...prev, [item.id]: result }));
      if (result.score > 0) {
        onAwardXP(result.xpEarned || result.score * 15, item.id);
      }
      if (result.score < 2) {
        onLogMistake({
          module: 'grammar',
          prompt: `${item.b1Sentence} [${item.keyword}]`,
          userAnswer: result.userFullSentence || userInput,
          correction: result.idealSentence || `${item.targetPrefix} ${item.modelAnswer} ${item.targetSuffix}`.trim(),
          rule: result.grammarRule || item.grammarRule,
        });
      }
    } catch (err) {
      setKwtErrors((prev) => ({
        ...prev,
        [item.id]: err instanceof Error ? err.message : 'Grading request failed.',
      }));
    } finally {
      setKwtLoading((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  const handleCheckCloze = () => {
    setClozeChecked(true);
    let correctCount = 0;
    grammarSet.openCloze.blanks.forEach((b) => {
      const val = (clozeInputs[b.index] ?? '').trim().toLowerCase();
      const accepted = b.acceptableAnswers.map((a) => a.toLowerCase());
      if (accepted.includes(val) || b.answer.toLowerCase() === val) {
        correctCount += 1;
      } else if (val) {
        onLogMistake({
          module: 'grammar',
          prompt: `Open Cloze (${grammarSet.openCloze.title}) · Gap ${b.index}`,
          userAnswer: clozeInputs[b.index] || '(blank)',
          correction: b.answer,
          rule: b.explanation,
        });
      }
    });
    if (correctCount > 0) {
      onAwardXP(correctCount * 8, `${grammarSet.openCloze.id}-cloze`);
    }
  };

  const renderClozePassage = () => {
    const parts = grammarSet.openCloze.textWithPlaceholders.split(/(\{\{\d+\}\})/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\{\{(\d+)\}\}$/);
      if (!match) {
        return <span key={idx}>{part}</span>;
      }
      const gapIndex = Number(match[1]);
      const blank = grammarSet.openCloze.blanks.find((b) => b.index === gapIndex);
      const val = clozeInputs[gapIndex] ?? '';
      const isRight =
        clozeChecked &&
        blank &&
        (blank.acceptableAnswers.some((a) => a.toLowerCase() === val.trim().toLowerCase()) ||
          blank.answer.toLowerCase() === val.trim().toLowerCase());

      return (
        <span key={idx} className="inline-flex items-baseline gap-1 mx-1 align-baseline">
          <span className="font-mono text-xs text-slate-400 select-none">({gapIndex})</span>
          <input
            type="text"
            value={val}
            onChange={(e) => {
              setClozeInputs((prev) => ({ ...prev, [gapIndex]: e.target.value }));
              if (clozeChecked) setClozeChecked(false);
            }}
            onFocus={() => setClozeHintIdx(gapIndex)}
            aria-label={`Blank ${gapIndex}`}
            className={`w-28 px-2 py-0.5 text-sm font-medium border-b-2 bg-slate-50 focus:outline-none transition-colors rounded-t ${
              !clozeChecked
                ? 'border-slate-300 focus:border-blue-700 text-slate-900'
                : isRight
                ? 'border-emerald-600 bg-emerald-50/70 text-emerald-900'
                : 'border-red-500 bg-red-50/70 text-red-900'
            }`}
            placeholder="word..."
          />
          {clozeChecked && blank && !isRight && (
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              {blank.answer}
            </span>
          )}
        </span>
      );
    });
  };

  const renderUpgradeSentence = (exerciseId: string, template: string) => {
    const ex = grammarSet.upgrades.find((u) => u.id === exerciseId);
    if (!ex) return null;
    const parts = template.split(/(\{\{[^}]+\}\})/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\{\{([^}]+)\}\}$/);
      if (!match) return <span key={idx}>{part}</span>;
      const targetId = match[1];
      const target = ex.targets.find((t) => t.id === targetId);
      if (!target) return null;

      const key = `${exerciseId}:${targetId}`;
      const chosenPhrase = selectedUpgrades[key];
      const chosenOption = target.options.find((o) => o.phrase === chosenPhrase);
      const isSelected = activeUpgradeTarget?.exerciseId === exerciseId && activeUpgradeTarget?.targetId === targetId;

      return (
        <button
          key={idx}
          type="button"
          onClick={() => setActiveUpgradeTarget({ exerciseId, targetId })}
          className={`inline mx-1 px-2 py-0.5 rounded border text-left transition-colors font-medium ${
            chosenOption?.isBestC1
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : chosenOption
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : isSelected
              ? 'bg-blue-50 border-blue-600 text-blue-900'
              : 'bg-amber-50/70 border-amber-300/80 text-slate-800 hover:border-blue-600'
          }`}
        >
          {chosenPhrase || target.b1Phrase}
        </button>
      );
    });
  };

  return (
    <div className="space-y-8">
      {/* Module Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-blue-800">Module 01 · Cambridge CAE Paper 1</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
            Interactive Grammar &amp; Use of English
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Transform B1 phrasing into C1 precision through key word transformations, contextual open cloze, and idiomatic sentence upgrades.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateNewSet}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {isGenerating ? 'Generating Set...' : 'Generate New Set'}
        </button>
      </div>

      {genError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{genError}</span>
        </div>
      )}

      {/* Segmented Task Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
        <button
          type="button"
          onClick={() => setActiveTab('transformations')}
          className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'transformations'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Key Word Transformations ({allTransformations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cloze')}
          className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'cloze'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Open Cloze ({grammarSet.openCloze.blanks.length} Gaps)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('upgrades')}
          className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            activeTab === 'upgrades'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Sentence Upgrade Builder ({grammarSet.upgrades.length})
        </button>
      </div>

      {/* 1A: KEY WORD TRANSFORMATIONS */}
      {activeTab === 'transformations' && (
        <div className="space-y-6">
          {allTransformations.map((item, idx) => {
            const result = kwtResults[item.id];
            const isLoading = kwtLoading[item.id];
            const showHint = kwtHints[item.id];
            const isSolved = completedIds.includes(item.id) || (result && result.score === 2);

            return (
              <section
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-700">
                      Item {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.source === 'speaking_mistake'
                        ? 'Personalized from Speaking Roleplay'
                        : 'CAE Part 4 Transformation'}
                    </span>
                    {isSolved && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <Check className="w-3.5 h-3.5" /> Mastered
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setKwtHints((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-800 font-medium transition-colors"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {showHint ? 'Hide Hint' : 'Show Hint'}
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-400">Original B1 Sentence</p>
                  <p className="text-base text-slate-800">{item.b1Sentence}</p>
                </div>

                <div className="flex items-center gap-3 py-1">
                  <span className="text-xs text-slate-500">Keyword (do not alter):</span>
                  <span className="font-mono text-sm font-semibold tracking-wider text-blue-900 bg-blue-50 border border-blue-200 px-3 py-1 rounded">
                    {item.keyword}
                  </span>
                </div>

                {showHint && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Examiner Hint: </span>
                    {item.hint}
                  </div>
                )}

                <div className="space-y-3 pt-1">
                  <label htmlFor={`kwt-input-${item.id}`} className="block text-xs font-medium text-slate-500">
                    Complete the C1 Rewrite
                  </label>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-base text-slate-800 leading-relaxed flex flex-wrap items-center gap-2">
                    {item.targetPrefix && <span>{item.targetPrefix}</span>}
                    <input
                      id={`kwt-input-${item.id}`}
                      type="text"
                      value={kwtInputs[item.id] ?? ''}
                      onChange={(e) => setKwtInputs((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleGradeTransformation(item);
                      }}
                      placeholder="Type the missing C1 transformation..."
                      className="flex-1 min-w-[220px] px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    {item.targetSuffix && <span>{item.targetSuffix}</span>}
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleGradeTransformation(item)}
                      disabled={isLoading || !(kwtInputs[item.id] ?? '').trim()}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 disabled:opacity-50 transition-colors"
                    >
                      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                      {isLoading ? 'Grading...' : 'Grade Transformation'}
                    </button>
                  </div>
                </div>

                {kwtErrors[item.id] && (
                  <p className="text-sm text-red-700">{kwtErrors[item.id]}</p>
                )}

                {result && (
                  <div
                    className={`p-4 rounded-lg border space-y-3 ${
                      result.score === 2
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : result.score === 1
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-red-50/70 border-red-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        {result.score === 2 ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-800">
                            <Check className="w-4 h-4" /> Full C1 Marks (2/2)
                          </span>
                        ) : result.score === 1 ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-800">
                            <AlertTriangle className="w-4 h-4" /> Partial Credit (1/2)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-red-800">
                            <X className="w-4 h-4" /> Needs Revision (0/2)
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                        +{result.xpEarned} XP
                      </span>
                    </div>

                    {/* Exact Diff View */}
                    {result.diffTokens && result.diffTokens.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-slate-500">Token Comparison</p>
                        <div className="flex flex-wrap gap-1.5 p-3 bg-white border border-slate-200 rounded-md text-sm">
                          {result.diffTokens.map((tok, tIdx) => (
                            <span
                              key={tIdx}
                              className={`px-1.5 py-0.5 rounded ${
                                tok.status === 'match'
                                  ? 'text-slate-800'
                                  : tok.status === 'missing'
                                  ? 'bg-emerald-100 text-emerald-900 underline decoration-emerald-600'
                                  : tok.status === 'extra'
                                  ? 'bg-red-100 text-red-800 line-through'
                                  : 'bg-amber-100 text-amber-900 font-medium'
                              }`}
                            >
                              {tok.text}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="text-sm text-slate-800 space-y-1">
                      <p>
                        <span className="font-semibold">Model C1 Answer: </span>
                        {result.idealSentence}
                      </p>
                      <p className="text-slate-700">{result.explanation}</p>
                      <p className="text-xs text-slate-600 pt-1">
                        <span className="font-semibold">Grammar Rule: </span>
                        {result.grammarRule}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* 1B: OPEN CLOZE */}
      {activeTab === 'cloze' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs text-slate-500">{grammarSet.openCloze.topic}</p>
              <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
                {grammarSet.openCloze.title}
              </h2>
            </div>
            <span className="text-xs text-slate-500">Type one word per gap · Click a gap for a hint</span>
          </div>

          <div className="text-base sm:text-[17px] leading-[2.1] text-slate-800">
            {renderClozePassage()}
          </div>

          {clozeHintIdx !== null && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-900">
                  Gap ({clozeHintIdx}) Hint ·{' '}
                  {grammarSet.openCloze.blanks.find((b) => b.index === clozeHintIdx)?.category}:{' '}
                </span>
                {grammarSet.openCloze.blanks.find((b) => b.index === clozeHintIdx)?.hint}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleCheckCloze}
              className="px-4 py-2 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 transition-colors"
            >
              Check All Blanks
            </button>
            <button
              type="button"
              onClick={() => {
                setClozeInputs({});
                setClozeChecked(false);
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Clear Answers
            </button>
          </div>

          {clozeChecked && (
            <div className="pt-4 border-t border-slate-200 grid sm:grid-cols-2 gap-3">
              {grammarSet.openCloze.blanks.map((b) => {
                const userVal = (clozeInputs[b.index] ?? '').trim();
                const ok =
                  b.acceptableAnswers.some((a) => a.toLowerCase() === userVal.toLowerCase()) ||
                  b.answer.toLowerCase() === userVal.toLowerCase();
                return (
                  <div
                    key={b.id}
                    className={`p-3 rounded-lg border text-xs space-y-1 ${
                      ok ? 'bg-emerald-50/50 border-emerald-200' : 'bg-red-50/50 border-red-200'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-slate-900">
                        Gap ({b.index}): {b.answer}
                      </span>
                      <span className={ok ? 'text-emerald-700' : 'text-red-700'}>
                        {ok ? 'Correct' : `Entered: ${userVal || '—'}`}
                      </span>
                    </div>
                    <p className="text-slate-600">{b.explanation}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 1C: SENTENCE UPGRADE BUILDER */}
      {activeTab === 'upgrades' && (
        <div className="space-y-6">
          {grammarSet.upgrades.map((ex) => {
            const activeTarget =
              activeUpgradeTarget?.exerciseId === ex.id
                ? ex.targets.find((t) => t.id === activeUpgradeTarget.targetId)
                : null;

            return (
              <section key={ex.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{ex.contextLabel}</span>
                  <span>Click highlighted B1 phrases to swap in C1 collocations</span>
                </div>

                <p className="text-lg leading-relaxed text-slate-900">
                  {renderUpgradeSentence(ex.id, ex.templateSentence)}
                </p>

                {activeTarget && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Replacing B1 phrase: <strong className="text-slate-900">“{activeTarget.b1Phrase}”</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveUpgradeTarget(null)}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      {activeTarget.options.map((opt) => {
                        const key = `${ex.id}:${activeTarget.id}`;
                        const isChosen = selectedUpgrades[key] === opt.phrase;
                        return (
                          <button
                            key={opt.phrase}
                            type="button"
                            onClick={() => {
                              setSelectedUpgrades((prev) => ({ ...prev, [key]: opt.phrase }));
                              if (opt.isBestC1) {
                                onAwardXP(12, `${ex.id}-${activeTarget.id}`);
                              } else {
                                onLogMistake({
                                  module: 'grammar',
                                  prompt: `Upgrade "${activeTarget.b1Phrase}" (${ex.contextLabel})`,
                                  userAnswer: opt.phrase,
                                  correction:
                                    activeTarget.options.find((o) => o.isBestC1)?.phrase || opt.phrase,
                                  rule: opt.nuance,
                                });
                              }
                            }}
                            className={`text-left p-3.5 rounded-lg border transition-colors space-y-1.5 ${
                              isChosen
                                ? opt.isBestC1
                                  ? 'bg-emerald-50 border-emerald-400'
                                  : 'bg-amber-50 border-amber-400'
                                : 'bg-white border-slate-200 hover:border-blue-500'
                            }`}
                          >
                            <p className="text-sm font-semibold text-slate-900">{opt.phrase}</p>
                            {isChosen && (
                              <>
                                <p
                                  className={`text-xs font-medium ${
                                    opt.isBestC1 ? 'text-emerald-700' : 'text-amber-700'
                                  }`}
                                >
                                  {opt.isBestC1 ? 'C1 Precision Match' : opt.register}
                                </p>
                                <p className="text-xs text-slate-600">{opt.nuance}</p>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
