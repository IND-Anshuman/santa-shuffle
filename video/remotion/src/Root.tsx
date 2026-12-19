import { Composition } from 'remotion';
import './fonts';
import { Main } from './Main';
import { FPS, total } from './timing';

export const Root = () => (
  <Composition id="SantaShuffle" component={Main} durationInFrames={total} fps={FPS} width={1920} height={1080} />
);
