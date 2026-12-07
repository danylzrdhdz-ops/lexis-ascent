import React, { useState, useEffect } from 'react';
import { X, Volume2, Trash2, RotateCcw, KeyRound } from 'lucide-react';
import { clearGeminiKey } from '../ai/geminiKey';
import type { MistakeLogItem, SavedVocabItem } from '../types';

interface StudyVaultDrawerProps {
  isOpen: boolean;
  initialTab: 'vocab' | 'mistakes';
  onClose: () => void;
  savedVocab: SavedVocabItem[];
  mistakeLog: MistakeLogItem[];
  onRemoveVocab: (item: SavedVocabItem) => void;
  onClearMistake: (id: string) => void;
  onResetProgress: () => void;
}

export const StudyVaultDrawer: React.FC<StudyVaultDrawerProps> = ({
  isOpen,
  initialTab,
  onClose,
  savedVocab,
  mistakeLog,
  onRemoveVocab,
  onClearMistake,
  onResetProgress,
}) => {
  const [tab, setTab] = useState<'vocab' | 'mistakes'>(initialTab);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  if (!isOpen) return null;

  const speakWord = (word: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = 'en-GB';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-900/35" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">Mi cuaderno</h2>
            <p className="text-xs text-slate-500 mt-0.5">Se guarda en este navegador</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar cuaderno"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4 pb-3 border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('vocab')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === 'vocab' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Mi vocabulario ({savedVocab.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('mistakes')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors ${
              tab === 'mistakes' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Mis errores ({mistakeLog.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {tab === 'vocab' ? (
            savedVocab.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Aún no guardas palabras. Guárdalas desde las lecturas o desde el reporte de tus clases.
              </p>
            ) : (
              savedVocab.map((item) => (
                <div key={item.word} className="p-4 border border-slate-200 rounded-lg bg-slate-50/50 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-lg font-semibold text-slate-900">{item.word}</span>
                        <span className="font-mono text-xs text-slate-500">{item.ipa}</span>
                        <span className="text-xs text-slate-500">· {item.pos}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => speakWord(item.word)}
                        aria-label={`Pronunciar ${item.word}`}
                        className="p-1.5 text-slate-500 hover:text-blue-800 rounded-md hover:bg-white transition-colors"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveVocab(item)}
                        aria-label={`Quitar ${item.word}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700">{item.definition}</p>
                  <p className="text-xs text-slate-500 italic">“{item.exampleSentence}”</p>
                  {item.collocations.length > 0 && (
                    <p className="text-xs text-slate-600 pt-1">
                      Colocaciones: {item.collocations.join(' · ')}
                    </p>
                  )}
                </div>
              ))
            )
          ) : mistakeLog.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No tienes errores pendientes. Los errores de tus lecciones y clases aparecerán aquí para repasarlos.
            </p>
          ) : (
            mistakeLog.map((item) => (
              <div key={item.id} className="p-4 border border-slate-200 rounded-lg bg-white space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="capitalize font-medium text-slate-700">{item.module}</span>
                  <button
                    type="button"
                    onClick={() => onClearMistake(item.id)}
                    className="text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    Marcar como repasado
                  </button>
                </div>
                <p className="text-sm text-slate-800 font-medium">{item.prompt}</p>
                <div className="text-xs space-y-1 pt-1">
                  <p className="text-red-700">Tu respuesta: {item.userAnswer}</p>
                  <p className="text-emerald-700 font-medium">Correcto: {item.correction}</p>
                </div>
                <p className="text-xs text-slate-600 pt-1 border-t border-slate-100">{item.rule}</p>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-red-700 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar mi progreso
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs text-red-700 font-medium">¿Borrar todo tu progreso, perfil y nivel?</span>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700"
              >
                Sí, borrar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-xs text-slate-600 hover:text-slate-900"
              >
                Cancelar
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              clearGeminiKey();
              window.location.reload();
            }}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-indigo-700 transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Cambiar clave de Gemini
          </button>
        </div>
      </div>
    </div>
  );
};
