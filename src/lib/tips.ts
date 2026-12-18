// One-time tips about the hidden toys. Each shows once per device, and never
// if the person has already found the toy on their own.
export type TipId = 'sleigh' | 'snow';

const KEY = 'santa-shuffle-tips';

function read(): Partial<Record<TipId, true>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<TipId, true>>;
  } catch {
    return {};
  }
}

export function tipSeen(id: TipId): boolean {
  return !!read()[id];
}

export function markTipSeen(id: TipId) {
  const seen = read();
  if (seen[id]) return;
  seen[id] = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    /* private mode: the tip may show again next visit */
  }
}
