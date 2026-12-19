import { Easing, interpolate } from 'remotion';

export const ease = (frame: number, from: number, to: number, a = 0, b = 1, curve = Easing.bezier(0.22, 1, 0.36, 1)) =>
  interpolate(frame, [from, to], [a, b], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: curve });

export const rise = (frame: number, at: number, length = 18, distance = 24) => {
  const p = ease(frame, at, at + length);
  return { opacity: p, transform: `translateY(${(1 - p) * distance}px)` };
};
