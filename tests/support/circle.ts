import { randomUUID } from "node:crypto";
import { CreateTableCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { CreateKeyCommand, KMSClient } from "@aws-sdk/client-kms";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import { afterAll, afterEach, beforeAll, beforeEach, vi, type MockInstance } from "vitest";
import type { Table } from "../../amplify/functions/_common";
import { handler as circleHandler } from "../../amplify/functions/circle/handler";
import { handler as drawHandler } from "../../amplify/functions/draw/handler";
import { handler as healHandler } from "../../amplify/functions/heal/handler";
import { handler as openHandler } from "../../amplify/functions/open/handler";
import { handler as revealHandler } from "../../amplify/functions/reveal/handler";
import { handler as shipHandler } from "../../amplify/functions/ship/handler";
import { handler as vetoesHandler } from "../../amplify/functions/vetoes/handler";
import type {
  BoughtLock,
  CircleRules,
  CreatedCircle,
  HealMeter,
  JoinedCircle,
  LeftCircle,
  Lobby,
  OpenedEnvelope,
  ReceivedLock,
  Reveal,
  SantaView,
  SavedProof,
  SavedVetoes,
  SentReminders,
  ShipmentProof,
  Shipments,
  ShippedLock,
  StartedDraw,
  StartedHeal,
} from "../../shared/api";
import { Cloud } from "./cloud";

interface Answers {
  createCircle: CreatedCircle;
  joinCircle: JoinedCircle;
  leaveCircle: LeftCircle;
  setBought: BoughtLock;
  setRules: CircleRules;
  lobby: Lobby;
  setVetoes: SavedVetoes;
  startDraw: StartedDraw;
  openEnvelope: OpenedEnvelope;
  santaView: SantaView;
  previewHeal: HealMeter;
  confirmHeal: StartedHeal;
  revealPairings: Reveal;
  setShipped: ShippedLock;
  saveProof: SavedProof;
  setReceived: ReceivedLock;
  shipments: Shipments;
  shipmentProof: ShipmentProof;
  remindShippers: SentReminders;
}

type Field = keyof Answers;
type Row = Record<string, unknown>;

const HANDLERS = {
  createCircle: circleHandler,
  joinCircle: circleHandler,
  leaveCircle: circleHandler,
  setBought: circleHandler,
  setRules: circleHandler,
  lobby: circleHandler,
  setVetoes: vetoesHandler,
  startDraw: drawHandler,
  openEnvelope: openHandler,
  santaView: openHandler,
  previewHeal: healHandler,
  confirmHeal: healHandler,
  revealPairings: revealHandler,
  setShipped: shipHandler,
  saveProof: shipHandler,
  setReceived: shipHandler,
  shipments: shipHandler,
  shipmentProof: shipHandler,
  remindShippers: shipHandler,
};

const KEYS: Record<Table, string[]> = {
  Circle: ["id"],
  Member: ["circleId", "userId"],
  PublicRule: ["circleId", "ruleId"],
  Veto: ["circleId", "userId"],
  Sealed: ["circleId", "giverId"],
  Receipt: ["circleId", "version"],
  Wishlist: ["circleId", "owner"],
  Notice: ["id"],
  Proof: ["circleId", "giverId"],
};

const SETTINGS: Record<Table, string> = {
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

const NAMES = ["Ira", "Nikhil", "Dev", "Alok", "Leela", "Omkar", "Kavya", "Tara", "Jai"];
export const CAST = NAMES.map((name) => ({ name, id: randomUUID() as string }));
export const [ira, nikhil, dev, alok, leela, omkar, kavya, tara, jai] = CAST.map(({ id }) => id);
export const everyone = CAST.map(({ id }) => id);
export const nameOf = (id: string) =>
  CAST.find((person) => person.id === id)?.name ?? `P${id.slice(0, 6)}`;

export const cloud = new Cloud();
export let printed: MockInstance<typeof console.log>;

let documents: DynamoDBDocumentClient;
const nameFor = (table: Table) => process.env[SETTINGS[table]];

export function startCloud(): void {
  beforeAll(async () => {
    const endpoint = await cloud.open();
    Object.assign(process.env, {
      AWS_ENDPOINT_URL: endpoint,
      AWS_REGION: "ap-south-1",
      AWS_ACCESS_KEY_ID: "local",
      AWS_SECRET_ACCESS_KEY: "local",
    });
    const dynamo = new DynamoDBClient({});
    documents = DynamoDBDocumentClient.from(dynamo, { unmarshallOptions: { wrapNumbers: Number } });
    const suffix = randomUUID().slice(0, 8);
    for (const [table, keys] of Object.entries(KEYS) as [Table, string[]][]) {
      process.env[SETTINGS[table]] = `${table}-${suffix}`;
      await dynamo.send(
        new CreateTableCommand({
          TableName: nameFor(table),
          BillingMode: "PAY_PER_REQUEST",
          KeySchema: keys.map((name, i) => ({
            AttributeName: name,
            KeyType: i ? "RANGE" : "HASH",
          })),
          AttributeDefinitions: keys.map((name) => ({
            AttributeName: name,
            AttributeType: name === "version" ? "N" : "S",
          })),
        }),
      );
    }
    const kms = new KMSClient({});
    for (const name of ["PAIRING_KEY_ID", "VETO_KEY_ID"]) {
      process.env[name] = (await kms.send(new CreateKeyCommand({}))).KeyMetadata?.KeyId;
    }
  });
  beforeEach(() => {
    printed = vi.spyOn(console, "log").mockImplementation(() => undefined);
    cloud.calls = [];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete process.env.DRAW_SM_ARN;
    delete process.env.HEAL_SM_ARN;
    cloud.tables.pageSize = Infinity;
  });
  afterAll(() => cloud.close());
}

export async function ask<F extends Field>(
  fieldName: F,
  caller: string | undefined,
  args: Row = {},
): Promise<Answers[F]> {
  const event = { fieldName, arguments: args, identity: caller ? { sub: caller } : null };
  return JSON.parse(JSON.stringify(await HANDLERS[fieldName](event))) as Answers[F];
}

export async function rowsIn(table: Table, circleId: string): Promise<Row[]> {
  const { Items = [] } = await documents.send(
    new ScanCommand({ TableName: nameFor(table), ConsistentRead: true }),
  );
  return Items.filter((row) => (table === "Circle" ? row.id : row.circleId) === circleId);
}

export async function rowIn(table: Table, key: Row): Promise<Row | undefined> {
  const { Item } = await documents.send(
    new GetCommand({ TableName: nameFor(table), Key: key, ConsistentRead: true }),
  );
  return Item;
}

export const circleOf = async (circleId: string) =>
  (await rowIn("Circle", { id: circleId })) as Row;

export const write = (table: Table, row: Row) =>
  documents.send(new PutCommand({ TableName: nameFor(table), Item: row }));

export const erase = (table: Table, key: Row) =>
  documents.send(new DeleteCommand({ TableName: nameFor(table), Key: key }));

export async function amend(table: Table, key: Row, change: Row): Promise<void> {
  const row = { ...key, ...(await rowIn(table, key)), ...change };
  await write(
    table,
    Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined)),
  );
}

