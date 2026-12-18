// Picks the data source once, at startup.
//
// With an amplify_outputs.json in the project root (written by `npx ampx sandbox`
// or by the Amplify Hosting build), the app talks to the real backend. Without
// one it runs the in-browser demo, so the frontend still works on its own.
// VITE_BACKEND=mock forces the demo even when outputs exist.
import { Amplify } from 'aws-amplify';

const found = import.meta.glob<Record<string, unknown>>('../../amplify_outputs.json', {
  eager: true,
  import: 'default',
});
const outputs = Object.values(found)[0];

export const LIVE = !!outputs && import.meta.env.VITE_BACKEND !== 'mock';

if (LIVE) Amplify.configure(outputs as Parameters<typeof Amplify.configure>[0]);
