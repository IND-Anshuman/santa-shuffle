import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from '../parts/Backdrop';
import { ease, rise } from '../parts/ease';
import { Kicker } from '../parts/Kicker';
import { Snow } from '../parts/Snow';
import { color, mono, sans } from '../theme';
import { said, starts } from '../timing';

type Box = { id: string; title: string; note: string; x: number; y: number; tint: string; at: number };

const W = 360;
const H = 124;

const boxes: Box[] = [
  { id: 'app', title: 'Web app', note: 'React on Amplify Hosting', x: 90, y: 448, tint: color.cream, at: said(5, 0) },
  { id: 'cognito', title: 'Cognito', note: 'email code sign-in', x: 520, y: 230, tint: color.cranberry, at: said(5, 1, 'Cognito') },
  { id: 'appsync', title: 'AppSync', note: 'GraphQL API', x: 520, y: 448, tint: color.airmail, at: said(5, 1, 'AppSync') },
  { id: 'lambda', title: 'Lambda', note: '14 functions', x: 950, y: 448, tint: color.marigold, at: said(5, 1, 'Lambda') },
  { id: 'dynamo', title: 'DynamoDB', note: 'sealed rows only', x: 1460, y: 230, tint: color.airmail, at: said(5, 1, 'DynamoDB') },
  { id: 'kms', title: 'KMS', note: 'PairingKey and VetoKey', x: 1460, y: 448, tint: color.cranberry, at: said(5, 1, 'KMS') },
  { id: 'sfn', title: 'Step Functions', note: 'draw and heal workflows', x: 1460, y: 666, tint: color.pine, at: said(5, 1, 'Step') },
  { id: 'watch', title: 'CloudWatch', note: 'dashboard and alarms', x: 760, y: 880, tint: color.pine, at: said(5, 1, 'CloudWatch') },
  { id: 'xray', title: 'X-Ray', note: 'traces across every hop', x: 1190, y: 880, tint: color.pine, at: said(5, 1, 'X-Ray') },
];

const at = (id: string) => boxes.find((b) => b.id === id) as Box;
const right = (b: Box) => [b.x + W, b.y + H / 2] as const;
const left = (b: Box) => [b.x, b.y + H / 2] as const;
const top = (b: Box) => [b.x + W / 2, b.y] as const;
const bottom = (b: Box) => [b.x + W / 2, b.y + H] as const;

const links = [
  { from: right(at('app')), to: left(at('cognito')), after: 'cognito', label: 'sign in' },
  { from: right(at('app')), to: left(at('appsync')), after: 'appsync', label: '' },
  { from: right(at('appsync')), to: left(at('lambda')), after: 'lambda', label: '' },
  { from: right(at('lambda')), to: left(at('dynamo')), after: 'dynamo', label: '' },
  { from: right(at('lambda')), to: left(at('kms')), after: 'kms', label: 'seal and open' },
  { from: right(at('lambda')), to: left(at('sfn')), after: 'sfn', label: 'start draw' },
  { from: bottom(at('lambda')), to: top(at('watch')), after: 'watch', label: '' },
  { from: bottom(at('sfn')), to: top(at('xray')), after: 'xray', label: '' },
];

const Node = ({ b }: { b: Box }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - b.at, fps, config: { damping: 14, stiffness: 140 } });
  const glow = interpolate(frame, [b.at, b.at + 8, b.at + 40], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: b.x,
        top: b.y,
        width: W,
        height: H,
        borderRadius: 18,
        background: color.dusk,
        border: `2px solid ${b.tint}`,
        boxShadow: `0 0 ${40 * glow}px ${b.tint}`,
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        padding: '0 24px',
        opacity: s,
        transform: `scale(${0.85 + s * 0.15})`,
      }}
    >
      <div style={{ width: 14, height: 70, borderRadius: 7, background: b.tint, flex: 'none' }} />
      <div>
        <div style={{ fontFamily: sans, fontSize: 32, fontWeight: 600, color: color.cream, whiteSpace: 'nowrap' }}>{b.title}</div>
        <div style={{ fontFamily: sans, fontSize: 20, color: color.muted, marginTop: 4, whiteSpace: 'nowrap' }}>{b.note}</div>
      </div>
    </div>
  );
};

