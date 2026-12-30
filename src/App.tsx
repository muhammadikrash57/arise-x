import { Suspense, lazy, useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './data/AppStore';
import { ToastProvider } from './components/ui/Toast';
import { BackgroundFX } from './components/layout/BackgroundFX';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { TopBar } from './components/layout/TopBar';
import { QuickAdd } from './components/layout/QuickAdd';
import { LoadingState } from './components/ui/LoadingState';
import { ErrorState } from './components/ui/ErrorState';
import { LevelUpModal } from './components/ui/LevelUpModal';
import { setSoundEnabled } from './utils/sounds';
import { onServiceWorkerUpdate, applyServiceWorkerUpdate } from './utils/swUpdate';

// Routes are code-split so each page (and its charts) loads on demand.
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Tasks = lazy(() => import('./pages/Tasks').then((m) => ({ default: m.Tasks })));
const Habits = lazy(() => import('./pages/Habits').then((m) => ({ default: m.Habits })));
const Calendar = lazy(() => import('./pages/Calendar').then((m) => ({ default: m.Calendar })));
const Goals = lazy(() => import('./pages/Goals').then((m) => ({ default: m.Goals })));
const Focus = lazy(() => import('./pages/Focus').then((m) => ({ default: m.Focus })));
const Analytics = lazy(() => import('./pages/Analytics').then((m) => ({ default: m.Analytics })));
const Achievements = lazy(() => import('./pages/Achievements').then((m) => ({ default: m.Achievements })));
const Assistant = lazy(() => import('./pages/Assistant').then((m) => ({ default: m.Assistant })));
const Notifications = lazy(() => import('./pages/Notifications').then((m) => ({ default: m.Notifications })));
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

/** Branded boot screen + Suspense fallback. */
export function BootScreen({ label = 'ARISE X is booting…' }: { label?: string }) {
  return (
    <div className="boot-screen">
      <div className="boot-brand" role="img" aria-label="Arise X">
        <span className="brand-mark boot-mark" aria-hidden="true" />
        <span className="boot-name">
          ARISE <em>X</em>
        </span>
      </div>
      <p className="boot-tagline">BUILD DISCIPLINE. BECOME UNSTOPPABLE.</p>
      <LoadingState full label={label} />
    </div>
  );
}

function Shell() {
  const { hydrated, error, retry, levelUp, dismissLevelUp, data } = useApp();
  const location = useLocation();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [swUpdate, setSwUpdate] = useState(false);

  // Show a banner when the service worker has a new version ready (prod only).
  useEffect(() => {
    onServiceWorkerUpdate(() => setSwUpdate(true));
    return () => onServiceWorkerUpdate(null);
  }, []);

  // Apply appearance preferences (density / animations / accent / sound).
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.density = data.settings.density;
    root.dataset.anim = data.settings.animationsEnabled ? 'on' : 'off';
    root.dataset.accent = data.settings.accentIntensity;
    setSoundEnabled(data.settings.soundEnabled);
  }, [data.settings.density, data.settings.animationsEnabled, data.settings.accentIntensity, data.settings.soundEnabled]);

  if (error) {
    return (
      <div className="boot-screen">
        <ErrorState title="Could not load Arise X" message={error} onRetry={retry} />
      </div>
    );
  }

  if (!hydrated) {
    return <BootScreen />;
  }

  return (
    <div className="app-shell">
      <BackgroundFX />
      <Sidebar onQuickAdd={() => setQuickAddOpen(true)} />
      <div className="app-main">
        <TopBar />
        <main className="page" key={location.pathname}>
          <Suspense
            fallback={
              <div className="page-loading" role="status" aria-live="polite">
                <LoadingState label="Loading…" />
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/tasks" element={<Tasks />} />
              <Route path="/habits" element={<Habits />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/focus" element={<Focus />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/achievements" element={<Achievements />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <MobileNav onQuickAdd={() => setQuickAddOpen(true)} />
      <QuickAdd open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
      {levelUp && <LevelUpModal level={levelUp.level} xp={data.user.xp} onClose={dismissLevelUp} />}
      {swUpdate && (
        <div className="sw-update-banner" role="status">
          <span>A new version of Arise X is ready.</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={applyServiceWorkerUpdate}>
            Reload now
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ToastProvider>
        <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ScrollToTop />
          <Shell />
        </HashRouter>
      </ToastProvider>
    </AppProvider>
  );
}
