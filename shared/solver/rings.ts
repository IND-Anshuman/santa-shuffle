import type { Options } from "./matching";

function widen(links: Options, partner: number[], root: number): boolean {
  const base = links.map((_, node) => node);
  const parent = new Array<number>(links.length).fill(-1);
  const outer = new Array<boolean>(links.length).fill(false);
  const queue = [root];
  outer[root] = true;

  const meetingPoint = (left: number, right: number): number => {
    const passed = new Set<number>();
    let node = base[left];
    passed.add(node);
    while (partner[node] !== -1) {
      node = base[parent[partner[node]]];
      passed.add(node);
    }
    node = base[right];
    while (!passed.has(node)) node = base[parent[partner[node]]];
    return node;
  };

  const fold = (from: number, top: number, towards: number, folded: Set<number>) => {
    let node = from;
    let child = towards;
    while (base[node] !== top) {
      folded.add(base[node]);
      folded.add(base[partner[node]]);
      parent[node] = child;
      child = partner[node];
      node = parent[child];
    }
  };

  for (const node of queue) {
    for (const next of links[node]) {
      if (base[node] === base[next] || partner[node] === next) continue;
      if (next === root || (partner[next] !== -1 && parent[partner[next]] !== -1)) {
        const top = meetingPoint(node, next);
        const folded = new Set<number>();
        fold(node, top, next, folded);
        fold(next, top, node, folded);
        base.forEach((at, each) => {
          if (!folded.has(at)) return;
          base[each] = top;
          if (!outer[each]) {
            outer[each] = true;
            queue.push(each);
          }
        });
      } else if (parent[next] === -1) {
        parent[next] = node;
        if (partner[next] === -1) {
          let end = next;
          while (end !== -1) {
            const before = parent[end];
            const freed = partner[before];
            partner[end] = before;
            partner[before] = end;
            end = freed;
          }
          return true;
        }
        outer[partner[next]] = true;
        queue.push(partner[next]);
      }
    }
  }
  return false;
}

function reachableFrom(starts: number[], options: Options): number[] {
  const seen = new Set(starts);
  for (const person of seen) for (const other of options[person]) seen.add(other);
  return [...seen].sort((left, right) => left - right);
}

export function formRings(
  options: Options,
  matched: number[],
): { recipientOf: number[] } | { stuck: number[] } {
  const size = options.length;
  const links: Options = Array.from({ length: 2 * size }, () => []);
  const partner = new Array<number>(2 * size).fill(-1);
  const ends = new Map<number, number>();

  const join = (left: number, right: number) => {
    links[left].push(right);
    links[right].push(left);
  };
  options.forEach((others, person) => {
    for (const other of others) {
      if (other < person) continue;
      const near = links.length;
      const far = near + 1;
      links.push([], []);
      partner.push(far, near);
      ends.set(person * size + other, near);
      ends.set(other * size + person, far);
      join(near, far);
      for (const hand of [0, 1]) {
        join(near, 2 * person + hand);
        join(far, 2 * other + hand);
      }
    }
  });

  matched.forEach((recipient, giver) => {
    if (matched[recipient] === giver && recipient < giver) return;
    const near = ends.get(giver * size + recipient) as number;
    const far = ends.get(recipient * size + giver) as number;
    partner[near] = 2 * giver;
    partner[2 * giver] = near;
    partner[far] = 2 * recipient + 1;
    partner[2 * recipient + 1] = far;
  });

  const short: number[] = [];
  for (let hand = 0; hand < 2 * size; hand++) {
    if (partner[hand] === -1 && !widen(links, partner, hand)) short.push(hand >> 1);
  }
  if (short.length > 0) return { stuck: reachableFrom(short, options) };

  const neighbours = options.map((others, person) =>
    others.filter((other) => partner[ends.get(person * size + other) as number] < 2 * size),
  );
  const recipientOf = new Array<number>(size).fill(-1);
  for (let start = 0; start < size; start++) {
    let giver = start;
    let previous = -1;
    while (recipientOf[giver] === -1) {
      const [one, two] = neighbours[giver];
      recipientOf[giver] = one === previous ? two : one;
      previous = giver;
      giver = recipientOf[giver];
    }
  }
  return { recipientOf };
}
