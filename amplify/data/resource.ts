import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

// Models get added per technical-plan.md section 3.
const schema = a.schema({
  Wishlist: a
    .model({
      circleId: a.id().required(),
      items: a.json(),
      neverBuy: a.string().array(),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool' },
});
