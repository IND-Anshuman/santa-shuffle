import { random, useCurrentFrame, useVideoConfig } from 'remotion';

const flakes = Array.from({ length: 170 }, (_, i) => ({
  x: random(`x${i}`),
  y: random(`y${i}`),
  r: 1 + random(`r${i}`) * 2.8,
  fall: 0.5 + random(`v${i}`) * 1.3,
  sway: 8 + random(`s${i}`) * 28,
  phase: random(`p${i}`) * Math.PI * 2,
  alpha: 0.3 + random(`o${i}`) * 0.55,
}));

export const Snow = ({ at, opacity = 1 }: { at: number; opacity?: number }) => {
  const frame = useCurrentFrame() + at;
  const { width, height } = useVideoConfig();
  return (
    <svg width={width} height={height} style={{ position: 'absolute', inset: 0, opacity, pointerEvents: 'none' }}>
      {flakes.map((f, i) => {
        const y = ((f.y * (height + 40) + frame * f.fall * (0.6 + f.r * 0.35)) % (height + 40)) - 20;
        const x = f.x * width + Math.sin(frame / 55 + f.phase) * f.sway;
        return <circle key={i} cx={x} cy={y} r={f.r} fill="#ffffff" opacity={f.alpha} />;
      })}
    </svg>
  );
};
