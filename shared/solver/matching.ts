export type Options = number[][];

export function holdersOf(recipientOf: number[]): number[] {
  const giverOf = new Array<number>(recipientOf.length).fill(-1);
  recipientOf.forEach((recipient, giver) => {
    if (recipient !== -1) giverOf[recipient] = giver;
  });
  return giverOf;
}

export function pairUp(options: Options): number[] {
  const size = options.length;
  const recipientOf = new Array<number>(size).fill(-1);
  const giverOf = new Array<number>(size).fill(-1);
  const depth = new Array<number>(size);

  const layOut = (): boolean => {
    let reachesFree = false;
    const queue: number[] = [];
    for (let giver = 0; giver < size; giver++) {
      depth[giver] = recipientOf[giver] === -1 ? 0 : -1;
      if (depth[giver] === 0) queue.push(giver);
    }
    for (const giver of queue) {
      for (const recipient of options[giver]) {
        const holder = giverOf[recipient];
        if (holder === -1) reachesFree = true;
        else if (depth[holder] === -1) {
          depth[holder] = depth[giver] + 1;
          queue.push(holder);
        }
      }
    }
    return reachesFree;
  };

  const place = (giver: number): boolean => {
    for (const recipient of options[giver]) {
      const holder = giverOf[recipient];
      if (holder === -1 || (depth[holder] === depth[giver] + 1 && place(holder))) {
        recipientOf[giver] = recipient;
        giverOf[recipient] = giver;
        return true;
      }
    }
    depth[giver] = -1;
    return false;
  };

  while (layOut()) {
    for (let giver = 0; giver < size; giver++) {
      if (recipientOf[giver] === -1) place(giver);
    }
  }
  return recipientOf;
}

export function shortfall(
  options: Options,
  recipientOf: number[],
): { givers: number[]; recipients: number[] } {
  const giverOf = holdersOf(recipientOf);
  const givers = new Set<number>();
  recipientOf.forEach((recipient, giver) => {
    if (recipient === -1) givers.add(giver);
  });
  const recipients = new Set<number>();
  for (const giver of givers) {
    for (const recipient of options[giver]) {
      recipients.add(recipient);
      givers.add(giverOf[recipient]);
    }
  }
  const ascending = (found: Set<number>) => [...found].sort((left, right) => left - right);
  return { givers: ascending(givers), recipients: ascending(recipients) };
}
