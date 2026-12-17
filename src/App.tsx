import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ensureReceipts, useStore } from './lib/store';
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

export default function App() {
  const meId = useStore((s) => s.meId);

  useEffect(() => {
    void ensureReceipts();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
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
