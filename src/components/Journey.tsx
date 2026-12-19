import { motion } from 'motion/react';
import { Gift, MailOpen, Shuffle, Star, UserCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { isRevealOpen } from '../lib/store';
import type { Circle } from '../lib/types';
import { mediumDate, shipByDate } from '../lib/format';

export type StageId = 'joined' | 'drawn' | 'opened' | 'bought' | 'reveal';

interface Stage {
  id: StageId;
  label: string;
  icon: ReactNode;
}

const STAGES: Stage[] = [
  { id: 'joined', label: 'Joined', icon: <UserCheck size={15} aria-hidden /> },
  { id: 'drawn', label: 'Drawn', icon: <Shuffle size={15} aria-hidden /> },
  { id: 'opened', label: 'Opened', icon: <MailOpen size={15} aria-hidden /> },
  { id: 'bought', label: 'Bought', icon: <Gift size={15} aria-hidden /> },
  { id: 'reveal', label: 'Reveal', icon: <Star size={15} aria-hidden /> },
];

export interface JourneyState {
  /** Number of finished stages, 1 to 5. */
  done: number;
  /** What to do next, in plain words. */
  next: string;
}

export function journeyFor(circle: Circle, meId: string, opened: boolean, leaving = false): JourneyState {
  const me = circle.members.find((m) => m.id === meId);
  const revealed = isRevealOpen(circle);
  if (revealed) return { done: 5, next: 'Reveal night is here. See who your Santa was.' };
  if (circle.status === 'open') {
    const n = circle.members.filter((m) => !m.leftAt).length;
    return {
      done: 1,
      next: circle.organizerId === meId ? `${n} in. Draw names when everyone has joined.` : 'Waiting for the organizer to draw names.',
    };
  }
  if (circle.status === 'drawing') return { done: 1, next: 'Drawing names and sealing envelopes…' };
  if (circle.status === 'failed') return { done: 1, next: 'The draw needs a fix before it can run.' };
  if (leaving) return { done: 2, next: 'You’ve dropped out. Waiting for the organizer to repair the draw.' };
  if (!opened) return { done: 2, next: 'Your envelope is ready. Break the seal.' };
  if (!me?.boughtAt) return { done: 3, next: `Buy and ship by ${shipByDate(circle.revealDate, circle.shipByDays)}.` };
  if (!me.shippedAt) return { done: 4, next: `Bought. Ship it by ${shipByDate(circle.revealDate, circle.shipByDays)}, then tick shipped.` };
  if (!me.proofAt) return { done: 4, next: 'Shipped. Add a photo of the receipt so the organizer knows it’s on its way.' };
  return { done: 4, next: `Shipped. All set. Reveal on ${mediumDate(circle.revealDate)}.` };
}

/** Five-stop progress track with an animated fill. */
export function Journey({ state }: { state: JourneyState }) {
  const pct = ((Math.min(state.done, 5) - 1) / (STAGES.length - 1)) * 100;
  return (
    <div className="journey">
      <ol className="journey__track" aria-label={`Step ${Math.min(state.done + 1, 5)} of 5`}>
        <span className="journey__rail" aria-hidden>
          <motion.span
            className="journey__fill"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
          />
        </span>
        {STAGES.map((s, i) => {
          const status = i < state.done ? 'done' : i === state.done ? 'now' : 'later';
          return (
            <li key={s.id} className={`journey__stop journey__stop--${status}`} aria-current={status === 'now' ? 'step' : undefined}>
              <motion.span
                className="journey__dot"
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.1 + i * 0.08 }}
              >
                {s.icon}
              </motion.span>
              <span className="journey__label">{s.label}</span>
            </li>
          );
        })}
      </ol>
      <p className="journey__next">{state.next}</p>
    </div>
  );
}

/** A thin five-part bar for postcards. */
export function JourneyBar({ state }: { state: JourneyState }) {
  return (
    <div className="journey-bar">
      <div className="journey-bar__segs" aria-hidden>
        {STAGES.map((s, i) => (
          <span key={s.id} className={`journey-bar__seg${i < state.done ? ' is-done' : i === state.done ? ' is-now' : ''}`}>
            {i < state.done && (
              <motion.span
                className="journey-bar__fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.3 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
              />
            )}
          </span>
        ))}
      </div>
      <p className="journey-bar__text">
        <span className="num">Step {Math.min(state.done + 1, 5)} of 5</span> · {state.next}
      </p>
    </div>
  );
}
