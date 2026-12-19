import { serif } from '../theme';

export const WaxSeal = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <defs>
      <radialGradient id="wax" cx="38%" cy="32%" r="75%">
        <stop offset="0" stopColor="#d9475d" />
        <stop offset=".5" stopColor="#b3263e" />
        <stop offset="1" stopColor="#7a1527" />
      </radialGradient>
    </defs>
    <circle cx="32" cy="32" r="29" fill="url(#wax)" />
    <circle cx="32" cy="32" r="20" fill="none" stroke="#e8899a" strokeOpacity=".5" strokeDasharray="2 3" />
    <text x="32" y="42" textAnchor="middle" fontFamily={serif} fontStyle="italic" fontWeight="700" fontSize="28" fill="#6d1222">
      S
    </text>
  </svg>
);