const Packet = () => {
  const frame = useCurrentFrame();
  const start = said(5, 1) + 400;
  const path = [right(at('app')), left(at('appsync')), right(at('appsync')), left(at('lambda')), right(at('lambda')), left(at('kms'))];
  const back = [left(at('kms')), right(at('lambda')), left(at('dynamo'))];
  const hop = 22;
  const go = (points: readonly (readonly [number, number])[], begin: number) => {
    const t = (frame - begin) / hop;
    const i = Math.max(0, Math.min(points.length - 2, Math.floor(t)));
    const k = Math.max(0, Math.min(1, t - i));
    return [points[i][0] + (points[i + 1][0] - points[i][0]) * k, points[i][1] + (points[i + 1][1] - points[i][1]) * k] as const;
  };
  const firstEnd = start + hop * (path.length - 1);
  const sealedAt = firstEnd + 14;
  const outbound = frame < sealedAt;
  const [x, y] = outbound ? go(path, start) : go(back, sealedAt);
  const show = ease(frame, start, start + 8) * (1 - ease(frame, sealedAt + hop * 2 + 30, sealedAt + hop * 2 + 44));
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: 'translate(-50%, -50%)',
        padding: '8px 18px',
        borderRadius: 30,
        background: outbound ? color.cream : color.seal,
        color: outbound ? color.night : color.cream,
        fontFamily: mono,
        fontSize: 22,
        opacity: show,
        whiteSpace: 'nowrap',
        boxShadow: '0 6px 30px rgba(0,0,0,0.4)',
      }}
    >
      {outbound ? 'Aarav → Rohan' : 'ciphertext'}
    </div>
  );
};

export const Architecture = () => {
  const frame = useCurrentFrame();
  const band = ease(frame, said(5, 1, 'CloudWatch') - 10, said(5, 1, 'CloudWatch') + 10);
  return (
    <AbsoluteFill>
      <Backdrop glow="50% 50%" />
      <Snow at={starts[5]} opacity={0.3} />
      <Kicker number="05" title="Serverless on AWS" />
      <div
        style={{
          position: 'absolute',
          left: 80,
          top: 846,
          width: 1760,
          height: 192,
          borderRadius: 24,
          border: `2px dashed ${color.line}`,
          opacity: band,
        }}
      >
        <div style={{ position: 'absolute', left: 40, top: 76, fontFamily: sans, fontSize: 28, color: color.muted }}>Observability</div>
      </div>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={color.muted} />
          </marker>
        </defs>
        {links.map((l, i) => {
          const begin = at(l.after).at + 6;
          const p = ease(frame, begin, begin + 16);
          const [x1, y1] = l.from;
          const [x2, y2] = l.to;
          const mx = (x1 + x2) / 2;
          const d = Math.abs(y1 - y2) < 2 || Math.abs(x1 - x2) < 2 ? `M${x1} ${y1} L${x2} ${y2}` : `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
          return (
            <g key={i} opacity={p > 0 ? 1 : 0}>
              <path d={d} fill="none" stroke={color.muted} strokeWidth={3} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} markerEnd={p > 0.95 ? 'url(#tip)' : undefined} />
              {l.label && (
                <text x={mx} y={(y1 + y2) / 2 - 14} textAnchor="middle" fontFamily={sans} fontSize={20} fill={color.muted} opacity={p}>
                  {l.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {boxes.map((b) => (
        <Node key={b.id} b={b} />
      ))}
      <Packet />
      <div style={{ position: 'absolute', right: 80, top: 74, fontFamily: sans, fontSize: 26, color: color.muted, ...rise(frame, said(5, 1) + 420, 20) }}>
        Sealed before it is ever stored
      </div>
    </AbsoluteFill>
  );
};
