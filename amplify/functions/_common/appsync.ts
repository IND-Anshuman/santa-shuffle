import type { RefusalCode } from "../../../shared/api";
import { isId, log, type LogFields } from "./log";

export interface AppSyncEvent<Args> {
  fieldName: string;
  arguments: Args;
  identity?: { sub?: string } | null;
}

export type AppSyncHandler<Args, Result = unknown> = (event: AppSyncEvent<Args>) => Promise<Result>;

export class Refusal extends Error {
  constructor(code: RefusalCode) {
    super(code);
    this.name = "Refusal";
  }
}

export class StepFailed extends Error {
  constructor() {
    super("something_went_wrong" satisfies RefusalCode);
    this.name = "StepFailed";
  }
}

export function refuse(code: RefusalCode): never {
  throw new Refusal(code);
}

async function accountable<T>(
  fields: LogFields,
  faultFor: () => Error,
  work: () => Promise<T>,
): Promise<T> {
  try {
    const result = await work();
    log({ ...fields, outcome: "ok" });
    return result;
  } catch (error) {
    if (error instanceof Refusal) {
      log({ ...fields, outcome: error.message });
      throw error;
    }
    log({ ...fields, outcome: error instanceof Error ? error.name : "unknown" });
    throw faultFor();
  }
}

type Operation = (args: never, caller: string) => Promise<unknown>;

export function resolver(operations: Record<string, Operation>): AppSyncHandler<unknown> {
  return ({ fieldName, arguments: given, identity }) => {
    const args = (given ?? {}) as { circleId?: unknown };
    const caller = identity?.sub;
    const known = Object.hasOwn(operations, fieldName);
    const circleId = isId(args.circleId) ? args.circleId : undefined;
    const fields = { step: known ? fieldName : "unknown", circleId, caller };
    const faultFor = () => new Refusal("something_went_wrong");
    return accountable(fields, faultFor, async () => {
      if (!caller) return refuse("not_signed_in");
      if (!known) return refuse("unknown_operation");
      if ("circleId" in args && !circleId) return refuse("circle_not_found");
      return operations[fieldName](args as never, caller);
    });
  };
}

export interface Run {
  circleId: string;
  version: number;
}

export function task<Result>(step: string, work: (run: Run) => Promise<Result>) {
  return ({ circleId, version }: Run): Promise<Result> =>
    accountable(
      { step, circleId },
      () => new StepFailed(),
      () => work({ circleId, version }),
    );
}
