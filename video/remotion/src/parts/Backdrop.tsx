import { AbsoluteFill } from 'remotion';
import { color } from '../theme';

export const Backdrop = ({ glow = '50% 30%' }: { glow?: string }) => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(1200px 800px at ${glow}, #2b3157 0%, ${color.night} 55%, ${color.deep} 100%)`,
    }}
  />
);
