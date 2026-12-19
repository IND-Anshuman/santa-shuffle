import { useCallback, useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { LIVE, ensureReceipts, useStore } from './lib/store';
import { boot, refreshAll } from './lib/live';
import { WaxSeal } from './components/postal';
import { SantaDefs } from './components/santas';
import { SnowPlay } from './components/SnowPlay';
import { PlayTips } from './components/PlayTips';
import { FirstLaunch } from './components/Guide';
import { guideSeen } from './lib/guide';
import { ToastProvider } from './components/Toast';
import Home from './screens/Home';
import SignIn from './screens/SignIn';
import NewCircle from './screens/NewCircle';
import Invite from './screens/Invite';
import Join from './screens/Join';
import Me from './screens/Me';
import CircleHome from './screens/CircleHome';
import Santa from './screens/Santa';
import Leave from './screens/Leave';
import Heal from './screens/Heal';
import Rules from './screens/Rules';
import Reveal from './screens/Reveal';
import NotFound from './screens/NotFound';

/** Each new screen starts at the top, like a real page load. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const meId = useStore((s) => s.meId);
  const ready = useStore((s) => s.ready);
  const [guided, setGuided] = useState(guideSeen);
  const guideDone = useCallback(() => setGuided(true), []);

  useEffect(() => {
    if (LIVE) void boot();
    else void ensureReceipts();
  }, []);

  // Live: other people change things, so re-read quietly while the app is visible.
  useEffect(() => {
    if (!LIVE || !meId) return;
    const tick = () => document.visibilityState === 'visible' && void refreshAll();
    const t = window.setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [meId]);

  if (!ready) {
    return (
      <div className="boot" role="status" aria-label="Loading">
        <WaxSeal size={72} />
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <SantaDefs />
        <ScrollToTop />
        <SnowPlay />
        {guided ? <PlayTips /> : <FirstLaunch onDone={guideDone} />}
        {!meId ? (
          <SignIn />
        ) : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/new" element={<NewCircle />} />
            <Route path="/join/:id" element={<Join />} />
            <Route path="/c/:id" element={<CircleHome />} />
            <Route path="/c/:id/invite" element={<Invite />} />
            <Route path="/c/:id/me" element={<Me />} />
            <Route path="/c/:id/santa" element={<Santa />} />
            <Route path="/c/:id/leave" element={<Leave />} />
            <Route path="/c/:id/heal" element={<Heal />} />
            <Route path="/c/:id/rules" element={<Rules />} />
            <Route path="/c/:id/reveal" element={<Reveal />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        )}
      </ToastProvider>
    </MotionConfig>
  );
}
