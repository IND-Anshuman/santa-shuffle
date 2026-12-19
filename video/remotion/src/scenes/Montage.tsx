import type { ReactNode } from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Backdrop } from '../parts/Backdrop';
import { ease } from '../parts/ease';
import { Kicker } from '../parts/Kicker';
import { Snow } from '../parts/Snow';
import { color, mono, sans, serif } from '../theme';
import { said, starts } from '../timing';

const Card = ({ at, x, title, note, children }: { at: number; x: number; title: string; note: string; children: ReactNode }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 15 } });
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: 230,
        width: 540,
        height: 640,
        borderRadius: 28,
        background: color.dusk,
        border: `2px solid ${color.line}`,
        padding: '44px 46px',
        opacity: s,
        transform: `translateY(${(1 - s) * 60}px)`,
      }}
    >
      <div style={{ fontFamily: serif, fontSize: 46, fontWeight: 500, color: color.cream, lineHeight: 1.1 }}>{title}</div>
      <div style={{ fontFamily: sans, fontSize: 24, color: color.muted, marginTop: 12 }}>{note}</div>
      <div style={{ marginTop: 40 }}>{children}</div>
    </div>
  );
};

const stages = ['lint', 'typecheck', 'tests with coverage', 'build', 'cdk synth', 'deploy backend'];

export const Montage = () => {
  const frame = useCurrentFrame();
  const iac = said(6, 0, 'infrastructure');
  const tests = said(6, 0, '459');
  const ci = said(6, 0, 'CI');
  const count = Math.round(interpolate(frame, [tests, tests + 40], [0, 459], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  return (
    <AbsoluteFill>
      <Backdrop glow="50% 60%" />
      <Snow at={starts[6]} opacity={0.35} />
      <Kicker number="06" title="Built to ship" />
      <Card at={iac} x={110} title="Infrastructure as code" note="Amplify Gen 2 on the AWS CDK">
        <pre style={{ margin: 0, fontFamily: mono, fontSize: 23, lineHeight: 1.6, color: color.cream, background: color.night, borderRadius: 16, padding: '22px 26px' }}>
          <span style={{ color: color.marigold }}>defineBackend</span>
          {'({\n  auth, data,\n  circle, startDraw,\n  open, heal, reveal,\n  ship, …\n})'}
        </pre>
        <div style={{ fontFamily: sans, fontSize: 23, color: color.muted, marginTop: 26, lineHeight: 1.5 }}>
          14 Lambdas, 2 KMS keys,
          <br />2 state machines, least-privilege IAM
        </div>
      </Card>
      <Card at={tests} x={690} title="Tests passing" note="Vitest, every handler and the solver">
        <div style={{ fontFamily: serif, fontSize: 190, fontWeight: 600, color: color.pine, lineHeight: 1 }}>{count}</div>
        <div style={{ fontFamily: sans, fontSize: 24, color: color.muted, marginTop: 34, lineHeight: 1.5 }}>
          25 test files
          <br />
          99.7% of statements covered
          <br />
          Lambdas also run against emulated AWS
        </div>
      </Card>
      <Card at={ci} x={1270} title="CI/CD on every push" note="GitHub Actions, Node 22 and 24">
        {stages.map((s, i) => {
          const done = ease(frame, ci + 14 + i * 9, ci + 22 + i * 9);
          return (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 20, opacity: 0.35 + done * 0.65 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  background: done > 0.5 ? color.pine : 'transparent',
                  border: `2px solid ${done > 0.5 ? color.pine : color.line}`,
                  color: color.cream,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: sans,
                  fontSize: 20,
                }}
              >
                {done > 0.5 ? '✓' : ''}
              </div>
              <span style={{ fontFamily: sans, fontSize: 27, color: color.cream }}>{s}</span>
              {i === stages.length - 1 && <span style={{ fontFamily: sans, fontSize: 20, color: color.muted }}>on main</span>}
            </div>
          );
        })}
      </Card>
    </AbsoluteFill>
  );
};
