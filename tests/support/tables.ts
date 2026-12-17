import { compare, Expressions, Invalid, isSame, type Expressed, type Item } from "./expressions";

export class Refused extends Error {
  type: string;
  detail: object;
  constructor(type: string, message = "", detail: object = {}) {
    super(message);
    this.type = type;
    this.detail = detail;
  }
}

interface Write extends Expressed {
  TableName: string;
  Key?: Item;
  Item?: Item;
  ConditionExpression?: string;
  UpdateExpression?: string;
}

interface Query extends Expressed {
  TableName: string;
  KeyConditionExpression: string;
  ExclusiveStartKey?: Item;
}

interface Table {
  keys: string[];
  rows: Map<string, Item>;
}

const MOST_WRITES = 100;

export class Tables {
  pageSize = Infinity;
  private tables = new Map<string, Table>();

  CreateTable({
    TableName,
    KeySchema,
  }: {
    TableName: string;
    KeySchema: { AttributeName: string }[];
  }) {
    const keys = KeySchema.map(({ AttributeName }) => AttributeName);
    this.tables.set(TableName, { keys, rows: new Map() });
    return {};
  }

  GetItem({ TableName, Key }: { TableName: string; Key: Item }) {
    const table = this.table(TableName);
    const found = table.rows.get(this.idOf(table, Key));
    return found ? { Item: found } : {};
  }

  PutItem({ TableName, Item }: { TableName: string; Item: Item }) {
    const table = this.table(TableName);
    table.rows.set(this.idOf(table, Item), Item);
    return {};
  }

  DeleteItem({ TableName, Key }: { TableName: string; Key: Item }) {
    const table = this.table(TableName);
    table.rows.delete(this.idOf(table, Key));
    return {};
  }

  Scan({ TableName }: { TableName: string }) {
    return { Items: [...this.table(TableName).rows.values()] };
  }

  Query({ TableName, KeyConditionExpression, ExclusiveStartKey, ...rest }: Query) {
    const { keys, rows } = this.table(TableName);
    const expressions = new Expressions(rest);
    const matches = expressions.condition(KeyConditionExpression);
    expressions.finish();
    const [, range] = keys;
    const sorted = [...rows.values()]
      .filter(matches)
      .sort((left, right) => compare(left[range], right[range]))
      .filter((row) => !ExclusiveStartKey || compare(row[range], ExclusiveStartKey[range]) > 0);
    const Items = sorted.slice(0, this.pageSize);
    const last = Items.at(-1);
    return last && Items.length < sorted.length
      ? { Items, LastEvaluatedKey: Object.fromEntries(keys.map((key) => [key, last[key]])) }
      : { Items };
  }

  TransactWriteItems({ TransactItems }: { TransactItems: Record<string, Write>[] }) {
    if (TransactItems.length === 0 || TransactItems.length > MOST_WRITES) {
      throw new Refused(
        "ValidationException",
        `cannot write ${TransactItems.length} items at once`,
      );
    }
    const plans = TransactItems.map((action) => this.plan(...Object.entries(action)[0]));
    if (new Set(plans.map(({ place }) => place)).size < plans.length) {
      throw new Refused("ValidationException", "cannot include multiple operations on one item");
    }
    if (plans.some(({ allowed }) => !allowed)) {
      throw new Refused("TransactionCanceledException", "cancelled", {
        CancellationReasons: plans.map(({ allowed }) => ({
          Code: allowed ? "None" : "ConditionalCheckFailed",
        })),
      });
    }
    for (const { commit } of plans.map((plan) => ({ commit: plan.prepare() }))) commit();
    return {};
  }

  private plan(kind: string, write: Write) {
    const table = this.table(write.TableName);
    const key = (kind === "Put" ? write.Item : write.Key) as Item;
    const id = this.idOf(table, key);
    const before = table.rows.get(id);
    try {
      const expressions = new Expressions(write);
      const { ConditionExpression, UpdateExpression } = write;
      const test = ConditionExpression && expressions.condition(ConditionExpression);
      const change = UpdateExpression && expressions.change(UpdateExpression);
      expressions.finish();
      return {
        place: `${write.TableName}/${id}`,
        allowed: !test || test(before ?? {}),
        prepare: () => {
          const after = change ? change(before ?? key) : write.Item;
          if (after && table.keys.some((name) => !isSame(after[name], key[name]))) {
            throw new Refused("ValidationException", "cannot change a key");
          }
          return () => {
            if (kind === "ConditionCheck") return;
            if (after) table.rows.set(id, after);
            else table.rows.delete(id);
          };
        },
      };
    } catch (error) {
      if (error instanceof Invalid) throw new Refused("ValidationException", error.message);
      throw error;
    }
  }

  private table(name: string): Table {
    const table = this.tables.get(name);
    if (!table) throw new Refused("ResourceNotFoundException", name);
    return table;
  }

  private idOf({ keys }: Table, item: Item): string {
    if (keys.some((key) => !(item[key]?.S || item[key]?.N))) {
      throw new Refused("ValidationException", "a key attribute is missing");
    }
    return keys.map((key) => item[key].S ?? item[key].N).join("\0");
  }
}
