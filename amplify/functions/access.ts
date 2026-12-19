export type Setting =
  | "CIRCLE_TABLE"
  | "MEMBER_TABLE"
  | "PUBLIC_RULE_TABLE"
  | "VETO_TABLE"
  | "SEALED_TABLE"
  | "RECEIPT_TABLE"
  | "WISHLIST_TABLE"
  | "NOTICE_TABLE"
  | "PROOF_TABLE"
  | "PAIRING_KEY_ID"
  | "VETO_KEY_ID"
  | "DRAW_SM_ARN"
  | "HEAL_SM_ARN";

export type Action =
  | "GetItem"
  | "Query"
  | "PutItem"
  | "UpdateItem"
  | "DeleteItem"
  | "ConditionCheckItem"
  | "Encrypt"
  | "Decrypt"
  | "StartExecution";

export const access = {
  circle: {
    CIRCLE_TABLE: ["GetItem", "PutItem", "UpdateItem", "ConditionCheckItem"],
    MEMBER_TABLE: ["Query", "UpdateItem", "DeleteItem"],
    PUBLIC_RULE_TABLE: ["Query", "PutItem", "DeleteItem"],
    VETO_TABLE: ["DeleteItem"],
    NOTICE_TABLE: ["PutItem"],
  },
  vetoes: {
    CIRCLE_TABLE: ["GetItem", "ConditionCheckItem"],
    MEMBER_TABLE: ["Query"],
    VETO_TABLE: ["Query", "PutItem"],
    VETO_KEY_ID: ["Encrypt", "Decrypt"],
  },
  startDraw: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    MEMBER_TABLE: ["Query"],
    NOTICE_TABLE: ["PutItem"],
    DRAW_SM_ARN: ["StartExecution"],
  },
  validate: {
    CIRCLE_TABLE: ["GetItem"],
    MEMBER_TABLE: ["Query"],
  },
  solveAndSeal: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    MEMBER_TABLE: ["Query"],
    PUBLIC_RULE_TABLE: ["Query"],
    VETO_TABLE: ["Query"],
    SEALED_TABLE: ["Query", "PutItem", "DeleteItem"],
    PAIRING_KEY_ID: ["Encrypt"],
    VETO_KEY_ID: ["Decrypt"],
  },
  publishReceipt: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    RECEIPT_TABLE: ["Query", "PutItem"],
  },
  notify: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    NOTICE_TABLE: ["PutItem"],
  },
  explain: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    MEMBER_TABLE: ["Query"],
    PUBLIC_RULE_TABLE: ["Query"],
    VETO_TABLE: ["Query"],
    NOTICE_TABLE: ["PutItem"],
    VETO_KEY_ID: ["Decrypt"],
  },
  release: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    RECEIPT_TABLE: ["Query", "PutItem"],
    NOTICE_TABLE: ["PutItem"],
  },
  open: {
    CIRCLE_TABLE: ["GetItem"],
    MEMBER_TABLE: ["Query"],
    SEALED_TABLE: ["Query"],
    WISHLIST_TABLE: ["Query"],
    PAIRING_KEY_ID: ["Decrypt"],
  },
  heal: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    MEMBER_TABLE: ["Query"],
    PUBLIC_RULE_TABLE: ["Query"],
    VETO_TABLE: ["Query"],
    SEALED_TABLE: ["Query"],
    RECEIPT_TABLE: ["Query", "PutItem"],
    NOTICE_TABLE: ["PutItem"],
    PAIRING_KEY_ID: ["Decrypt"],
    VETO_KEY_ID: ["Decrypt"],
    HEAL_SM_ARN: ["StartExecution"],
  },
  healStep: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    MEMBER_TABLE: ["Query", "UpdateItem"],
    PUBLIC_RULE_TABLE: ["Query"],
    VETO_TABLE: ["Query", "DeleteItem"],
    SEALED_TABLE: ["Query", "PutItem", "DeleteItem"],
    PAIRING_KEY_ID: ["Encrypt", "Decrypt"],
    VETO_KEY_ID: ["Decrypt"],
  },
  reveal: {
    CIRCLE_TABLE: ["GetItem", "UpdateItem"],
    MEMBER_TABLE: ["Query"],
    PUBLIC_RULE_TABLE: ["Query"],
    VETO_TABLE: ["Query"],
    SEALED_TABLE: ["Query"],
    RECEIPT_TABLE: ["Query", "PutItem"],
    NOTICE_TABLE: ["PutItem"],
    PAIRING_KEY_ID: ["Decrypt"],
    VETO_KEY_ID: ["Decrypt"],
  },
  ship: {
    CIRCLE_TABLE: ["GetItem"],
    MEMBER_TABLE: ["Query", "UpdateItem"],
    SEALED_TABLE: ["Query"],
    PROOF_TABLE: ["GetItem", "PutItem", "DeleteItem"],
    NOTICE_TABLE: ["PutItem"],
    PAIRING_KEY_ID: ["Encrypt", "Decrypt"],
  },
} satisfies Record<string, Partial<Record<Setting, Action[]>>>;

export type FunctionName = keyof typeof access;
