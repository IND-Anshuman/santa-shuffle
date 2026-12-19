import { InvalidCiphertextException } from "@aws-sdk/client-kms";
import type { Shipment, ShipmentProof, Shipments } from "../../../shared/api";
import { revealIsOpen } from "../../../shared/calendar";
import type { MemberId } from "../../../shared/types";
import {
  circleFor,
  openPairing,
  openProof,
  openTracking,
  participants,
  proofRow,
  refuse,
  rowsOf,
  type MemberRow,
} from "../_common";

async function recipientsIn(circleId: string): Promise<Map<MemberId, MemberId>> {
  const pairs = await Promise.all(
    (await rowsOf("Sealed", circleId)).map(async ({ giverId, sealed }) => {
      try {
        const { recipientId } = await openPairing(circleId, giverId, sealed);
        return [[giverId, String(recipientId)] as const];
      } catch (error) {
        if (error instanceof InvalidCiphertextException || error instanceof SyntaxError) return [];
        throw error;
      }
    }),
  );
  return new Map(pairs.flat());
}

async function sight(circleId: string, caller: MemberId) {
  const circle = await circleFor(circleId, caller);
  if (circle.status !== "drawn" && circle.status !== "revealed") return refuse("not_drawn_yet");
  const open = revealIsOpen(circle.revealDate, circle.revealTz, new Date());
  const [members, recipients] = await Promise.all([
    participants(circleId),
    open ? recipientsIn(circleId) : new Map<MemberId, MemberId>(),
  ]);
  const isOrganizer = circle.organizerId === caller;
  const sees = (giver: MemberId) =>
    giver === caller || (open && (isOrganizer || recipients.get(giver) === caller));
  return { open, members, recipients, sees, isOrganizer };
}

export async function shipments(
  { circleId }: { circleId: string },
  caller: MemberId,
): Promise<Shipments> {
  const { members, recipients, sees } = await sight(circleId, caller);
  const posted = members.filter(
    (member): member is MemberRow & Required<Pick<MemberRow, "shippedAt">> =>
      Boolean(member.shippedAt) && sees(member.userId),
  );
  return {
    shipments: await Promise.all(
      posted.map(
        async ({ userId, shippedAt, courier, tracking, proofAt }): Promise<Shipment> => ({
          giverId: userId,
          recipientId: recipients.get(userId) ?? null,
          shippedAt,
          courier: courier ?? null,
          trackingId: tracking ? await openTracking(circleId, userId, tracking) : null,
          proofAt: proofAt ?? null,
        }),
      ),
    ),
  };
}

export async function shipmentProof(
  { circleId, giverId }: { circleId: string; giverId: MemberId },
  caller: MemberId,
): Promise<ShipmentProof> {
  const { open, members, sees } = await sight(circleId, caller);
  if (!sees(giverId)) return refuse(open ? "organizer_only" : "too_early");
  const giver = members.find(({ userId }) => userId === giverId);
  const row = giver?.proofAt ? await proofRow(circleId, giverId) : undefined;
  if (!row || row.version !== (giver?.resealed ?? 0)) return refuse("not_shipped");
  const image = await openProof(circleId, giverId, row.version, row);
  return { giverId, type: row.type, image: image.toString("base64") };
}
