import { continueRender, delayRender, staticFile } from 'remotion';

const faces = [
  new FontFace('Fraunces', `url(${staticFile('fonts/fraunces-latin-wght-normal.woff2')}) format('woff2')`, { weight: '100 900' }),
  new FontFace('Fraunces', `url(${staticFile('fonts/fraunces-latin-wght-italic.woff2')}) format('woff2')`, { weight: '100 900', style: 'italic' }),
  new FontFace('Inter', `url(${staticFile('fonts/inter-latin-wght-normal.woff2')}) format('woff2')`, { weight: '100 900' }),
];

const hold = delayRender('fonts');
Promise.all(faces.map((face) => face.load()))
  .then((loaded) => {
    loaded.forEach((face) => document.fonts.add(face));
    continueRender(hold);
  })
  .catch((error: Error) => {
    throw error;
  });
