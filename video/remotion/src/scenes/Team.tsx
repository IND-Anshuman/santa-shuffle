import type { ReactNode } from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from '../parts/Backdrop';
import { rise } from '../parts/ease';
import { Kicker } from '../parts/Kicker';
import { Snow } from '../parts/Snow';
import { color, sans, serif } from '../theme';
import { said, starts } from '../timing';

const icon = (path: ReactNode) => (
  <svg width="70" height="70" viewBox="0 0 24 24" fill="none" stroke={color.night} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
);

const cloud = icon(<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.5 4.25 4.25 0 0 0 7 18z" />);
const gear = icon(
  <>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
);
const screen = icon(
  <>
    <rect x="3" y="4" width="18" height="13" rx="2" />
    <path d="M8 21h8M12 17v4" />
  </>,
);

const team = [
  { name: 'Anshuman', role: 'AWS & Deployment', icon: cloud, tint: color.airmail },
  { name: 'Alok', role: 'Backend', icon: gear, tint: color.marigold },
  { name: 'Ved', role: 'Frontend', icon: screen, tint: color.pine },
];

export const Team = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Backdrop glow="50% 35%" />
      <Snow at={starts[7]} opacity={0.6} />
      <Kicker number="07" title="The team" />
      <div style={{ position: 'absolute', top: 190, width: '100%', textAlign: 'center', fontFamily: serif, fontSize: 80, fontWeight: 500, color: color.cream, ...rise(frame, said(7, 0), 22) }}>
        Built by three of us
      </div>
      <div style={{ position: 'absolute', top: 410, width: '100%', display: 'flex', justifyContent: 'center', gap: 60 }}>
        {team.map((m) => {
          const s = spring({ frame: frame - said(7, 1, m.name), fps, config: { damping: 14 } });
          return (
            <div
              key={m.name}
              style={{
                width: 460,
                height: 420,
                borderRadius: 30,
                background: color.dusk,
                border: `2px solid ${m.tint}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 22,
                opacity: s,
                transform: `translateY(${(1 - s) * 60}px) scale(${0.92 + s * 0.08})`,
              }}
            >
              <div style={{ width: 132, height: 132, borderRadius: 66, background: m.tint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {m.icon}
              </div>
              <div style={{ fontFamily: serif, fontSize: 64, fontWeight: 600, color: color.cream }}>{m.name}</div>
              <div style={{ fontFamily: sans, fontSize: 30, color: m.tint, fontWeight: 500 }}>{m.role}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
