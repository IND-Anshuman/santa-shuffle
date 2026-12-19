import type { ReactNode } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';

export const Fade = ({ length, children, open = 12, close = 12 }: { length: number; children: ReactNode; open?: number; close?: number }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, open, length - close, length], [open ? 0 : 1, 1, 1, close ? 0 : 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};
