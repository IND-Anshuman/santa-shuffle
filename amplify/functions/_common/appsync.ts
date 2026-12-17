/**
 * Minimal AppSync resolver event shape, so function handlers type cleanly WITHOUT a
 * dependency on `aws-lambda` (not installed). The real event carries more; we only read
 * arguments, the caller's identity sub, and the GraphQL field name (for routers).
 */
export interface AppSyncEvent<Args> {
  arguments: Args;
  identity?: { sub?: string } | null;
  info: { fieldName: string };
}

export type AppSyncHandler<Args, Result = unknown> = (
  event: AppSyncEvent<Args>,
) => Promise<Result>;
