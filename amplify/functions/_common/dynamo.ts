import { randomInt } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  type TransactWriteCommandInput,
} from "@aws-sdk/lib-dynamodb";
import type { CourierId, ProofType } from "../../../shared/api";
import type { CircleStatus, Commitment, HealMode, MemberId, Receipt } from "../../../shared/types";

export interface Staged {
  version: number;
  kind: "draw" | "heal";
  commitments: Commitment[];
  notify: MemberId[];
  leavingId?: MemberId;
}

export interface CircleRow {
  id: string;
  name: string;
  budgetMin?: number | null;
  budgetMax?: number | null;
  currency: string;
  revealDate: string;
  revealTz: string;
  shipByDays: number;
  status: CircleStatus;
  noSwaps: boolean;
  healMode: HealMode;
  drawVersion: number;
  organizerId: MemberId;
  memberIds: MemberId[];
  inviteTokenHash: string;
  noticeSeed: string;
  rulesVersion: number;
  expiresAt: number;
  busyUntil?: number;
  staged?: Staged;
  unsent?: Omit<Staged, "commitments">;
  healing?: { version: number; leavingId: MemberId; mode: HealMode };
  trouble?: string;
  stuck?: boolean;
}

export interface MemberRow {
  circleId: string;
  userId: MemberId;
  name: string;
  city: string;
  joinedAt: string;
  leavingAt?: string;
  leftAt?: string;
  boughtAt?: string;
  resealed?: number;
  shippedAt?: string;
  courier?: CourierId;
  tracking?: Uint8Array;
  proofAt?: string;
  receivedAt?: string;
}

export const SHIPPING = ["shippedAt", "courier", "tracking", "proofAt"];

export interface SealedProof {
  key: Uint8Array;
  iv: Uint8Array;
  tag: Uint8Array;
  body: Uint8Array;
  type: ProofType;
}

export interface ProofRow extends SealedProof {
  circleId: string;
  giverId: MemberId;
  version: number;
  expiresAt: number;
}

export interface RuleRow {
  circleId: string;
  ruleId: string;
  a: MemberId;
  b: MemberId;
}

export interface VetoRow {
  circleId: string;
  userId: MemberId;
  sealed: Uint8Array;
}

export interface SealedRow {
  circleId: string;
  giverId: MemberId;
  sealed: Uint8Array;
  version: number;
}

export interface WishlistRow {
  circleId: string;
  owner: MemberId;
  items?: unknown;
  neverBuy?: unknown;
}

interface Rows {
  Circle: CircleRow;
  Member: MemberRow;
  PublicRule: RuleRow;
  Veto: VetoRow;
  Sealed: SealedRow;
  Receipt: Receipt & { circleId: string };
  Wishlist: WishlistRow;
  Notice: { id: string };
  Proof: ProofRow;
}

export type Table = keyof Rows;

const TABLES: Record<Table, string> = {
  Circle: "CIRCLE_TABLE",
  Member: "MEMBER_TABLE",
  PublicRule: "PUBLIC_RULE_TABLE",
  Veto: "VETO_TABLE",
  Sealed: "SEALED_TABLE",
  Receipt: "RECEIPT_TABLE",
  Wishlist: "WISHLIST_TABLE",
  Notice: "NOTICE_TABLE",
  Proof: "PROOF_TABLE",
};

export function setting(name: string): string {
  const value = process.env[name];
  if (value) return value;
  const missing = new Error(`${name} is not set`);
  missing.name = `Missing_${name}`;
  throw missing;
}

const tableName = (table: Table) => setting(TABLES[table]);

let client: DynamoDBDocumentClient | undefined;
const dynamo = () =>
  (client ??= DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: { removeUndefinedValues: true },
    unmarshallOptions: { wrapNumbers: Number },
  }));

export async function circleRow(circleId: string): Promise<CircleRow | undefined> {
  const { Item } = await dynamo().send(
    new GetCommand({
      TableName: tableName("Circle"),
      Key: { id: circleId },
      ConsistentRead: true,
    }),
  );
  return Item as CircleRow | undefined;
}

export async function proofRow(circleId: string, giverId: MemberId): Promise<ProofRow | undefined> {
  const { Item } = await dynamo().send(
    new GetCommand({
      TableName: tableName("Proof"),
      Key: { circleId, giverId },
      ConsistentRead: true,
    }),
  );
  return Item as ProofRow | undefined;
}

