// The postal vocabulary: perforated stamps, round postmarks, the wax seal.
import { useId } from 'react';
import { initials } from '../lib/format';

export function stampPath(w: number, h: number, r: number, gap: number): string {
  const nx = Math.max(2, Math.round(w / gap));
  const ny = Math.max(2, Math.round(h / gap));
  const sx = w / nx;
  const sy = h / ny;
  const f = (n: number) => +n.toFixed(2);
  let d = 'M0 0';
  for (let i = 0; i < nx; i++) {
    const cx = sx * (i + 0.5);
    d += ` L${f(cx - r)} 0 A${r} ${r} 0 0 0 ${f(cx + r)} 0`;
  }
  d += ` L${w} 0`;
  for (let i = 0; i < ny; i++) {
    const cy = sy * (i + 0.5);
    d += ` L${w} ${f(cy - r)} A${r} ${r} 0 0 0 ${w} ${f(cy + r)}`;
  }
  d += ` L${w} ${h}`;
  for (let i = nx - 1; i >= 0; i--) {
    const cx = sx * (i + 0.5);
    d += ` L${f(cx + r)} ${h} A${r} ${r} 0 0 0 ${f(cx - r)} ${h}`;
  }
  d += ` L0 ${h}`;
  for (let i = ny - 1; i >= 0; i--) {
    const cy = sy * (i + 0.5);
    d += ` L0 ${f(cy + r)} A${r} ${r} 0 0 0 0 ${f(cy - r)}`;
  }
  return d + ' Z';
}

const FIELDS = ['#1f5b4a', '#2f3a6e', '#9a6418', '#2d5b70', '#5a3d6b', '#3d5a33'];

export function fieldColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return FIELDS[h % FIELDS.length];
}

export type StampState = 'normal' | 'me' | 'notified' | 'left' | 'ghost' | 'ok' | 'bad';

/** A stamp drawn as an SVG group centred on (0,0). Use inside an <svg>. */
export function StampGlyph({
  id,
  name,
  city,
  size,
  state = 'normal',
  tilt = 0,
  cancelled = false,
}: {
  id: string;
  name: string;
  city?: string;
  size: number;
  state?: StampState;
  tilt?: number;
  cancelled?: boolean;
}) {
  const w = size;
  const h = size * 1.18;
  const r = Math.max(1.6, size / 26);
  const gap = Math.max(5, size / 8);
  const pad = Math.max(3, size * 0.09);
  const ghost = state === 'ghost';
  const field = ghost ? 'transparent' : fieldColor(id);
  const ring =
    state === 'me' || state === 'notified'
      ? 'var(--marigold)'
      : state === 'ok'
        ? 'var(--pine)'
        : state === 'bad'
          ? 'var(--cranberry)'
          : null;
  return (
    <g transform={`rotate(${tilt}) translate(${-w / 2} ${-h / 2})`} opacity={state === 'left' ? 0.35 : 1}>
      {ring && (
        <rect
          x={-4}
          y={-4}
          width={w + 8}
          height={h + 8}
          rx={4}
          fill="none"
          stroke={ring}
          strokeWidth={2.5}
          strokeDasharray={state === 'bad' ? '4 3' : undefined}
        />
      )}
      {ghost ? (
        <rect x={1} y={1} width={w - 2} height={h - 2} rx={3} fill="var(--paper)" stroke="var(--line-strong)" strokeWidth={1.5} strokeDasharray="4 4" />
      ) : (
        <>
          <path d={stampPath(w, h, r, gap)} fill="var(--cream)" stroke="var(--line-strong)" strokeWidth={0.75} filter="url(#stamp-shadow)" />
          <rect x={pad} y={pad} width={w - pad * 2} height={h - pad * 2} fill={field} />
          <rect
            x={pad + 2}
            y={pad + 2}
            width={w - pad * 2 - 4}
            height={h - pad * 2 - 4}
            fill="none"
            stroke="rgba(251,246,236,0.35)"
            strokeWidth={0.8}
          />
          <text
            x={w / 2}
            y={city && size >= 44 ? h * 0.5 : h * 0.56}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="var(--paper)"
            style={{ font: `600 ${Math.round(size * 0.36)}px var(--font-display)`, fontVariationSettings: "'SOFT' 100" }}
          >
            {initials(name)}
          </text>
          {city && size >= 44 && (
            <text
              x={w / 2}
              y={h - pad - size * 0.14}
              textAnchor="middle"
              fill="rgba(251,246,236,0.85)"
              style={{
                font: `600 ${Math.max(6, Math.min(size * 0.13, (w - pad * 2 - 4) / (Math.min(city.length, 11) * 0.78)))}px var(--font-body)`,
                letterSpacing: '0.04em',
              }}
            >
              {city.length > 11 ? `${city.slice(0, 10).toUpperCase()}.` : city.toUpperCase()}
            </text>
          )}
          {cancelled && (
            <g transform={`translate(${w * 0.86} ${h * 0.3}) rotate(-14)`} fill="none" stroke="#0c0f1f" strokeOpacity={0.5} strokeLinecap="round">
              <circle r={size * 0.27} strokeWidth={Math.max(1, size * 0.03)} />
              {[-0.1, 0, 0.1].map((dy) => (
                <path
                  key={dy}
                  d={`M ${-size * 0.95} ${size * dy} q ${size * 0.09} ${-size * 0.06} ${size * 0.18} 0 t ${size * 0.18} 0 t ${size * 0.18} 0 t ${size * 0.18} 0`}
                  strokeWidth={Math.max(0.9, size * 0.025)}
                />
              ))}
            </g>
          )}
        </>
      )}
    </g>
  );
}

