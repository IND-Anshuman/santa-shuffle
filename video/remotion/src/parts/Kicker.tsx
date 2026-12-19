import { useCurrentFrame } from 'remotion';
import { color, mono, sans } from '../theme';
import { ease } from './ease';

export const Kicker = ({ number, title }: { number: string; title: string }) => {
  const p = ease(useCurrentFrame(), 0, 20);
  return (
    <div style={{ position: 'absolute', left: 81, top: 66, display: 'flex', alignItems: 'baseline', gap: 22, opacity: p, transform: `translateX(${(1 - p) * -20}px)` }}>
      <span style={{ fontFamily: mono, fontSize: 25, color: color.marigold }}>{number}</span>
      <span style={{ fontFamily: sans, fontSize: 34, color: color.cream, fontWeight: 450 }}>{title}</span>
    </div>
  );
};
