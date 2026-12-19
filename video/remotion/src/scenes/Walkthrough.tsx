import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Backdrop } from '../parts/Backdrop';
import { ease, rise } from '../parts/ease';
import { Kicker } from '../parts/Kicker';
import { Snow } from '../parts/Snow';
import { color, sans, serif } from '../theme';
import { frames, starts } from '../timing';

const screens = [
  { name: 'signin', from: 0 },
  { name: 'new', from: 2.6 },
  { name: 'lobby', from: 5.4 },
  { name: 'confirm', from: 8.8 },
  { name: 'drawn', from: 11.6 },
  { name: 'opened', from: 14.6 },
  { name: 'santa', from: 18.8 },
].map((s) => ({ ...s, from: frames(s.from) }));

const steps = [
  { title: 'Make a circle', note: 'Name, budget and reveal night', from: 0 },
  { title: 'Friends join from anywhere', note: 'Invite link or QR code', from: 5.4 },
  { title: 'One tap draws and seals', note: 'Nobody sees the pairings, not even the organizer', from: 8.8 },
  { title: 'Open your own envelope', note: 'Only your phone can read it', from: 14.6 },
].map((s) => ({ ...s, from: frames(s.from) }));

const notes = [
  { text: 'Six friends, six cities', from: 6.2, to: 8.6 },
  { text: 'Only Aarav’s phone can open this', from: 12.2, to: 18.6 },
  { text: 'Posting advice: Jabalpur to Kolkata takes about 5 days', from: 19.4, to: 23 },
].map((n) => ({ ...n, from: frames(n.from), to: frames(n.to) }));

const PHONE = { x: 1090, y: 64, w: 430, h: 932 };

const Phone = () => {
  const frame = useCurrentFrame();
  const press = frames(10.0);
  const ring = interpolate(frame, [press, press + 12, press + 30], [0, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: PHONE.x - 16,
        top: PHONE.y - 16,
        padding: 16,
        borderRadius: 64,
        background: '#0c0e1a',
        boxShadow: '0 40px 120px rgba(0,0,0,0.55), inset 0 0 0 2px #2b3050',
        ...rise(frame, 4, 24, 60),
      }}
    >
      <div style={{ position: 'relative', width: PHONE.w, height: PHONE.h, borderRadius: 48, overflow: 'hidden', background: color.cream }}>
        {screens.map((s, i) => {
          const next = screens[i + 1]?.from ?? 1e6;
          const shown = i === 0 ? 1 : ease(frame, s.from, s.from + 12);
          if (frame < s.from || frame > next + 12) return null;
          return (
            <Img
              key={s.name}
              src={staticFile(`ui/${s.name}.png`)}
              style={{
                position: 'absolute',
                inset: 0,
                width: PHONE.w,
                height: PHONE.h,
                opacity: shown,
                transform: `translateX(${(1 - shown) * 40}px)`,
                zIndex: i,
              }}
            />
          );
        })}
        <div
          style={{
            position: 'absolute',
            zIndex: 20,
            left: 14,
            top: 862,
            width: 402,
            height: 46,
            borderRadius: 12,
            border: `4px solid ${color.marigold}`,
            opacity: ring,
            transform: `scale(${1 + ring * 0.04})`,
          }}
        />
      </div>
    </div>
  );
};

export const Walkthrough = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Backdrop glow="70% 40%" />
      <Snow at={starts[1]} opacity={0.7} />
      <Kicker number="01" title="How it works" />
      <div style={{ position: 'absolute', left: 150, top: 250, width: 800 }}>
        {steps.map((s, i) => {
          const next = steps[i + 1]?.from ?? 1e6;
          const on = ease(frame, s.from, s.from + 12) * (1 - ease(frame, next, next + 12));
          return (
            <div key={s.title} style={{ display: 'flex', gap: 30, marginBottom: 54, ...rise(frame, 6 + i * 6, 20, 20) }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  flex: 'none',
                  borderRadius: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: serif,
                  fontSize: 32,
                  fontWeight: 600,
                  color: on > 0.5 ? color.night : color.muted,
                  background: `rgba(242,169,59,${on})`,
                  border: `2px solid ${on > 0.5 ? color.marigold : color.line}`,
                }}
              >
                {i + 1}
              </div>
              <div>
                <div style={{ fontFamily: serif, fontSize: 48, fontWeight: 500, color: on > 0.5 ? color.cream : color.muted, opacity: 0.55 + on * 0.45 }}>
                  {s.title}
                </div>
                <div style={{ fontFamily: sans, fontSize: 26, color: color.muted, marginTop: 6, opacity: 0.4 + on * 0.6 }}>{s.note}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Phone />
      {notes.map((n) => {
        const p = ease(frame, n.from, n.from + 14) * (1 - ease(frame, n.to - 10, n.to));
        return (
          <div
            key={n.text}
            style={{
              position: 'absolute',
              left: 1560,
              top: 430,
              width: 280,
              padding: '22px 26px',
              borderRadius: 18,
              background: color.dusk,
              border: `2px solid ${color.marigold}`,
              fontFamily: sans,
              fontSize: 26,
              lineHeight: 1.35,
              color: color.cream,
              opacity: p,
              transform: `translateX(${(1 - p) * 24}px)`,
            }}
          >
            {n.text}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