/** Shared SVG defs (shadow filter). Render once inside any svg that uses StampGlyph. */
export function PostalDefs() {
  return (
    <defs>
      <filter id="stamp-shadow" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="1" stdDeviation="0.8" floodColor="#1b1f35" floodOpacity="0.12" />
      </filter>
    </defs>
  );
}

export function Stamp({
  id,
  name,
  city,
  size = 56,
  state,
  tilt = 0,
  label,
}: {
  id: string;
  name: string;
  city?: string;
  size?: number;
  state?: StampState;
  tilt?: number;
  label?: string;
}) {
  const h = size * 1.18;
  const m = 8;
  return (
    <svg
      className="stamp"
      width={size + m * 2}
      height={h + m * 2}
      viewBox={`${-size / 2 - m} ${-h / 2 - m} ${size + m * 2} ${h + m * 2}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <PostalDefs />
      <StampGlyph id={id} name={name} city={city} size={size} state={state} tilt={tilt} />
    </svg>
  );
}

/** Round cancellation mark with text on a circle and wavy lines. */
export function Postmark({
  top,
  bottom,
  size = 92,
  tone = 'ink',
  waves = true,
  className = '',
}: {
  top: string;
  bottom: string;
  size?: number;
  tone?: 'ink' | 'paper' | 'wax';
  waves?: boolean;
  className?: string;
}) {
  const uidStr = useId().replace(/:/g, '');
  const c = tone === 'ink' ? 'var(--ink)' : tone === 'wax' ? 'var(--cranberry)' : 'var(--paper)';
  const R = 40;
  return (
    <svg
      className={`postmark ${className}`}
      width={waves ? size * 1.9 : size}
      height={size}
      viewBox={waves ? '-50 -50 190 100' : '-50 -50 100 100'}
      aria-hidden
    >
      <defs>
        <path id={`pt-${uidStr}`} d={`M ${-R + 7} 0 A ${R - 7} ${R - 7} 0 0 1 ${R - 7} 0`} />
        <path id={`pb-${uidStr}`} d={`M ${-R + 14} 0 A ${R - 14} ${R - 14} 0 0 0 ${R - 14} 0`} />
      </defs>
      <g fill="none" stroke={c} opacity={0.72}>
        <circle r={R} strokeWidth={2} />
        <circle r={R - 4} strokeWidth={0.8} />
        <line x1={-R + 6} x2={R - 6} y1={-7} y2={-7} strokeWidth={0.8} />
        <line x1={-R + 6} x2={R - 6} y1={7} y2={7} strokeWidth={0.8} />
        {waves &&
          [-16, -5, 6, 17].map((y) => (
            <path
              key={y}
              d={`M ${R + 6} ${y} q 10 -6 20 0 t 20 0 t 20 0 t 20 0`}
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          ))}
      </g>
      <g fill={c} opacity={0.78} style={{ font: '700 9.5px var(--font-body)', letterSpacing: '0.14em' }}>
        <text textAnchor="middle">
          <textPath href={`#pt-${uidStr}`} startOffset="50%">
            {top.toUpperCase()}
          </textPath>
        </text>
        <text textAnchor="middle" dominantBaseline="hanging">
          <textPath href={`#pb-${uidStr}`} startOffset="50%">
            {bottom.toUpperCase()}
          </textPath>
        </text>
        <circle cx={-12} r={1.6} />
        <circle r={1.6} />
        <circle cx={12} r={1.6} />
      </g>
    </svg>
  );
}

function blobPath(r: number, bumps: number, amp: number, seed: number): string {
  const pts: [number, number][] = [];
  const steps = bumps * 6;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble =
      Math.sin(a * bumps + seed) * amp + Math.sin(a * (bumps + 3) + seed * 2.1) * amp * 0.45;
    const rr = r + wobble;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return (
    pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ') + ' Z'
  );
}

const SEAL_EDGE = blobPath(46, 7, 2.6, 1.3);
const SEAL_INNER = blobPath(33, 9, 0.9, 0.4);

/** Wax seal centred on (0,0), radius ~48. Use inside an svg. */
export function WaxSealGlyph({ half }: { half?: 'left' | 'right' }) {
  const id = useId().replace(/:/g, '');
  const clip = half ? `url(#half-${half}-${id})` : undefined;
  return (
    <g>
      <defs>
        <radialGradient id={`wax-${id}`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#d9475d" />
          <stop offset="45%" stopColor="#b3263e" />
          <stop offset="100%" stopColor="#7a1527" />
        </radialGradient>
        <radialGradient id={`wax-in-${id}`} cx="60%" cy="68%" r="70%">
          <stop offset="0%" stopColor="#c8364d" />
          <stop offset="100%" stopColor="#8e1b30" />
        </radialGradient>
        <clipPath id={`half-left-${id}`}>
          <path d="M-60 -60 L4 -60 L-6 -18 L6 10 L-4 60 L-60 60 Z" />
        </clipPath>
        <clipPath id={`half-right-${id}`}>
          <path d="M60 -60 L4 -60 L-6 -18 L6 10 L-4 60 L60 60 Z" />
        </clipPath>
      </defs>
      <g clipPath={clip}>
        <path d={SEAL_EDGE} fill={`url(#wax-${id})`} />
        <path d={SEAL_INNER} fill={`url(#wax-in-${id})`} stroke="#6d1222" strokeOpacity={0.5} strokeWidth={1} />
        <circle r={28} fill="none" stroke="#e46d80" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="1.5 2.5" />
        <text
          y={2}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#6d1222"
          style={{
            font: 'italic 600 34px var(--font-display)',
            fontVariationSettings: "'SOFT' 100, 'WONK' 1",
          }}
        >
          S
        </text>
        <text
          y={0.5}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#e8899a"
          fillOpacity={0.55}
          style={{
            font: 'italic 600 34px var(--font-display)',
            fontVariationSettings: "'SOFT' 100, 'WONK' 1",
          }}
        >
          S
        </text>
        <ellipse cx={-16} cy={-20} rx={10} ry={5} fill="#fff" fillOpacity={0.16} transform="rotate(-30 -16 -20)" />
      </g>
    </g>
  );
}

export function WaxSeal({ size = 72, label }: { size?: number; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="-52 -52 104 104" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <WaxSealGlyph />
    </svg>
  );
}

/** Thin airmail chevron edge. */
export function AirmailEdge({ className = '' }: { className?: string }) {
  return <div className={`airmail ${className}`} aria-hidden />;
}

const LEAF = 'M0 0 C 3 -4 3 -4 6 -3 C 7 -6 9 -6 11 -4 C 12 -6 15 -6 17 -3 C 20 -4 21 -2 22 0 C 21 2 20 4 17 3 C 15 6 12 6 11 4 C 9 6 7 6 6 3 C 3 4 3 4 0 0 Z';

/** A holly sprig: two spiky leaves and three berries. */
export function Holly({ size = 22, className = '', onDark = false }: { size?: number; className?: string; onDark?: boolean }) {
  const [l1, l2, v1, v2] = onDark ? ['#8fcfae', '#6fb893', '#3f8a69', '#2f7a5f'] : ['#2f7a5f', '#1f5b4a', '#184a3c', '#123b30'];
  return (
    <svg className={`holly ${className}`} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden>
      <g transform="rotate(-150) translate(1 0) scale(0.48)">
        <path d={LEAF} fill={l1} />
        <path d="M1 0 H21" stroke={v1} strokeWidth={0.9} />
      </g>
      <g transform="rotate(-30) translate(1 0) scale(0.48)">
        <path d={LEAF} fill={l2} />
        <path d="M1 0 H21" stroke={v2} strokeWidth={0.9} />
      </g>
      <circle cx={-2.6} cy={1.8} r={2.6} fill="#c8304a" />
      <circle cx={2.4} cy={2.2} r={2.6} fill="#b3263e" />
      <circle cx={0} cy={-1.6} r={2.6} fill="#d23a54" />
      <circle cx={-0.8} cy={-2.4} r={0.8} fill="#fff" fillOpacity={0.55} />
    </svg>
  );
}

/** A wreath drawn along a circle: needles, holly leaves and berry clusters between seats. */
export function Wreath({ cx, cy, r, seats }: { cx: number; cy: number; r: number; seats: number }) {
  const needles = Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    const off = i % 2 ? 5 : -5;
    const x = cx + Math.cos(a) * (r + off);
    const y = cy + Math.sin(a) * (r + off);
    const deg = (a * 180) / Math.PI + 90 + (i % 2 ? 35 : -35);
    return (
      <line
        key={i}
        x1={x - 5}
        x2={x + 5}
        y1={y}
        y2={y}
        transform={`rotate(${deg} ${x} ${y})`}
        stroke={i % 3 === 0 ? '#2f7a5f' : '#1f5b4a'}
        strokeWidth={2}
        strokeLinecap="round"
      />
    );
  });
  const berries = Array.from({ length: seats }, (_, i) => {
    const a = ((i + 0.5) / seats) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const deg = (a * 180) / Math.PI;
    return (
      <g key={i} transform={`translate(${x} ${y}) rotate(${deg})`}>
        <path d={LEAF} transform="rotate(-120) scale(0.55)" fill="#2f7a5f" />
        <path d={LEAF} transform="rotate(-60) scale(0.55)" fill="#1f5b4a" />
        <circle cx={-2.4} cy={-1} r={2.6} fill="#c8304a" />
        <circle cx={2.2} cy={-0.6} r={2.6} fill="#b3263e" />
        <circle cx={0} cy={-4.2} r={2.6} fill="#d23a54" />
      </g>
    );
  });
  return (
    <g className="wreath" aria-hidden>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#dcebe2" strokeWidth={16} />
      {needles}
      {berries}
    </g>
  );
}
