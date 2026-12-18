/**
 * Sealed data plane. technical-plan.md §3, §8; docs/core.md. Owner: C1.
 *
 * Four custom tables + two KMS keys, created in the SAME stack as the functions (the
 * Amplify "data" group stack — see backend.ts). docs/core.md: "both keys and both state
 * machines go in the same stack, or cdk finds a cycle" — the key policies name the
 * function roles as principals, so a separate key stack would point back at the data
 * stack and CloudFormation would reject the cycle.
 *
 * The real access-control guarantee is the KMS *encryption context*, enforced in the key
 * policy (see grantKey in backend.ts): a decrypt is allowed only when
 * kms:EncryptionContext:purpose matches, and the handlers always seal under
 *   pairing -> { circleId, giverId, purpose:'pairing' }
 *   veto    -> { circleId, userId,  purpose:'veto'    }
 * so a Lambda tricked into reading another row still cannot turn ciphertext into a name.
 *
 * Key schema (docs/core.md); the attribute bodies are owned by C2 (_common/dynamo.ts):
 *   Member      pk=circleId  sk=userId
 *   PublicRule  pk=circleId  sk=ruleId
 *   Veto        pk=circleId  sk=userId
 *   Sealed      pk=circleId  sk=giverId      (version is a plain attribute, not the key)
 */
import { RemovalPolicy } from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as kms from "aws-cdk-lib/aws-kms";
import { Construct } from "constructs";

export interface SealedData {
  pairingKey: kms.Key;
  vetoKey: kms.Key;
  memberTable: dynamodb.Table;
  publicRuleTable: dynamodb.Table;
  vetoTable: dynamodb.Table;
  sealedTable: dynamodb.Table;
}

/**
 * removalPolicy is DESTROY so dev sandboxes tear down cleanly. A production branch should
 * flip the tables and keys to RETAIN — a deleted key is unrecoverable and would brick
 * every sealed row.
 */
export function createSealedData(scope: Construct): SealedData {
  const key = (id: string, purpose: string) =>
    new kms.Key(scope, id, {
      description: `Sealed Santa — seals ${purpose} (context purpose=${purpose})`,
      alias: `alias/sealed-santa-${purpose}`,
      enableKeyRotation: true,
      removalPolicy: RemovalPolicy.DESTROY,
    });

  const pairingKey = key("PairingKey", "pairing");
  const vetoKey = key("VetoKey", "veto");

  const table = (id: string, sortKey: string) =>
    new dynamodb.Table(scope, id, {
      partitionKey: { name: "circleId", type: dynamodb.AttributeType.STRING },
      sortKey: { name: sortKey, type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecovery: true,
      timeToLiveAttribute: "expiresAt",
      encryption: dynamodb.TableEncryption.AWS_MANAGED, // defence in depth; rows are already app-sealed
      removalPolicy: RemovalPolicy.DESTROY,
    });

  return {
    pairingKey,
    vetoKey,
    memberTable: table("MemberTable", "userId"),
    publicRuleTable: table("PublicRuleTable", "ruleId"),
    vetoTable: table("VetoTable", "userId"),
    sealedTable: table("SealedTable", "giverId"),
  };
}
