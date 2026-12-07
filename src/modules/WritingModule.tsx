import React, { useState } from 'react';
import {
  Check,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import type { WritingEvaluation, WritingPrompt, WritingUpgradeItem } from '../types';
import { INITIAL_WRITING_PROMPT } from '../data/sampleData';

interface WritingModuleProps {
  onAwardXP: (amount: number, exerciseId?: string) => void;
}

const TASK_TYPES: Array<WritingPrompt['taskType']> = [
  'Formal Proposal',
  'Opinion Essay',
  'Persuasive Executive Email',
  'Editorial Review',
];

export const WritingModule: React.FC<WritingModuleProps> = ({ onAwardXP }) => {
  const [prompt, setPrompt] = useState<WritingPrompt>(INITIAL_WRITING_PROMPT);
  const [selectedTaskType, setSelectedTaskType] = useState<WritingPrompt['taskType']>('Formal Proposal');
  const [draft, setDraft] = useState<string>(
    'In light of recent changes in how our employees work, I think we should change our learning budget. Many people do not get much value from flying to big conferences. Instead, giving each worker a personal learning stipend will yield substantial returns for the whole company. Not only will teams learn faster, but we will also make people happier to stay with us. By letting managers track progress quarterly, we can also mitigate the risk of wasting money on unused courses.'
  );
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [evaluation, setEvaluation] = useState<WritingEvaluation | null>(null);
  const [selectedUpgrade, setSelectedUpgrade] = useState<WritingUpgradeItem | null>(null);
  const [appliedUpgradeIds, setAppliedUpgradeIds] = useState<string[]>([]);

  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  const isTargetIncluded = (patterns: string[]) => {
    const lower = draft.toLowerCase();
    return patterns.some((p) => lower.includes(p.toLowerCase()));
  };

  const handleGeneratePrompt = async () => {
    setIsGeneratingPrompt(true);
    setError(null);
    try {
      const res = await fetch('/api/writing/generate-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskType: selectedTaskType }),
      });
      const data: WritingPrompt & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate writing prompt.');
      setPrompt(data);
      setDraft('');
      setEvaluation(null);
      setSelectedUpgrade(null);
      setAppliedUpgradeIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt generation failed.');
    } finally {
      setIsGeneratingPrompt(false);
    }
  };

  const handleEvaluate = async () => {
    setIsEvaluating(true);
    setError(null);
    try {
      const res = await fetch('/api/writing/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: draft,
          promptTitle: prompt.title,
          taskType: prompt.taskType,
          targetExpressions: prompt.targetExpressions.map((t) => t.expression),
        }),
      });
      const data: WritingEvaluation & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Writing analysis failed.');
      setEvaluation(data);
      setAppliedUpgradeIds([]);
      setSelectedUpgrade(data.upgrades?.[0] || null);
      onAwardXP(data.xpEarned || 35, `${prompt.id}-eval`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleApplyUpgrade = (upgrade: WritingUpgradeItem) => {
    if (!draft.includes(upgrade.b1Segment)) return;
    const updated = draft.replace(upgrade.b1Segment, upgrade.c1Replacement);
    setDraft(updated);
    setAppliedUpgradeIds((prev) => [...prev, upgrade.id]);
    onAwardXP(8);
  };

  const renderInteractiveDiff = () => {
    if (!evaluation) return null;
    const pendingUpgrades = evaluation.upgrades.filter(
      (u) => !appliedUpgradeIds.includes(u.id) && draft.includes(u.b1Segment)
    );

    if (pendingUpgrades.length === 0) {
      return <p className="text-base leading-[1.8] text-slate-800 whitespace-pre-wrap">{draft}</p>;
    }

    // Build non-overlapping highlighted segments
    type Seg = { text: string; upgrade?: WritingUpgradeItem };
    let segments: Seg[] = [{ text: draft }];

    for (const upg of pendingUpgrades) {
      const next: Seg[] = [];
      let replacedOnce = false;
      for (const seg of segments) {
        if (seg.upgrade || replacedOnce) {
          next.push(seg);
          continue;
        }
        const idx = seg.text.indexOf(upg.b1Segment);
        if (idx === -1) {
          next.push(seg);
          continue;
        }
        replacedOnce = true;
        if (idx > 0) next.push({ text: seg.text.slice(0, idx) });
        next.push({ text: upg.b1Segment, upgrade: upg });
        const after = seg.text.slice(idx + upg.b1Segment.length);
        if (after) next.push({ text: after });
      }
      segments = next;
    }

    return (
      <p className="text-base leading-[1.85] text-slate-800 whitespace-pre-wrap">
        {segments.map((seg, idx) =>
          seg.upgrade ? (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedUpgrade(seg.upgrade!)}
              className={`inline px-1.5 py-0.5 rounded border-b-2 transition-colors text-left font-medium ${
                selectedUpgrade?.id === seg.upgrade.id
                  ? 'bg-amber-200 border-amber-700 text-amber-950'
                  : 'bg-amber-100/80 border-amber-500 text-amber-950 hover:bg-amber-200'
              }`}
            >
              {seg.text}
            </button>
          ) : (
            <span key={idx}>{seg.text}</span>
          )
        )}
      </p>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-blue-800">Module 04 · Register &amp; Lexical Upgrades</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1">
            Guided Writing &amp; Live Diff Editor
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Draft your response while ticking off required C1 expressions in real time, then inspect amber B1 phrases and apply one-click C1 upgrades.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedTaskType}
            onChange={(e) => setSelectedTaskType(e.target.value as WritingPrompt['taskType'])}
            aria-label="Writing task type"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-700"
          >
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGeneratePrompt}
            disabled={isGeneratingPrompt}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isGeneratingPrompt ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {isGeneratingPrompt ? 'Creating Task...' : 'New Writing Prompt'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Prompt Brief + Live Target Checklist */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium text-blue-800">{prompt.taskType}</span>
              <span className="font-mono tabular-nums">
                Target: {prompt.wordTargetMin}–{prompt.wordTargetMax} words
              </span>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900">{prompt.title}</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{prompt.scenario}</p>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <label htmlFor="writing-editor" className="text-sm font-semibold text-slate-900">
                Your Draft
              </label>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {wordCount} words
              </span>
            </div>

            <textarea
              id="writing-editor"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={9}
              placeholder="Write your C1 response here. Watch the target expressions checklist tick off automatically as you incorporate them..."
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-lg text-base leading-relaxed text-slate-900 focus:outline-none focus:bg-white focus:border-blue-700 transition-colors resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Sample B1/B2 draft pre-loaded — edit freely or submit right away to test the Live Diff.
              </p>
              <button
                type="button"
                onClick={handleEvaluate}
                disabled={isEvaluating || wordCount < 10}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-blue-800 text-white rounded-lg hover:bg-blue-900 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {isEvaluating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {isEvaluating ? 'Analyzing Register & Band...' : 'Analyze & Upgrade Writing'}
              </button>
            </div>
          </section>
        </div>

        {/* Live Checklist Sidebar */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-400">Live Detection</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
              Target C1 Expressions
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              Ticks off automatically as you include each structure in your draft.
            </p>
          </div>

          <ul className="space-y-3">
            {prompt.targetExpressions.map((item) => {
              const matched = isTargetIncluded(item.matchPatterns);
              return (
                <li
                  key={item.id}
                  className={`p-3.5 rounded-lg border transition-colors space-y-1 ${
                    matched
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        matched ? 'text-emerald-900' : 'text-slate-800'
                      }`}
                    >
                      {item.expression}
                    </span>
                    <span
                      className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                        matched
                          ? 'bg-emerald-700 text-white'
                          : 'border border-slate-300 bg-white'
                      }`}
                    >
                      {matched && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{item.usageNote}</p>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      {/* Interactive Side-by-Side Diff & Band Score */}
      {evaluation && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-medium text-blue-800">Cambridge Assessment Summary</p>
              <h3 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                Estimated Level: {evaluation.cefrBand} ·{' '}
                <span className="font-mono tabular-nums">{evaluation.cambridgeScore}/210</span>
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">{evaluation.overallSummary}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {(
                [
                  ['Content', evaluation.criteria.content],
                  ['Comm. Ach.', evaluation.criteria.communicativeAchievement],
                  ['Organisation', evaluation.criteria.organisation],
                  ['Language', evaluation.criteria.language],
                ] as const
              ).map(([label, score]) => (
                <div key={label} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
                    {score}/5
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left Pane: Highlighted Interactive Draft */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-700">
                  Interactive Draft Diff (Click amber B1 phrases)
                </span>
                <span className="font-mono tabular-nums">
                  {evaluation.upgrades.length - appliedUpgradeIds.length} upgrades remaining
                </span>
              </div>
              <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg">
                {renderInteractiveDiff()}
              </div>
            </div>

            {/* Right Pane: Selected C1 Upgrade Card */}
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold text-slate-700">C1 Upgrade Inspector</p>
              {selectedUpgrade && !appliedUpgradeIds.includes(selectedUpgrade.id) ? (
                <div className="p-5 bg-white border border-slate-200 rounded-lg space-y-4">
                  <div className="text-xs font-medium text-amber-800">{selectedUpgrade.category}</div>
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs text-slate-400">Original B1 Phrasing</p>
                      <p className="text-sm text-amber-900 bg-amber-50 px-2.5 py-1.5 rounded mt-1">
                        {selectedUpgrade.b1Segment}
                      </p>
                    </div>
                    <div className="flex justify-center py-0.5">
                      <ArrowRight className="w-4 h-4 text-slate-400 rotate-90" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Suggested C1 Upgrade</p>
                      <p className="text-sm font-semibold text-emerald-950 bg-emerald-50 px-2.5 py-1.5 rounded mt-1">
                        {selectedUpgrade.c1Replacement}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedUpgrade.rationale}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleApplyUpgrade(selectedUpgrade)}
                    disabled={!draft.includes(selectedUpgrade.b1Segment)}
                    className="w-full py-2 px-4 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors"
                  >
                    Apply C1 Upgrade to Draft
                  </button>
                </div>
              ) : (
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
                  {appliedUpgradeIds.length > 0
                    ? 'All selected upgrades have been applied to your draft. Re-analyze anytime to check your updated CEFR band.'
                    : 'Click any amber phrase on the left to inspect and apply its C1 upgrade.'}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
