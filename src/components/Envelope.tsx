import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { WaxSealGlyph } from './postal';
import { GiftBurst } from './christmas';
import { PeekingSanta } from './santas';

const HOLD_MS = 800;
type Phase = 'sealed' | 'cracking' | 'open';

/**
 * Press and hold the wax seal to break it. Keyboard and screen reader users
 * get a plain button; reduced motion skips straight to a fade.
 */
export function Envelope({
  opened,
  onOpen,
  letter,
  to,
}: {
  opened: boolean;
  onOpen: () => void;
  letter: ReactNode;
  to: string;
}) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(opened ? 'open' : 'sealed');
  // Rise from behind only when we watched it open; on a revisit he is already there.
  const wasSealed = useRef(!opened);
  const [progress, setProgress] = useState(0);
  const [burst, setBurst] = useState(false);
  const start = useRef<number | null>(null);
  const raf = useRef<number>(0);

  useEffect(() => {
    if (!opened) return;
    setPhase((prev) => {
      if (prev === 'sealed') setBurst(true);
      return 'open';
    });
  }, [opened]);

  const finish = useCallback(() => {
    cancelAnimationFrame(raf.current);
    start.current = null;
    setProgress(1);
    navigator.vibrate?.(18);
    setBurst(true);
    if (reduce) {
      setPhase('open');
      onOpen();
      return;
    }
    setPhase('cracking');
    window.setTimeout(() => {
      setPhase('open');
      onOpen();
    }, 520);
  }, [onOpen, reduce]);

  const tick = useCallback(
    (t: number) => {
      if (start.current === null) return;
      const p = Math.min(1, (t - start.current) / HOLD_MS);
      setProgress(p);
      if (p >= 1) finish();
      else raf.current = requestAnimationFrame(tick);
    },
    [finish],
  );

  const press = () => {
    if (phase !== 'sealed') return;
    start.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  };
  const release = () => {
    if (start.current === null) return;
    cancelAnimationFrame(raf.current);
    start.current = null;
    setProgress(0);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const open = phase === 'open';
  const ringLen = 2 * Math.PI * 58;

  return (
    <div className={`envelope envelope--${phase}`}>
      <div className="envelope__stage">
        {burst && <GiftBurst />}
        {/* Big Santa behind the envelope, reading the letter over the top of it. His geometry
            is tied to this drawing's 320 x 380 box (see .peek in christmas.css). */}
        {open && <PeekingSanta rise={wasSealed.current} />}
        <svg className="envelope__svg" viewBox="0 -150 320 380" aria-hidden>
          <defs>
            <linearGradient id="env-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f4ecdb" />
              <stop offset="100%" stopColor="#e9dec6" />
            </linearGradient>
            <linearGradient id="env-flap" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbf6ec" />
              <stop offset="100%" stopColor="#efe5d0" />
            </linearGradient>
            <filter id="env-shadow" x="-10%" y="-10%" width="120%" height="140%">
              <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#1b1f35" floodOpacity="0.16" />
            </filter>
            <filter id="env-fibre" x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
              <feColorMatrix values="0 0 0 0 .42  0 0 0 0 .35  0 0 0 0 .22  0 0 0 .16 0" />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
          </defs>

          {/* back of the envelope */}
          <rect x="0" y="0" width="320" height="210" rx="10" fill="url(#env-body)" filter="url(#env-shadow)" />
          <rect x="0" y="0" width="320" height="210" rx="10" fill="#e2d5b9" />

          {/* flap when open sits behind the letter */}
          {open && <path d="M0 6 L160 -104 L320 6 Z" fill="url(#env-flap)" stroke="#d8c9a8" strokeWidth="1" />}

          {/* the letter */}
          <motion.g
            initial={false}
            animate={{ y: open ? -118 : 0 }}
            transition={{ duration: reduce ? 0 : 0.7, delay: reduce ? 0 : 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            <rect x="22" y="14" width="276" height="186" rx="6" fill="#fffdf8" stroke="#e5d9be" />
            <rect x="22" y="14" width="276" height="186" rx="6" fill="#fffdf8" filter="url(#env-fibre)" />
            <rect x="30" y="22" width="260" height="170" rx="3" fill="none" stroke="#efe6d2" strokeDasharray="2 4" />
          </motion.g>

          {/* front pocket */}
          <path d="M0 210 L0 40 L160 132 L320 40 L320 210 Z" fill="url(#env-body)" />
          <path d="M0 210 L0 40 L160 132 L320 40 L320 210 Z" fill="#f4ecdb" filter="url(#env-fibre)" />
          <path d="M0 210 L148 118 Q160 110 172 118 L320 210" fill="none" stroke="#d6c7a5" strokeWidth="1.2" />
          <path d="M0 40 L160 132 L320 40" fill="none" stroke="#d6c7a5" strokeWidth="1" />
          <text x="22" y="198" fill="#8c7f63" style={{ font: '600 10px var(--font-body)', letterSpacing: '0.16em' }}>
            TO: {to.toUpperCase()}
          </text>

          {/* flap closed */}
          {!open && (
            <motion.path
              d="M0 6 L160 128 L320 6 Z"
              fill="url(#env-flap)"
              stroke="#d8c9a8"
              strokeWidth="1"
              style={{ transformOrigin: '160px 6px', transformBox: 'view-box' }}
              animate={{ scaleY: phase === 'cracking' ? 0.2 : 1 }}
              transition={{ duration: 0.4, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            />
          )}

          {!open && phase === 'sealed' && <path d="M0 6 L160 128 L320 6 Z" fill="#fbf6ec" filter="url(#env-fibre)" />}

          {/* the seal */}
          {!open && (
            <g transform="translate(160 124)">
              {phase === 'sealed' ? (
                <motion.g animate={{ scale: 1 - progress * 0.06 }} transition={{ duration: 0 }}>
                  <WaxSealGlyph />
                </motion.g>
              ) : (
                <>
                  <motion.g
                    initial={{ x: 0, rotate: 0, opacity: 1 }}
                    animate={{ x: -34, y: 30, rotate: -28, opacity: 0 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <WaxSealGlyph half="left" />
                  </motion.g>
                  <motion.g
                    initial={{ x: 0, rotate: 0, opacity: 1 }}
                    animate={{ x: 34, y: 24, rotate: 24, opacity: 0 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <WaxSealGlyph half="right" />
                  </motion.g>
                </>
              )}
              {phase === 'sealed' && (
                <circle r={58} fill="none" stroke="#b9a983" strokeOpacity={0.55} strokeWidth={3} strokeDasharray="2 5" />
              )}
              {phase === 'sealed' && (
                <circle
                  r={58}
                  fill="none"
                  stroke="var(--marigold)"
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray={ringLen}
                  strokeDashoffset={ringLen * (1 - progress)}
                  transform="rotate(-90)"
                />
              )}
            </g>
          )}
        </svg>

        {!open && (
          <button
            className="envelope__hit"
            onPointerDown={(e) => {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                /* synthetic pointer, fine */
              }
              press();
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                finish();
              }
            }}
            aria-label="Break the seal and open your envelope"
          />
        )}

        {open && (
          <motion.div
            className="envelope__letter"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0.2 : 0.5, delay: reduce ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            {letter}
          </motion.div>
        )}
      </div>

      {!open && (
        <p className="envelope__hint" aria-hidden style={{ visibility: phase === 'sealed' ? 'visible' : 'hidden' }}>
          {progress > 0 ? 'Keep holding…' : 'Press and hold the seal'}
        </p>
      )}
    </div>
  );
}
