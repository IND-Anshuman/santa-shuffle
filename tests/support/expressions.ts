export interface Value {
  S?: string;
  N?: string;
  B?: string;
  BOOL?: boolean;
  NULL?: boolean;
  M?: Record<string, Value>;
  L?: Value[];
}

export type Item = Record<string, Value>;
type Path = (string | number)[];
type Read = (item: Item) => Value | undefined;
type Test = (item: Item) => boolean;

export interface Expressed {
  ExpressionAttributeNames?: Record<string, string>;
  ExpressionAttributeValues?: Item;
}

export class Invalid extends Error {}

const TOKEN = /\s*(#\w+|:\w+|[A-Za-z_]+|\d+|<=|>=|<>|[=<>(),.[\]])/y;

const typeOf = (value: Value) => Object.keys(value)[0] as keyof Value;

export const isSame = (left?: Value, right?: Value): boolean =>
  left !== undefined && right !== undefined && JSON.stringify(left) === JSON.stringify(right);

export function compare(left: Value, right: Value): number {
  if (left.N !== undefined && right.N !== undefined) return Number(left.N) - Number(right.N);
  if (left.S !== undefined && right.S !== undefined)
    return left.S < right.S ? -1 : +(left.S > right.S);
  return NaN;
}

function follow(item: Item, path: Path): Value | undefined {
  let found: Value | undefined = { M: item };
  for (const step of path) {
    found = typeof step === "number" ? found?.L?.[step] : found?.M?.[step];
  }
  return found;
}

function sizeOf(value: Value | undefined): Value | undefined {
  const size = value?.L?.length ?? value?.S?.length ?? (value?.M && Object.keys(value.M).length);
  return size === undefined ? undefined : { N: String(size) };
}

export class Expressions {
  private tokens: string[] = [];
  private used = new Set<string>();
  private names: Record<string, string>;
  private values: Item;

  constructor({ ExpressionAttributeNames = {}, ExpressionAttributeValues = {} }: Expressed) {
    this.names = ExpressionAttributeNames;
    this.values = ExpressionAttributeValues;
    for (const given of [ExpressionAttributeNames, ExpressionAttributeValues]) {
      if (Object.values(given).includes(undefined as never)) throw new Invalid("undefined value");
    }
  }

  condition(source: string): Test {
    this.read(source);
    const test = this.any();
    if (this.tokens.length > 0) throw new Invalid(`unexpected ${this.tokens[0]} in ${source}`);
    return test;
  }

  change(source: string): (item: Item) => Item {
    this.read(source);
    const sets: { path: Path; from: Read }[] = [];
    const drops: Path[] = [];
    while (this.tokens.length > 0) {
      if (this.take("SET")) {
        do {
          const path = this.path();
          this.expect("=");
          sets.push({ path, from: this.source() });
        } while (this.take(","));
      } else {
        this.expect("REMOVE");
        do drops.push(this.path());
        while (this.take(","));
      }
    }
    const touched = [...sets.map(({ path }) => path), ...drops].map((path) => path.join("/"));
    const overlaps = touched.some((one, i) =>
      touched.some((two, j) => i !== j && `${two}/`.startsWith(`${one}/`)),
    );
    if (touched.length === 0 || overlaps) throw new Invalid(`paths overlap in ${source}`);
    return (item) => {
      const after = structuredClone(item);
      for (const { path, from } of sets) {
        const value = from(item);
        if (!value || path.length !== 1) throw new Invalid("a source attribute is missing");
        after[path[0]] = structuredClone(value);
      }
      for (const path of drops) {
        const last = path[path.length - 1];
        const parent = follow(after, path.slice(0, -1));
        if (typeof last === "number") parent?.L?.splice(last, 1);
        else if (parent?.M) delete parent.M[last];
      }
      return after;
    };
  }

  finish(): void {
    const given = [...Object.keys(this.names), ...Object.keys(this.values)];
    const unused = given.filter((name) => !this.used.has(name));
    if (unused.length > 0) throw new Invalid(`unused in expressions: ${unused.join()}`);
  }

  private read(source: string): void {
    TOKEN.lastIndex = 0;
    this.tokens = [];
    while (TOKEN.lastIndex < source.length) {
      const from = TOKEN.lastIndex;
      const match = TOKEN.exec(source);
      if (!match) throw new Invalid(`cannot read ${source.slice(from)}`);
      this.tokens.push(match[1]);
    }
  }

  private take(token: string): boolean {
    if (this.tokens[0] !== token) return false;
    this.tokens.shift();
    return true;
  }

  private expect(token: string): void {
    if (!this.take(token)) throw new Invalid(`expected ${token} but found ${this.tokens[0]}`);
  }

  private name(): string {
    const token = this.tokens.shift() ?? "";
    this.used.add(token);
    if (!(token in this.names)) throw new Invalid(`every name needs an alias: ${token}`);
    return this.names[token];
  }

  private path(): Path {
    const path: Path = [this.name()];
    for (;;) {
      if (this.take(".")) path.push(this.name());
      else if (this.take("[")) {
        path.push(Number(this.tokens.shift()));
        this.expect("]");
      } else return path;
    }
  }

  private operand(): Read {
    const [token] = this.tokens;
    if (token?.startsWith(":")) {
      this.tokens.shift();
      this.used.add(token);
      const value = this.values[token];
      if (!value) throw new Invalid(`${token} has no value`);
      return () => value;
    }
    if (this.take("size")) {
      this.expect("(");
      const path = this.path();
      this.expect(")");
      return (item) => sizeOf(follow(item, path));
    }
    const path = this.path();
    return (item) => follow(item, path);
  }

  private source(): Read {
    if (this.take("if_not_exists")) {
      this.expect("(");
      const path = this.path();
      this.expect(",");
      const otherwise = this.operand();
      this.expect(")");
      return (item) => follow(item, path) ?? otherwise(item);
    }
    if (this.take("list_append")) {
      this.expect("(");
      const first = this.operand();
      this.expect(",");
      const second = this.operand();
      this.expect(")");
      return (item) => {
        const [left, right] = [first(item)?.L, second(item)?.L];
        if (!left || !right) throw new Invalid("list_append needs two lists");
        return { L: [...left, ...right] };
      };
    }
    return this.operand();
  }

  private any(): Test {
    const tests = [this.every()];
    while (this.take("OR")) tests.push(this.every());
    return (item) => tests.some((test) => test(item));
  }

  private every(): Test {
    const tests = [this.single()];
    while (this.take("AND")) tests.push(this.single());
    return (item) => tests.every((test) => test(item));
  }

  private single(): Test {
    if (this.take("NOT")) {
      const test = this.single();
      return (item) => !test(item);
    }
    if (this.take("(")) {
      const test = this.any();
      this.expect(")");
      return test;
    }
    for (const [name, wanted] of [
      ["attribute_exists", true],
      ["attribute_not_exists", false],
    ] as const) {
      if (!this.take(name)) continue;
      this.expect("(");
      const path = this.path();
      this.expect(")");
      return (item) => (follow(item, path) !== undefined) === wanted;
    }
    if (this.take("contains")) {
      this.expect("(");
      const path = this.path();
      this.expect(",");
      const member = this.operand();
      this.expect(")");
      return (item) => Boolean(follow(item, path)?.L?.some((each) => isSame(each, member(item))));
    }
    const left = this.operand();
    const sign = this.tokens.shift();
    const right = this.operand();
    if (sign === "=") return (item) => isSame(left(item), right(item));
    if (sign !== "<" && sign !== "<=") throw new Invalid(`unsupported comparison ${sign}`);
    return (item) => {
      const [one, two] = [left(item), right(item)];
      if (!one || !two || typeOf(one) !== typeOf(two)) return false;
      const order = compare(one, two);
      return sign === "<" ? order < 0 : order <= 0;
    };
  }
}
