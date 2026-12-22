import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  LogIn,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Timer,
  Repeat,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';

export function GettingStarted() {
  const {
    firebaseAuth,
    strictFocus,
    state,
    setActivePage,
  } = useFocusFlow();

  const steps = [
    {
      id: 'account',
      title: '1. Sign in with your own Google account',
      done: Boolean(firebaseAuth.user),
      description: firebaseAuth.user
        ? `Signed in as ${firebaseAuth.user.email || firebaseAuth.user.displayName}. Your study data is stored privately under your own account ID.`
        : 'Create your private workspace in one click. Every student gets independent tasks, alarms, study cycles, focus history, and blocked websites.',
      actionLabel: firebaseAuth.user ? 'Open Settings' : 'Sign in with Google',
      onAction: () => {
        if (firebaseAuth.user) {
          setActivePage('settings');
        } else {
          void firebaseAuth.signInWithGoogle();
        }
      },
      icon: LogIn,
    },
    {
      id: 'planner',
      title: '2. Add your study tasks & daily goal',
      done: state.tasks.length > 0 && Boolean(firebaseAuth.user),
      description:
        'Organize upcoming assignments in Study Planner and personalize your daily focus target in Settings.',
      actionLabel: 'Open Study Planner',
      onAction: () => setActivePage('planner'),
      icon: Sparkles,
    },
    {
      id: 'focus',
      title: '3. Start a Focus Timer or Study Cycle',
      done: state.sessions.length > 0 && Boolean(firebaseAuth.user),
      description:
        'Use the Focus Timer for single deep-work blocks, or build repeating multi-subject Study Cycles with automatic breaks and alarms.',
      actionLabel: 'Open Study Cycles',
      onAction: () => setActivePage('cycles'),
      icon: Repeat,
    },
    {
      id: 'extension',
      title: '4. Optional: Install the Chrome distraction blocker',
      done: strictFocus.extensionConnected,
      description: strictFocus.extensionConnected
        ? `FocusFlow Chrome Extension v${strictFocus.extensionVersion || '2.0.0'} is connected and synced to your account.`
        : 'FocusFlow works fully in the browser on its own. Install the free MV3 Chrome extension only if you want real website blocking across browser tabs and background alarms.',
      actionLabel: 'Open Distraction Control',
      onAction: () => setActivePage('distractions'),
      icon: Puzzle,
    },
  ];

  return (
    <div className="max-w-4xl space-y-6 animate-page-in">
      {/* Welcome Onboarding Hero */}
      <section className="rounded-[28px] ff-card-lavender p-6 sm:p-8 space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/80 dark:bg-[#241D39] text-[#5538B8] dark:text-[#CFC3FF]">
          <Cloud className="w-3.5 h-3.5" />
          Free · Private · Multi-User Student Workspace
        </span>
        <h2 className="font-journal text-3xl sm:text-4xl font-semibold text-[#282136] dark:text-[#F6F4FB]">
          Welcome to FocusFlow
        </h2>
        <p className="text-sm leading-relaxed text-[#574D72] dark:text-[#BEB5D6] max-w-2xl">
          Follow these four quick steps to set up your private study journal, cloud sync across
          devices, and optional distraction blocker. You can skip the extension anytime and still
          use every planning, timer, alarm, and analytics tool.
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          {!firebaseAuth.user ? (
            <button
              type="button"
              onClick={() => void firebaseAuth.signInWithGoogle()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-medium ff-btn-primary"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActivePage('timer')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-medium ff-btn-primary"
            >
              <Timer className="w-3.5 h-3.5" />
              Start a focus session
            </button>
          )}
          <button
            type="button"
            onClick={() => setActivePage('privacy')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-medium ff-btn-soft"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Read Privacy Policy
          </button>
        </div>
      </section>

      {/* Step-by-step Onboarding Checklist */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <article
              key={step.id}
              className="rounded-[26px] ff-card p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="w-9 h-9 rounded-2xl bg-[#F3ECFC] dark:bg-[#2A2244] text-[#6D4BD6] dark:text-[#C5B4FF] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  {step.done && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#216E54] dark:text-[#7CE0BD]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Ready
                    </span>
                  )}
                </div>
                <h3 className="font-journal text-[21px] leading-snug font-semibold text-[#282136] dark:text-[#F6F4FB]">
                  {step.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#645E7A] dark:text-[#A8A0BF]">
                  {step.description}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={step.onAction}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium ff-btn-soft"
                >
                  {step.actionLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Optional Chrome Extension Quick Summary */}
      <section className="rounded-[28px] ff-card p-6 space-y-3">
        <div className="space-y-1">
          <h3 className="font-journal text-2xl font-semibold text-[#282136] dark:text-[#F6F4FB]">
            Optional Chrome Extension (One-Time Setup)
          </h3>
          <p className="text-xs leading-relaxed text-[#645E7A] dark:text-[#A8A0BF] max-w-2xl">
            Download the free FocusFlow extension once and load it in Chrome to block
            distracting sites across tabs and get background Study Cycle notifications.
            FocusFlow detects it automatically and syncs every focus session for you. Without
            the extension, Website-Only Focus Mode still tracks your timer and chimes—though
            it cannot block external websites.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setActivePage('distractions')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium ff-btn-primary"
          >
            Open Distraction Control
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-medium text-[#6B6186] dark:text-[#A8A0BF]">
            {strictFocus.extensionConnected
              ? `Connected · v${strictFocus.extensionVersion || '2.0.0'}`
              : 'Extension not detected yet'}
          </span>
        </div>
      </section>
    </div>
  );
}
