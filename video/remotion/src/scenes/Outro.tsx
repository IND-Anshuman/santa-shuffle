import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from '../parts/Backdrop';
import { rise } from '../parts/ease';
import { Snow } from '../parts/Snow';
import { WaxSeal } from '../parts/WaxSeal';
import { color, mono, sans, serif } from '../theme';
import { said, starts } from '../timing';

export const Outro = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - said(8, 0) + 6, fps, config: { damping: 13 } });
  return (
    <AbsoluteFill>
      <Backdrop glow="50% 45%" />
      <Snow at={starts[8]} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40, opacity: s, transform: `scale(${0.9 + s * 0.1})` }}>
          <WaxSeal size={170} />
          <div style={{ fontFamily: serif, fontSize: 150, fontWeight: 600, color: color.cream, letterSpacing: -2 }}>Santa Shuffle</div>
        </div>
        <div style={{ fontFamily: sans, fontSize: 44, color: color.marigold, marginTop: 34, ...rise(frame, said(8, 1), 20) }}>
          A Secret Santa nobody can peek at.
        </div>
        <div style={{ fontFamily: mono, fontSize: 30, color: color.muted, marginTop: 80, ...rise(frame, said(8, 1) + 30, 20) }}>
          github.com/IND-Anshuman/santa-shuffle
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
