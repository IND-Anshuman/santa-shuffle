import sheet from './timing.json';

export type Line = { text: string; at: number; file: string; seconds: number; words: [number, string][] };
export type Scene = { seconds: number; lines: Line[] };

export const FPS = sheet.fps;
export const scenes = sheet.scenes as unknown as Scene[];
export const frames = (seconds: number) => Math.round(seconds * FPS);
export const starts = scenes.map((_, i) => scenes.slice(0, i).reduce((n, s) => n + frames(s.seconds), 0));
export const total = scenes.reduce((n, s) => n + frames(s.seconds), 0);

export const said = (scene: number, line: number, word?: string) => {
  const { at, words } = scenes[scene].lines[line];
  const hit = word ? words.find(([, w]) => w === word) : undefined;
  if (word && !hit) throw new Error(`no ${word} in ${scene}.${line}`);
  return frames(at + (hit ? hit[0] : 0));
};
