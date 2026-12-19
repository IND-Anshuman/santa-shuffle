import { AbsoluteFill, staticFile } from 'remotion';
import { Video } from '@remotion/media';

export const Clip = ({ name }: { name: string }) => (
  <AbsoluteFill>
    <Video src={staticFile(`manim/${name}.mp4`)} muted />
  </AbsoluteFill>
);
