import {
  COURIER_IDS,
  LONGEST_TRACKING,
  MOST_PROOF_BYTES,
  PROOF_TYPES,
  type CourierId,
  type ProofType,
  type ReceivedLock,
  type SavedProof,
  type SentReminders,
  type ShippedLock,
} from "../../../shared/api";
import { revealIsOpen } from "../../../shared/calendar";
import {
  circleFor,
  notice,
  organizedBy,
  participants,
  put,
  refuse,
  remove,
  sealProof,
  sealTracking,
  settle,
  SHIPPING,
  transact,
  update,
} from "../_common";

const STILL_THEIRS =
  "attribute_exists(#userId) AND attribute_not_exists(#leftAt) AND (attribute_not_exists(#resealed) OR #resealed <= :seen)";
const TRACKING = /^[A-Za-z0-9][A-Za-z0-9 ./#-]*$/;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const LOOKS_LIKE: Record<ProofType, (bytes: Buffer) => boolean> = {
  "image/jpeg": (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) => bytes.subarray(0, 8).equals(PNG),
  "image/webp": (bytes) =>
    bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP",
};

interface PostArgs {
  circleId: string;
  version?: number | null;
}

async function santa({ circleId, version }: PostArgs, caller: string) {
  const circle = await circleFor(circleId, caller);
  if (circle.status === "revealed") return refuse("circle_closed");
  if (circle.status !== "drawn") return refuse("not_drawn_yet");
  const me = (await participants(circleId)).find(({ userId }) => userId === caller);
  if (!me) return refuse("not_taking_part");
  const seen = version ?? me.resealed ?? 0;
  if ((me.resealed ?? 0) > seen) return refuse("envelope_changed");
  return { circle, me, seen };
}

function courierOf(value: unknown): CourierId | undefined {
  if (value === null || value === undefined) return undefined;
  return COURIER_IDS.find((id) => id === value) ?? refuse("invalid_courier");
}

function trackingOf(value: unknown, courier: CourierId | undefined): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== "string") return refuse("invalid_tracking");
  const tracking = value.replace(/\s+/g, " ").trim();
  if (!tracking) return undefined;
  const fits = courier !== "hand" && tracking.length <= LONGEST_TRACKING && TRACKING.test(tracking);
  return fits ? tracking : refuse("invalid_tracking");
}

function imageOf(image: unknown, type: unknown): Buffer {
  const known = PROOF_TYPES.find((each) => each === type);
  if (!known || typeof image !== "string" || !BASE64.test(image)) return refuse("invalid_proof");
  const bytes = Buffer.from(image, "base64");
  const fits = bytes.length > 0 && bytes.length <= MOST_PROOF_BYTES && LOOKS_LIKE[known](bytes);
  return fits ? bytes : refuse("invalid_proof");
}

interface ShippedArgs extends PostArgs {
  shipped: boolean;
  courier?: unknown;
  trackingId?: unknown;
}

export function setShipped(args: ShippedArgs, caller: string): Promise<ShippedLock> {
  return settle(async () => {
    const { me, seen } = await santa(args, caller);
    const { circleId, shipped } = args;
    const key = { circleId, userId: caller };
    if (!shipped) {
      if (me.shippedAt) {
        await transact([
          update("Member", key, { drop: SHIPPING, when: STILL_THEIRS, values: { seen } }),
          remove("Proof", { circleId, giverId: caller }),
        ]);
      }
      return { shipped };
    }
    if (!me.boughtAt) return refuse("not_bought");
    const courier = courierOf(args.courier);
    const tracking = trackingOf(args.trackingId, courier);
    await transact([
      update("Member", key, {
        set: {
          shippedAt: me.shippedAt ?? new Date().toISOString(),
          courier,
          tracking: tracking && (await sealTracking(circleId, caller, tracking)),
        },
        drop: [...(courier ? [] : ["courier"]), ...(tracking ? [] : ["tracking"])],
        when: `${STILL_THEIRS} AND attribute_exists(#boughtAt)`,
        values: { seen },
      }),
    ]);
    return { shipped };
  });
}

interface ProofArgs extends PostArgs {
  image?: unknown;
  type?: unknown;
}

export function saveProof(args: ProofArgs, caller: string): Promise<SavedProof> {
  return settle(async () => {
    const { circle, me, seen } = await santa(args, caller);
    if (!me.shippedAt) return refuse("not_shipped");
    const { circleId } = args;
    const key = { circleId, userId: caller };
    if (args.image === null || args.image === undefined) {
      await transact([
        update("Member", key, { drop: ["proofAt"], when: STILL_THEIRS, values: { seen } }),
        remove("Proof", { circleId, giverId: caller }),
      ]);
      return { proof: false };
    }
    const image = imageOf(args.image, args.type);
    const type = args.type as ProofType;
    const version = me.resealed ?? 0;
    await transact([
      update("Member", key, {
        set: { proofAt: new Date().toISOString() },
        when: `${STILL_THEIRS} AND attribute_exists(#shippedAt)`,
        values: { seen },
      }),
      put("Proof", {
        circleId,
        giverId: caller,
        version,
        ...(await sealProof(circleId, caller, version, type, image)),
        expiresAt: circle.expiresAt,
      }),
    ]);
    return { proof: true };
  });
}

export async function setReceived(
  { circleId, received }: { circleId: string; received: boolean },
  caller: string,
): Promise<ReceivedLock> {
  const circle = await circleFor(circleId, caller);
  if (circle.status !== "drawn" && circle.status !== "revealed") return refuse("not_drawn_yet");
  const me = (await participants(circleId)).find(({ userId }) => userId === caller);
  if (!me) return refuse("not_taking_part");
  await transact([
    update(
      "Member",
      { circleId, userId: caller },
      {
        set: { receivedAt: received ? (me.receivedAt ?? new Date().toISOString()) : undefined },
        drop: received ? [] : ["receivedAt"],
        when: "attribute_exists(#userId)",
      },
    ),
  ]);
  return { received };
}

export async function remindShippers(
  { circleId }: { circleId: string },
  caller: string,
): Promise<SentReminders> {
  const circle = await organizedBy(circleId, caller);
  const now = new Date();
  const over = revealIsOpen(circle.revealDate, circle.revealTz, now);
  if (circle.status === "revealed" || (circle.status === "drawn" && over)) {
    return refuse("circle_closed");
  }
  if (circle.status !== "drawn") return refuse("not_drawn_yet");
  const waiting = (await participants(circleId)).filter(
    ({ shippedAt, leavingAt }) => !shippedAt && !leavingAt,
  );
  const today = now.toISOString().slice(0, 10);
  if (waiting.length > 0) {
    await transact(waiting.map(({ userId }) => notice(circle, userId, "ship_reminder", today)));
  }
  return { reminded: waiting.length };
}
