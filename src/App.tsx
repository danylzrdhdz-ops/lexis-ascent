import { useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { LiveClassSession } from './types';
import { useProgressStore } from './store/useProgressStore';
import { Sidebar, type AppView } from './components/Sidebar';
import { ProgressHeader } from './components/ProgressHeader';
import { StudyVaultDrawer } from './components/StudyVaultDrawer';
import { LessonBanner } from './components/LessonBanner';
import { GrammarModule } from './modules/GrammarModule';
import { ListeningModule } from './modules/ListeningModule';
import { ReadingModule } from './modules/ReadingModule';
import { WritingModule } from './modules/WritingModule';
import { SpeakingModule } from './modules/SpeakingModule';
import { Onboarding } from './views/Onboarding';
import { HomeDashboard } from './views/HomeDashboard';
import { CoursePath } from './views/CoursePath';
import { LiveClasses } from './views/LiveClasses';
import { LiveClassRoom } from './views/LiveClassRoom';
import { Certificates } from './views/Certificates';
import { computeCourseProgress, findUnit, type CourseLesson } from './data/course';
import { TEACHERS } from './data/liveClasses';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [vaultState, setVaultState] = useState<{ open: boolean; tab: 'vocab' | 'mistakes' }>({
    open: false,
    tab: 'vocab',
  });
  const [activeLesson, setActiveLesson] = useState<{ lesson: CourseLesson; xpAtStart: number } | null>(null);
  const [activeClass, setActiveClass] = useState<LiveClassSession | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const {
    state,
    awardXP,
    toggleSaveVocab,
    logMistake,
    injectTransformationsFromSpeaking,
    clearMistake,
    resetProgress,
    completeOnboarding,
    completeLesson,
    recordClass,
  } = useProgressStore();

  const profile = state.profile;
  const progress = useMemo(
    () => computeCourseProgress(profile?.startLevel ?? 'B1', state.lessonCompletions),
    [profile?.startLevel, state.lessonCompletions]
  );

  if (!profile) {
    return <Onboarding onComplete={completeOnboarding} />;
  }

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  const navigate = (next: AppView) => {
    if (next !== 'classes') setActiveClass(null);
    setView(next);
    window.scrollTo({ top: 0 });
  };

  const startLesson = (lesson: CourseLesson) => {
    if (lesson.skill === 'speaking') {
      const unit = findUnit(lesson.unitId);
      const teacher = TEACHERS[(unit?.number ?? 0) % TEACHERS.length];
      setActiveLesson(null);
      setActiveClass({
        id: lesson.id,
        title: `Clase de la unidad: ${unit?.title ?? lesson.title}`,
        topic: lesson.topic,
        level: lesson.level,
        teacherName: teacher.name,
        openingLine: unit?.classOpener ?? "Let's talk about today's topic. What do you think about it?",
        lessonId: lesson.id,
      });
      setView('classes');
      window.scrollTo({ top: 0 });
      return;
    }
    setActiveLesson({ lesson, xpAtStart: state.xp });
    navigate(lesson.skill);
  };

  const finishActiveLesson = () => {
    if (!activeLesson) return;
    completeLesson(activeLesson.lesson.id);
    setActiveLesson(null);
    showToast('¡Lección completada! Sigue con la próxima.');
    navigate('course');
  };

  const lessonForView = activeLesson && activeLesson.lesson.skill === view ? activeLesson : null;
  const lessonTopic = lessonForView?.lesson.topic;
  const lessonLevel = lessonForView?.lesson.level;
  const moduleKey = lessonForView?.lesson.id ?? 'free';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeView={view}
        onSelectView={navigate}
        savedVocabCount={state.savedVocab.length}
        mistakeCount={state.mistakeLog.length}
        speakingDrillCount={state.injectedTransformations.length}
        onOpenVault={(tab) => setVaultState({ open: true, tab })}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        studentName={profile.name}
        currentLevel={progress.currentLevel}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <ProgressHeader
          currentLevel={progress.currentLevel}
          levelPercent={progress.levelPercent}
          xp={state.xp}
          streakDays={state.streakDays}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-8 py-8">
          <div className="max-w-5xl mx-auto">
            {lessonForView && (
              <LessonBanner
                lesson={lessonForView.lesson}
                xpEarned={state.xp - lessonForView.xpAtStart}
                onComplete={finishActiveLesson}
                onExit={() => {
                  setActiveLesson(null);
                  navigate('course');
                }}
              />
            )}

            {view === 'home' && (
              <HomeDashboard
                profile={profile}
                progress={progress}
                xp={state.xp}
                streakDays={state.streakDays}
                activityLog={state.activityLog}
                lessonCompletions={state.lessonCompletions}
                classHistory={state.classHistory}
                onStartLesson={startLesson}
                onJoinClass={(s) => {
                  setActiveClass(s);
                  setView('classes');
                }}
                onNavigate={navigate}
              />
            )}

            {view === 'course' && (
              <CoursePath progress={progress} lessonCompletions={state.lessonCompletions} onStartLesson={startLesson} />
            )}

            {view === 'classes' &&
              (activeClass ? (
                <LiveClassRoom
                  key={activeClass.id}
                  session={activeClass}
                  studentName={profile.name}
                  savedVocab={state.savedVocab}
                  onExit={() => setActiveClass(null)}
                  onFinished={(fb) => {
                    recordClass({ id: activeClass.id, title: activeClass.title, topic: activeClass.topic, score: fb.score });
                    if (activeClass.lessonId) {
                      completeLesson(activeClass.lessonId);
                      showToast('¡Lección de conversación completada!');
                    }
                  }}
                  onAwardXP={awardXP}
                  onToggleSaveVocab={toggleSaveVocab}
                  onLogMistake={logMistake}
                />
              ) : (
                <LiveClasses
                  currentLevel={progress.currentLevel}
                  classHistory={state.classHistory}
                  onJoin={setActiveClass}
                />
              ))}

            {view === 'certificates' && (
              <Certificates
                studentName={profile.name}
                completedLevels={progress.completedLevels}
                lessonCompletions={state.lessonCompletions}
              />
            )}

            {view === 'grammar' && (
              <GrammarModule
                key={moduleKey}
                lessonTopic={lessonTopic}
                lessonLevel={lessonLevel}
                injectedTransformations={state.injectedTransformations}
                completedIds={state.completedIds}
                onAwardXP={awardXP}
                onLogMistake={logMistake}
              />
            )}

            {view === 'listening' && (
              <ListeningModule key={moduleKey} lessonTopic={lessonTopic}
                lessonLevel={lessonLevel} onAwardXP={awardXP} onLogMistake={logMistake} />
            )}

            {view === 'reading' && (
              <ReadingModule
                key={moduleKey}
                lessonTopic={lessonTopic}
                lessonLevel={lessonLevel}
                savedVocab={state.savedVocab}
                onToggleSaveVocab={toggleSaveVocab}
                onAwardXP={awardXP}
                onLogMistake={logMistake}
              />
            )}

            {view === 'writing' && <WritingModule key={moduleKey} onAwardXP={awardXP} />}

            {view === 'speaking' && (
              <SpeakingModule
                onAwardXP={awardXP}
                onLogMistake={logMistake}
                onInjectTransformations={injectTransformationsFromSpeaking}
                onNavigateToGrammar={() => navigate('grammar')}
              />
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white shadow-xl text-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {toast}
          <button type="button" onClick={() => setToast(null)} aria-label="Cerrar" className="ml-2 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <StudyVaultDrawer
        isOpen={vaultState.open}
        initialTab={vaultState.tab}
        onClose={() => setVaultState((prev) => ({ ...prev, open: false }))}
        savedVocab={state.savedVocab}
        mistakeLog={state.mistakeLog}
        onRemoveVocab={(item) => toggleSaveVocab(item)}
        onClearMistake={clearMistake}
        onResetProgress={() => {
          resetProgress();
          setActiveLesson(null);
          setActiveClass(null);
          setView('home');
        }}
      />
    </div>
  );
}
