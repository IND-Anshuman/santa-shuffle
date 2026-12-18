import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { PostalDefs, StampGlyph, Wreath, type StampState } from './postal';

export interface RingPerson {
  id: string;
  name: string;
  city: string;
}

export type LinkState = 'pending' | 'ok' | 'bad';

export interface RingLink {
  from: string;
  to: string;
  state: LinkState;
}

const VB = 360;
const C = VB / 2;

function sizeFor(n: number) {
  if (n <= 8) return 54;
  if (n <= 12) return 44;
  if (n <= 20) return 32;
  return 24;
}

function tiltFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 17 + id.charCodeAt(i)) >>> 0;
  return (h % 13) - 6;
}

export function Ring({
  people,
  mode = 'lobby',
  ghosts = 0,
  states = {},
  links = [],
  center,
  label,
}: {
  people: RingPerson[];
  mode?: 'lobby' | 'draw' | 'reveal' | 'still';
  ghosts?: number;
  states?: Record<string, StampState>;
  links?: RingLink[];
  center?: ReactNode;
  label: string;
}) {
  const reduce = useReducedMotion();
  const total = Math.max(people.length + ghosts, 3);
  const size = sizeFor(total);
  const radius = C - size * 0.72 - 10;
  const pos = (i: number) => {
    const a = (i / total) * Math.PI * 2 - Math.PI / 2;
    return { x: C + Math.cos(a) * radius, y: C + Math.sin(a) * radius };
  };
  const index = new Map(people.map((p, i) => [p.id, i]));

  return (
    <div className={`ring ring--${mode}`}>
      <svg viewBox={`0 0 ${VB} ${VB}`} role="img" aria-label={label}>
        <PostalDefs />
        <g opacity={mode === 'reveal' ? 0.45 : 1}>
          <Wreath cx={C} cy={C} r={radius} seats={total} />
        </g>

        {mode === 'reveal' &&
          links.map((l, i) => {
            const a = index.get(l.from);
            const b = index.get(l.to);
            if (a === undefined || b === undefined) return null;
            const p = pos(a);
            const q = pos(b);
            const cx = C + ((p.x + q.x) / 2 - C) * 0.25;
            const cy = C + ((p.y + q.y) / 2 - C) * 0.25;
            const stroke = l.state === 'ok' ? 'var(--pine)' : l.state === 'bad' ? 'var(--cranberry)' : 'var(--line-strong)';
            return (
              <motion.path
                key={`${l.from}-${l.to}-${i}`}
                d={`M ${p.x} ${p.y} Q ${cx} ${cy} ${q.x} ${q.y}`}
                fill="none"
                stroke={stroke}
                strokeWidth={l.state === 'pending' ? 1.2 : 2.2}
                strokeDasharray={l.state === 'bad' ? '6 5' : l.state === 'pending' ? '2 5' : undefined}
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: l.state === 'pending' ? 1 : 1, opacity: 1 }}
                transition={{ duration: reduce ? 0 : 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
            );
          })}

        <g className="ring__stamps">
          <AnimatePresence initial={false}>
            {people.map((p, i) => {
              const { x, y } = pos(i);
              return (
                <motion.g
                  key={p.id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x, y: y - 46, scale: 1.25 }}
                  animate={{ opacity: 1, x, y, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: reduce ? 0.01 : 0.55, ease: [0.16, 1, 0.3, 1] }}
                >
                  <g className="ring__stamp" style={{ animationDelay: `${i * 90}ms` }}>
                    <StampGlyph
                      id={p.id}
                      name={p.name}
                      city={p.city}
                      size={size}
                      state={states[p.id]}
                      tilt={mode === 'draw' ? 0 : tiltFor(p.id)}
                      cancelled={mode !== 'draw'}
                    />
                  </g>
                </motion.g>
              );
            })}
          </AnimatePresence>
          {Array.from({ length: ghosts }, (_, j) => {
            const { x, y } = pos(people.length + j);
            return (
              <g key={`ghost-${j}`} transform={`translate(${x} ${y})`}>
                <StampGlyph id={`g${j}`} name="" size={size} state="ghost" />
              </g>
            );
          })}
        </g>
      </svg>
      {center && <div className="ring__center">{center}</div>}
    </div>
  );
}
