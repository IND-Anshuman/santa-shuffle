import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from '../parts/Backdrop';
import { ease, rise } from '../parts/ease';
import { Snow } from '../parts/Snow';
import { WaxSeal } from '../parts/WaxSeal';
import { color, mono, sans, serif } from '../theme';
import { said, starts } from '../timing';

const people = [
  ['Aarav', 'Jabalpur'],
  ['Meera', 'Pune'],
  ['Kabir', 'Bengaluru'],
  ['Ishita', 'Delhi'],
  ['Rohan', 'Kolkata'],
  ['Zoya', 'Mumbai'],
];

const pairs = [
  ['Aarav', 'Rohan'],
  ['Meera', 'Aarav'],
  ['Kabir', 'Zoya'],
  ['Ishita', 'Meera'],
  ['Rohan', 'Kabir'],
  ['Zoya', 'Ishita'],
];

const Stamp = ({ name, city }: { name: string; city: string }) => (
  <div
    style={{
      width: 150,
      height: 170,
      background: color.cream,
      borderRadius: 10,
      outline: `3px dashed ${color.cream}`,
      outlineOffset: 5,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    }}
  >
    <span style={{ fontFamily: serif, fontSize: 54, color: color.seal, fontWeight: 600 }}>{name.slice(0, 2).toUpperCase()}</span>
    <span style={{ fontFamily: sans, fontSize: 20, color: color.night, fontWeight: 600 }}>{name}</span>
    <span style={{ fontFamily: sans, fontSize: 15, color: '#5b5f74', letterSpacing: 1.5 }}>{city.toUpperCase()}</span>
  </div>
);

const Eye = () => (
  <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke={color.cranberry} strokeWidth="2" strokeLinecap="round">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const Title = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const exposed = said(0, 1);
  const fixes = said(0, 2);
  const crowd = ease(frame, exposed - 10, exposed + 10);
  const leave = ease(frame, fixes - 20, fixes + 4);
  const logo = spring({ frame: frame - fixes + 2, fps, config: { damping: 14 } });
  const tagline = rise(frame, fixes + 36, 22);

  return (
    <AbsoluteFill>
      <Backdrop glow="50% 20%" />
      <Snow at={starts[0]} />
      <AbsoluteFill style={{ opacity: 1 - leave, transform: `scale(${1 - leave * 0.06})` }}>
        <div style={{ position: 'absolute', top: 150 - crowd * 70, width: '100%', textAlign: 'center', ...rise(frame, 8, 24) }}>
          <div style={{ fontFamily: serif, fontSize: 88, color: color.cream, fontWeight: 500 }}>Secret Santa</div>
          <div style={{ fontFamily: sans, fontSize: 30, color: color.muted, marginTop: 10 }}>six friends, six cities, one draw</div>
        </div>
        <div
          style={{
            position: 'absolute',
            top: 420 - crowd * 150,
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            gap: 44,
            transform: `scale(${1 - crowd * 0.32})`,
          }}
        >
          {people.map(([name, city], i) => {
            const s = spring({ frame: frame - 20 - i * 5, fps, config: { damping: 13 } });
            return (
              <div key={name} style={{ transform: `translateY(${(1 - s) * 50}px) rotate(${(i % 2 ? 2 : -2) * s}deg)`, opacity: s }}>
                <Stamp name={name} city={city} />
              </div>
            );
          })}
        </div>
        <div
          style={{
            position: 'absolute',
            left: 560,
            top: 470,
            width: 800,
            padding: '30px 44px',
            background: color.dusk,
            borderRadius: 22,
            border: `2px solid ${color.cranberry}`,
            ...rise(frame, exposed, 20, 40),
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18 }}>
            <Eye />
            <span style={{ fontFamily: sans, fontSize: 28, color: color.cranberry, fontWeight: 600 }}>What the organizer can see</span>
          </div>
          {pairs.map(([a, b], i) => {
            const seal = ease(frame, fixes - 34 + i * 3, fixes - 22 + i * 3);
            return (
              <div key={a} style={{ position: 'relative', height: 52, ...rise(frame, exposed + 8 + i * 5, 14, 12) }}>
                <span style={{ fontFamily: mono, fontSize: 32, color: color.cream }}>
                  {a.padEnd(7, ' ')} → {b}
                </span>
                <div
                  style={{
                    position: 'absolute',
                    inset: '4px 0 8px 0',
                    clipPath: `inset(0 ${(1 - seal) * 100}% 0 0)`,
                    background: color.seal,
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    paddingLeft: 18,
                    overflow: 'hidden',
                  }}
                >
                  <span style={{ fontFamily: sans, fontSize: 22, color: color.cream, letterSpacing: 3, opacity: seal }}>SEALED</span>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 26, opacity: Math.min(1, logo * 1.4) }}>
        <div style={{ transform: `scale(${0.6 + logo * 0.4}) rotate(${(1 - logo) * -25}deg)` }}>
          <WaxSeal size={150} />
        </div>
        <div style={{ fontFamily: serif, fontSize: 156, color: color.cream, fontWeight: 600, letterSpacing: -2, transform: `translateY(${(1 - logo) * 30}px)` }}>
          Santa Shuffle
        </div>
        <div style={{ fontFamily: sans, fontSize: 40, color: color.marigold, ...tagline }}>Secret Santa that nobody can peek at</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
