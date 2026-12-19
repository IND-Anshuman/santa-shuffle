/**
 * Amplify Data (AppSync) schema.
 *
 * Principle: clients READ some models directly, but every write that touches another
 * person goes through a Lambda-backed custom mutation. The Sealed/Veto/Member/PublicRule/Proof
 * tables are deliberately NOT in this schema — they live in amplify/custom/sealed.ts so
 * they never appear in the GraphQL API.
 */
import { type ClientSchema, a, defineData } from "@aws-amplify/backend";
import { circle } from "../functions/circle/resource";
import { vetoes } from "../functions/vetoes/resource";
import { startDraw } from "../functions/draw/resource";
import { open } from "../functions/open/resource";
import { heal } from "../functions/heal/resource";
import { reveal } from "../functions/reveal/resource";
import { ship } from "../functions/ship/resource";

const schema = a
  .schema({
    // -------- client-readable models --------
    Circle: a
      .model({
        name: a.string().required(),
        budgetMin: a.integer(),
        budgetMax: a.integer(),
        currency: a.string().required(),
        revealDate: a.date().required(),
        revealTz: a.string().required(), // IANA zone, §11
        shipByDays: a.integer().default(7),
        status: a.enum(["open", "drawing", "drawn", "failed", "revealed"]),
        noSwaps: a.boolean().default(true),
        healMode: a.enum(["splice", "ripple", "full"]),
        drawVersion: a.integer().default(0),
        organizerId: a.string().required(),
        memberIds: a.string().array(),
        inviteTokenHash: a.string(), // SHA-256 of the raw invite token (§5)
        expiresAt: a.integer(), // TTL from day one (§3)
      })
      // Circle is read-only from the client; memberIds change only via join/leave mutations.
      .disableOperations(["mutations"])
      .authorization((allow) => [allow.ownersDefinedIn("memberIds").to(["read"])]),

    Wishlist: a
      .model({
        circleId: a.id().required(),
        owner: a.string().required(),
        items: a.json(), // [{ title, link?, note? }]
        neverBuy: a.string().array(),
        expiresAt: a.integer(),
      })
      .identifier(["circleId", "owner"])
      .authorization((allow) => [allow.owner().identityClaim("sub")]), // the only thing a client writes directly

    Receipt: a
      .model({
        circleId: a.id().required(),
        version: a.integer().required(),
        root: a.string().required(),
        commitments: a.string().array(),
        prevRoot: a.string(),
        changedCount: a.integer(),
        memberIds: a.string().array(), // mirrored for authz
        expiresAt: a.integer(),
      })
      .identifier(["circleId", "version"])
      .authorization((allow) => [allow.ownersDefinedIn("memberIds").to(["read"])]),

    Notice: a
      .model({
        userId: a.string().required(),
        circleId: a.id().required(),
        kind: a.string().required(), // "envelope_ready" | "recipient_changed" | "veto_prompt" | ...
        body: a.string().required(), // never contains a recipient name
        read: a.boolean().default(false),
        expiresAt: a.integer(),
      })
      .authorization((allow) => [allow.owner().to(["read", "update", "delete"])]),

    // -------- custom mutations/queries, each backed by a Lambda (§3, §9) --------
    createCircle: a
      .mutation()
      .arguments({
        name: a.string().required(),
        budgetMin: a.integer(),
        budgetMax: a.integer(),
        currency: a.string().required(),
        revealDate: a.date().required(),
        revealTz: a.string().required(),
      })
      .returns(a.json()) // { circleId, inviteToken } — token returned once
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(circle)),

    joinCircle: a
      .mutation()
      .arguments({
        circleId: a.id().required(),
        token: a.string().required(),
        name: a.string().required(),
        city: a.string().required(),
      })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(circle)),

    leaveCircle: a
      .mutation()
      .arguments({ circleId: a.id().required() })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(circle)),

    setBought: a
      .mutation()
      .arguments({
        circleId: a.id().required(),
        bought: a.boolean().required(),
        version: a.integer(),
      })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(circle)),

    setRules: a
      .mutation()
      .arguments({ circleId: a.id().required(), rules: a.json().required() })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(circle)),

    lobby: a
      .query()
      .arguments({ circleId: a.id().required() })
      .returns(a.json()) // members (name + city), status, counts
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(circle)),

    setVetoes: a
      .mutation()
      .arguments({ circleId: a.id().required(), vetoedIds: a.string().array() })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(vetoes)),

    startDraw: a
      .mutation()
      .arguments({ circleId: a.id().required() })
      .returns(a.json()) // { status, version } — organizer only
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(startDraw)),

    openEnvelope: a
      .query()
      .arguments({ circleId: a.id().required() })
      .returns(a.json()) // caller's own recipient only
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(open)),

    santaView: a
      .query()
      .arguments({ circleId: a.id().required() })
      .returns(a.json()) // recipient name, city, wishlist, budget, ship-by
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(open)),

    previewHeal: a
      .query()
      .arguments({
        circleId: a.id().required(),
        leavingId: a.string().required(),
        mode: a.string(),
      })
      .returns(a.json()) // { notified, cover, weak, mode, remaining }
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(heal)),

    confirmHeal: a
      .mutation()
      .arguments({
        circleId: a.id().required(),
        leavingId: a.string().required(),
        mode: a.string(),
      })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(heal)),

    revealPairings: a
      .query()
      .arguments({ circleId: a.id().required() })
      .returns(a.json()) // pairings + salts + caller's own vetoes + all receipt versions
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(reveal)),

    setShipped: a
      .mutation()
      .arguments({
        circleId: a.id().required(),
        shipped: a.boolean().required(),
        courier: a.string(),
        trackingId: a.string(),
        version: a.integer(),
      })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(ship)),

    saveProof: a
      .mutation()
      .arguments({
        circleId: a.id().required(),
        image: a.string(),
        type: a.string(),
        version: a.integer(),
      })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(ship)),

    setReceived: a
      .mutation()
      .arguments({ circleId: a.id().required(), received: a.boolean().required() })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(ship)),

    remindShippers: a
      .mutation()
      .arguments({ circleId: a.id().required() })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(ship)),

    shipments: a
      .query()
      .arguments({ circleId: a.id().required() })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(ship)),

    shipmentProof: a
      .query()
      .arguments({ circleId: a.id().required(), giverId: a.string().required() })
      .returns(a.json())
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(ship)),
  });

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