export const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

export const PLANS = {
  name: "Santa Shuffle",
  budgetMin: 500,
  budgetMax: 1500,
  currency: "INR",
  revealDate: inDays(7),
  revealTz: "Asia/Kolkata",
};

export async function gather(
  members: string[],
  plans: Row = {},
): Promise<{ circleId: string; token: string }> {
  const { circleId, inviteToken } = await ask("createCircle", members[0], { ...PLANS, ...plans });
  for (const member of members) {
    await ask("joinCircle", member, {
      circleId,
      token: inviteToken,
      name: nameOf(member),
      city: "Pune",
    });
  }
  return { circleId, token: inviteToken };
}

export async function drawn(
  members: string[],
  plans: Row = {},
): Promise<{ circleId: string; token: string }> {
  const circle = await gather(members, plans);
  await ask("startDraw", members[0], { circleId: circle.circleId });
  return circle;
}

export async function recipientsIn(
  circleId: string,
  members: string[],
): Promise<Map<string, string>> {
  const opened = await Promise.all(
    members.map(async (member) => {
      const { recipient } = await ask("openEnvelope", member, { circleId });
      return [member, recipient.id] as const;
    }),
  );
  return new Map(opened);
}

export const noticesFor = async (circleId: string, member?: string) =>
  (await rowsIn("Notice", circleId))
    .filter(({ owner }) => !member || owner === member)
    .map(({ owner, kind, body }) => ({ owner, kind, body }) as Record<string, string>);

export const logged = () => printed.mock.calls.map(([line]) => JSON.parse(String(line)) as Row);
