import { createCipheriv, createDecipheriv, randomBytes, randomInt } from "node:crypto";
import { DecryptCommand, EncryptCommand, KMSClient } from "@aws-sdk/client-kms";
import type { BlockedPair, MemberId, Rng, Veto } from "../../../shared/types";
import type { ProofType } from "../../../shared/api";
import { rowsOf, setting, type SealedProof, type SealedRow } from "./dynamo";

const PADDED_VETOES = 128;

let client: KMSClient | undefined;
const kms = () => (client ??= new KMSClient({}));

type Context = Record<string, string>;

const pairingContext = (circleId: string, giverId: string): Context => ({
  circleId,
  giverId,
  purpose: "pairing",
});

const shipmentContext = (circleId: string, giverId: string, field: string): Context => ({
  circleId,
  giverId,
  field,
  purpose: "pairing",
});

const vetoContext = (circleId: string, userId: string): Context => ({
  circleId,
  userId,
  purpose: "veto",
});

async function encrypt(key: string, context: Context, plaintext: string): Promise<Uint8Array> {
  const { CiphertextBlob } = await kms().send(
    new EncryptCommand({
      KeyId: setting(key),
      EncryptionContext: context,
      Plaintext: new TextEncoder().encode(plaintext),
    }),
  );
  if (!CiphertextBlob) throw new Error("no ciphertext");
  return CiphertextBlob;
}

async function decrypt(key: string, context: Context, sealed: Uint8Array): Promise<unknown> {
  const { Plaintext } = await kms().send(
    new DecryptCommand({
      KeyId: setting(key),
      EncryptionContext: context,
      CiphertextBlob: sealed,
    }),
  );
  return JSON.parse(new TextDecoder().decode(Plaintext));
}

export interface Pairing {
  recipientId: MemberId;
  salt: string;
}

export const secureRng: Rng = (maxExclusive) => randomInt(maxExclusive);

export const newSalt = () => randomBytes(32).toString("hex");

export const sealPairing = (circleId: string, giverId: MemberId, pairing: Pairing) =>
  encrypt(
    "PAIRING_KEY_ID",
    pairingContext(circleId, giverId),
    JSON.stringify({ recipientId: pairing.recipientId, salt: pairing.salt }),
  );

export const openPairing = (circleId: string, giverId: MemberId, sealed: Uint8Array) =>
  decrypt("PAIRING_KEY_ID", pairingContext(circleId, giverId), sealed) as Promise<Pairing>;

export const sealTracking = (circleId: string, giverId: MemberId, trackingId: string) =>
  encrypt("PAIRING_KEY_ID", shipmentContext(circleId, giverId, "tracking"), JSON.stringify(trackingId));

export const openTracking = (circleId: string, giverId: MemberId, sealed: Uint8Array) =>
  decrypt("PAIRING_KEY_ID", shipmentContext(circleId, giverId, "tracking"), sealed) as Promise<string>;

const proofBinding = (circleId: string, giverId: MemberId, version: number, type: ProofType) =>
  Buffer.from([circleId, giverId, version, type].join("|"));

export async function sealProof(
  circleId: string,
  giverId: MemberId,
  version: number,
  type: ProofType,
  image: Uint8Array,
): Promise<SealedProof> {
  const dataKey = randomBytes(32);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dataKey, iv).setAAD(
    proofBinding(circleId, giverId, version, type),
  );
  const body = Buffer.concat([cipher.update(image), cipher.final()]);
  const key = await encrypt(
    "PAIRING_KEY_ID",
    shipmentContext(circleId, giverId, "proof"),
    JSON.stringify(dataKey.toString("base64")),
  );
  return { key, iv, tag: cipher.getAuthTag(), body, type };
}

export async function openProof(
  circleId: string,
  giverId: MemberId,
  version: number,
  { key, iv, tag, body, type }: SealedProof,
): Promise<Buffer> {
  const dataKey = (await decrypt(
    "PAIRING_KEY_ID",
    shipmentContext(circleId, giverId, "proof"),
    key,
  )) as string;
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(dataKey, "base64"), iv)
    .setAAD(proofBinding(circleId, giverId, version, type))
    .setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]);
}

export const sealVetoes = (circleId: string, userId: MemberId, vetoedIds: MemberId[]) =>
  encrypt(
    "VETO_KEY_ID",
    vetoContext(circleId, userId),
    JSON.stringify(vetoedIds).padEnd(PADDED_VETOES),
  );

export const openVetoes = (circleId: string, userId: MemberId, sealed: Uint8Array) =>
  decrypt("VETO_KEY_ID", vetoContext(circleId, userId), sealed) as Promise<MemberId[]>;

export async function vetoesAmong(circleId: string, members: MemberId[]): Promise<Veto[]> {
  const present = new Set(members);
  const rows = (await rowsOf("Veto", circleId)).filter(({ userId }) => present.has(userId));
  const opened = await Promise.all(
    rows.map(async ({ userId, sealed }) =>
      (await openVetoes(circleId, userId, sealed)).map((against) => ({ by: userId, against })),
    ),
  );
  return opened.flat().filter(({ against }) => present.has(against));
}

export const asBlocked = (vetoes: Veto[]): BlockedPair[] =>
  vetoes.map(({ by, against }) => ({ a: by, b: against }));

export const openAll = (circleId: string, rows: SealedRow[]) =>
  Promise.all(
    rows.map(async ({ giverId, sealed }) => ({
      giverId,
      ...(await openPairing(circleId, giverId, sealed)),
    })),
  );
