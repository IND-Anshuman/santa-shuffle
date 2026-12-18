import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { markTipSeen, tipSeen, type TipId } from '../lib/tips';

const TIPS: { id: TipId; title: string; text: string; onlyAt?: string }[] = [
  {
    id: 'sleigh',
    title: 'Catch Santa',
    text: 'Grab the sleigh in the sky, drag it anywhere and let go. It flies off in the direction you threw it.',
    onlyAt: '/',
  },
  {
    id: 'snow',
    title: 'Build a snowman',
    text: 'Snow settles on the cards. Press it and drag to roll a snowball, then set a small ball gently on a big one.',
  },
];

const FIRST_DELAY = 2500;
const SHOW_FOR = 7000;
const GAP = 1500;

/** Small pop-ups, one at a time, that point out the sleigh and the snow. */
export function PlayTips() {
  const { pathname } = useLocation();
  const [current, setCurrent] = useState<TipId | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = TIPS.find((t) => !tipSeen(t.id) && (!t.onlyAt || t.onlyAt === pathname));
    if (!next) return;
    const show = window.setTimeout(() => {
      if (tipSeen(next.id)) return; // found it on their own meanwhile
      markTipSeen(next.id);
      setCurrent(next.id);
    }, current ? SHOW_FOR + GAP : FIRST_DELAY);
    return () => window.clearTimeout(show);
  }, [pathname, current]);

  useEffect(() => {
    if (!current) return;
    const hide = window.setTimeout(() => setCurrent(null), SHOW_FOR);
    return () => window.clearTimeout(hide);
  }, [current]);

  const tip = TIPS.find((t) => t.id === current);
  return (
    <div className="tips" aria-live="polite">
      <AnimatePresence>
        {tip && (
          <motion.div
            key={tip.id}
            className="tip"
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="tip__title">{tip.title}</p>
            <p className="tip__text">{tip.text}</p>
            <button className="tip__close" onClick={() => setCurrent(null)} aria-label="Close tip">
              <X size={16} aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
