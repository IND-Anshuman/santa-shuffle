import type { FC } from 'react';
import { AbsoluteFill, interpolate, Sequence, Series, staticFile, useCurrentFrame } from 'remotion';
import { Audio } from '@remotion/media';
import { Fade } from './parts/Fade';
import { Architecture } from './scenes/Architecture';
import { Clip } from './scenes/Clip';
import { Montage } from './scenes/Montage';
import { Outro } from './scenes/Outro';
import { Team } from './scenes/Team';
import { Title } from './scenes/Title';
import { Walkthrough } from './scenes/Walkthrough';
import { color } from './theme';
import { FPS, frames, scenes, starts } from './timing';

const parts: FC[] = [
  Title,
  Walkthrough,
  () => <Clip name="seal" />,
  () => <Clip name="stepfn" />,
  () => <Clip name="derangement" />,
  Architecture,
  Montage,
  Team,
  Outro,
];

const spoken = scenes.flatMap((scene, i) =>
  scene.lines.map((line) => [starts[i] + frames(line.at), starts[i] + frames(line.at + line.seconds)] as const),
);

const Music = () => {
  const frame = useCurrentFrame();
  const duck = Math.max(
    0,
    ...spoken.map(([a, b]) =>
      interpolate(frame, [a - 9, a, b, b + 18], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
    ),
  );
  return <Audio src={staticFile('audio/music.mp3')} volume={0.26 - 0.12 * duck} />;
};

export const Main = () => (
  <AbsoluteFill style={{ backgroundColor: color.night }}>
    <Series>
      {scenes.map((scene, i) => {
        const Part = parts[i];
        const length = frames(scene.seconds);
        return (
          <Series.Sequence key={i} durationInFrames={length} name={`scene ${i}`}>
            <Fade length={length} open={i === 0 ? 18 : 10} close={i === scenes.length - 1 ? 30 : 10}>
              <Part />
            </Fade>
            {scene.lines.map((line) => (
              <Sequence key={line.file} from={frames(line.at)} durationInFrames={Math.ceil(line.seconds * FPS) + 1} name={line.file}>
                <Audio src={staticFile(`audio/${line.file}`)} />
              </Sequence>
            ))}
          </Series.Sequence>
        );
      })}
    </Series>
    <Music />
  </AbsoluteFill>
);