export async function rowsOf<T extends Exclude<Table, "Circle" | "Notice">>(
  table: T,
  circleId: string,
): Promise<Rows[T][]> {
  const rows: Rows[T][] = [];
  let from: Record<string, unknown> | undefined;
  do {
    const page = await dynamo().send(
      new QueryCommand({
        TableName: tableName(table),
        KeyConditionExpression: "#circleId = :circleId",
        ExpressionAttributeNames: { "#circleId": "circleId" },
        ExpressionAttributeValues: { ":circleId": circleId },
        ConsistentRead: true,
        ExclusiveStartKey: from,
      }),
    );
    rows.push(...((page.Items ?? []) as Rows[T][]));
    from = page.LastEvaluatedKey;
  } while (from);
  return rows;
}

export const participants = async (circleId: string): Promise<MemberRow[]> =>
  (await rowsOf("Member", circleId)).filter(({ leftAt }) => !leftAt);

type Action = NonNullable<TransactWriteCommandInput["TransactItems"]>[number];
type Key = Record<string, string | number>;
type Values = Record<string, unknown>;

interface Guard {
  when?: string;
  values?: Values;
}

function expressed(expressions: string[], values: Values) {
  const names = expressions.join(" ").match(/#\w+/g) ?? [];
  const bound = Object.entries(values).map(([name, value]) => [`:${name}`, value]);
  return {
    ExpressionAttributeNames:
      names.length > 0 ? Object.fromEntries(names.map((name) => [name, name.slice(1)])) : undefined,
    ExpressionAttributeValues: bound.length > 0 ? Object.fromEntries(bound) : undefined,
  };
}

export const put = (table: Table, item: object, { when, values = {} }: Guard = {}): Action => ({
  Put: {
    TableName: tableName(table),
    Item: item as Values,
    ConditionExpression: when,
    ...expressed([when ?? ""], values),
  },
});

export const remove = (table: Table, key: Key, { when, values = {} }: Guard = {}): Action => ({
  Delete: {
    TableName: tableName(table),
    Key: key,
    ConditionExpression: when,
    ...expressed([when ?? ""], values),
  },
});

export const check = (table: Table, key: Key, { when, values = {} }: Required<Guard>): Action => ({
  ConditionCheck: {
    TableName: tableName(table),
    Key: key,
    ConditionExpression: when,
    ...expressed([when], values),
  },
});

export interface Change extends Guard {
  set?: Values;
  also?: string[];
  drop?: string[];
}

export function update(
  table: Table,
  key: Key,
  { set = {}, also = [], drop = [], when, values = {} }: Change,
): Action {
  const fields = Object.entries(set).filter(([, value]) => value !== undefined);
  const assignments = [...fields.map(([name]) => `#${name} = :new_${name}`), ...also];
  const clauses = [
    assignments.length > 0 ? `SET ${assignments.join(", ")}` : "",
    drop.length > 0 ? `REMOVE ${drop.map((name) => `#${name}`).join(", ")}` : "",
  ].filter(Boolean);
  return {
    Update: {
      TableName: tableName(table),
      Key: key,
      UpdateExpression: clauses.join(" "),
      ConditionExpression: when,
      ...expressed([...clauses, when ?? ""], {
        ...values,
        ...Object.fromEntries(fields.map(([name, value]) => [`new_${name}`, value])),
      }),
    },
  };
}

export const changeCircle = (circleId: string, { set, ...change }: Change): Action =>
  update(
    "Circle",
    { id: circleId },
    { ...change, set: { ...set, updatedAt: new Date().toISOString() } },
  );

const reasonsIn = (error: unknown): string[] => {
  const { name, CancellationReasons } = error as {
    name?: string;
    CancellationReasons?: { Code?: string }[];
  };
  if (name !== "TransactionCanceledException") return [];
  return (CancellationReasons ?? []).map(({ Code }) => Code ?? "None");
};

const lostRace = (error: unknown) => reasonsIn(error).includes("ConditionalCheckFailed");

const collided = (error: unknown) => {
  const reasons = reasonsIn(error).filter((reason) => reason !== "None");
  return reasons.length > 0 && reasons.every((reason) => reason === "TransactionConflict");
};

const PATIENCE = 8;

export async function transact(actions: Action[]): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await dynamo().send(new TransactWriteCommand({ TransactItems: actions }));
      return;
    } catch (error) {
      if (!collided(error) || attempt === PATIENCE) throw error;
      await pause(randomInt(25 * 2 ** attempt));
    }
  }
}

export async function settle<T>(attempt: () => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await attempt();
    } catch (error) {
      if (!lostRace(error) || tries === PATIENCE) throw error;
    }
  }
}
