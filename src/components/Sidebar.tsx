import React from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Bookmark,
  Headphones,
  Home,
  Map,
  MessageSquare,
  PenTool,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import type { ModuleId } from '../types';

export type AppView = 'home' | 'course' | 'classes' | 'certificates' | ModuleId;

interface SidebarProps {
  activeView: AppView;
  onSelectView: (id: AppView) => void;
  savedVocabCount: number;
  mistakeCount: number;
  speakingDrillCount: number;
  onOpenVault: (tab: 'vocab' | 'mistakes') => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  studentName: string;
  currentLevel: string;
}

type NavItem = { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> };

const MAIN_ITEMS: NavItem[] = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'course', label: 'Mi curso', icon: Map },
  { id: 'classes', label: 'Clases en vivo', icon: Radio },
  { id: 'certificates', label: 'Certificados', icon: Award },
];

const PRACTICE_ITEMS: NavItem[] = [
  { id: 'grammar', label: 'Gramática', icon: Sparkles },
  { id: 'listening', label: 'Comprensión auditiva', icon: Headphones },
  { id: 'reading', label: 'Lectura y vocabulario', icon: BookOpen },
  { id: 'writing', label: 'Escritura', icon: PenTool },
  { id: 'speaking', label: 'Simulador de examen oral', icon: MessageSquare },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  savedVocabCount,
  mistakeCount,
  speakingDrillCount,
  onOpenVault,
  mobileOpen,
  onCloseMobile,
  studentName,
  currentLevel,
}) => {
  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectView(item.id);
          onCloseMobile();
        }}
        className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-center gap-3 text-sm font-medium ${
          isActive ? 'bg-indigo-50 text-indigo-800' : 'text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
        <span className="flex-1 truncate">{item.label}</span>
        {item.id === 'classes' && (
          <span className="flex items-center gap-1 text-[10px] font-bold text-rose-600">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" /> 24/7
          </span>
        )}
        {item.id === 'grammar' && speakingDrillCount > 0 && (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-600 text-white">
            {speakingDrillCount}
          </span>
        )}
      </button>
    );
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-72">
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-display font-semibold text-lg">
            L
          </span>
          <div>
            <span className="font-display text-lg font-semibold tracking-tight text-slate-900 block leading-tight">
              Lexis Ascent
            </span>
            <span className="text-xs text-slate-500">Escuela de inglés online</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Navegación principal">
        <div className="space-y-0.5">
          <p className="px-3 pb-1.5 text-xs font-medium text-slate-400">Mi aprendizaje</p>
          {MAIN_ITEMS.map(renderItem)}
        </div>
        <div className="space-y-0.5">
          <p className="px-3 pb-1.5 text-xs font-medium text-slate-400">Práctica libre</p>
          {PRACTICE_ITEMS.map(renderItem)}
        </div>
        <div className="space-y-1">
          <p className="px-3 pb-1 text-xs font-medium text-slate-400">Mi cuaderno</p>
          <button
            type="button"
            onClick={() => {
              onOpenVault('vocab');
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-slate-700 rounded-lg hover:bg-slate-50"
          >
            <span className="flex items-center gap-3 font-medium">
              <Bookmark className="w-4 h-4 text-indigo-500" /> Mi vocabulario
            </span>
            <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">{savedVocabCount}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenVault('mistakes');
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-slate-700 rounded-lg hover:bg-slate-50"
          >
            <span className="flex items-center gap-3 font-medium">
              <AlertCircle className="w-4 h-4 text-amber-500" /> Mis errores
            </span>
            <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">{mistakeCount}</span>
          </button>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-200 flex items-center gap-3">
        <span className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-sky-400 text-white flex items-center justify-center font-semibold">
          {studentName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{studentName}</p>
          <p className="text-xs text-slate-500">Nivel {currentLevel}</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} aria-hidden="true" />
          <div className="relative z-50 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
