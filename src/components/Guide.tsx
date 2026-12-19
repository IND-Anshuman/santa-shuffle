import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, CircleHelp, Gift } from 'lucide-react';
import { GUIDE, guideSeen, markGuideSeen } from '../lib/guide';
import { Sheet } from './Sheet';
import { Button } from './ui';

const SHOW_AFTER = 900;

export function GuideSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="How Santa Shuffle works">
      <ol className="guide">
        {GUIDE.map((step, i) => (
          <li key={step.title} className="guide__step">
            <span className="guide__num num" aria-hidden>
              {i + 1}
            </span>
            <span>
              <span className="guide__title">{step.title}</span>
              <span className="guide__text">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="field__hint guide__more">
        <Bell size={14} aria-hidden /> The bell shows your messages. <CircleHelp size={14} aria-hidden /> The question mark
        brings this guide back.
      </p>
      <Button variant="primary" block onClick={onClose}>
        Got it
      </Button>
    </Sheet>
  );
}

export function GuideButton({ className = 'icon-btn', children }: { className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setOpen(true)}
        aria-label={children ? undefined : 'How it works'}
      >
        {children ?? <CircleHelp size={20} aria-hidden />}
      </button>
      <GuideSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function FirstLaunch({ onDone }: { onDone: () => void }) {
  const [nudge, setNudge] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (guideSeen()) return onDone();
    const t = window.setTimeout(() => setNudge(true), SHOW_AFTER);
    return () => window.clearTimeout(t);
  }, [onDone]);

  const finish = () => {
    markGuideSeen();
    setNudge(false);
    setOpen(false);
    onDone();
  };

  return (
    <>
      <div className="tips" aria-live="polite">
        <AnimatePresence>
          {nudge && !open && (
            <motion.div
              className="tip guide-nudge"
              role="status"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="tip__title">
                <Gift size={16} aria-hidden /> New here?
              </p>
              <p className="tip__text">See how it works in seven short steps. It takes a minute.</p>
              <div className="guide-nudge__actions">
                <Button variant="primary" onClick={() => setOpen(true)}>
                  Show me
                </Button>
                <Button variant="quiet" onClick={finish}>
                  Not now
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <GuideSheet open={open} onClose={finish} />
    </>
  );
}
