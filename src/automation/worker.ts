import { createProviderGuard, type DataClass } from "../security/boundary.ts";
import type { Lane, Lease, LocalQueue, Result } from "./state.ts";

export class RunFailure extends Error {
  readonly code: string;
  readonly retryable: boolean;
  readonly afterMs: number;

  constructor(code: string, retryable: boolean, afterMs = 0) {
    super(code);
    this.code = code;
    this.retryable = retryable;
    this.afterMs = afterMs;
  }
}

export interface AgentInput {
  dataClass: DataClass;
  payload: unknown;
}

// Transport is configured by the operator, never chosen by model output.
// This bridge never forwards repository/queue credentials to the model.
export function boundedAgent(
  invoke: (payload: unknown, signal: AbortSignal) => Promise<unknown>,
  config: { inputBytes: number; outputBytes: number; timeoutMs: number },
) {
  const limits = [config.inputBytes, config.outputBytes, config.timeoutMs];
  if (limits.some((n) => !Number.isSafeInteger(n) || n < 1)) throw new Error("BAD_AGENT_LIMITS");
  return async (input: AgentInput, parent: AbortSignal) => {
    try {
      createProviderGuard("ai_api", input.dataClass).assertPayload({ dataClass: input.dataClass });
    } catch {
      throw new RunFailure("PROVIDER_BOUNDARY_DENIED", false);
    }
    if (Buffer.byteLength(JSON.stringify(input.payload) ?? "") > config.inputBytes)
      throw new RunFailure("PROVIDER_INPUT_LIMIT", false);
    const signal = AbortSignal.any([parent, AbortSignal.timeout(config.timeoutMs)]);
    const result = await invoke(input.payload, signal);
    signal.throwIfAborted();
    if (Buffer.byteLength(JSON.stringify(result) ?? "") > config.outputBytes)
      throw new RunFailure("PROVIDER_OUTPUT_LIMIT", true);
    return result;
  };
}

export async function runNext(input: {
  lane: Lane;
  queue: Pick<LocalQueue, "claim" | "heartbeat" | "complete" | "fail">;
  clock: () => number;
  leaseMs: number;
  execute: (lease: Lease, signal: AbortSignal) => Promise<Result>;
}) {
  if (!Number.isSafeInteger(input.leaseMs) || input.leaseMs < 30)
    throw new Error("INVALID_WORKER_LEASE");
  const { queue, lane, clock, leaseMs } = input;
  const lease = queue.claim(lane, clock(), leaseMs);
  if (!lease) return "idle";
  const ctl = new AbortController();
  const timer = setInterval(
    () => {
      try {
        if (!queue.heartbeat(lease, clock(), leaseMs)) ctl.abort();
      } catch {
        ctl.abort();
      }
    },
    Math.floor(leaseMs / 3),
  );
  try {
    const evidence = await input.execute(lease, ctl.signal);
    if (ctl.signal.aborted) return "lease_lost";
    return queue.complete(lease, clock(), evidence) ? "completed" : "lease_lost";
  } catch (e) {
    if (ctl.signal.aborted) return "lease_lost";
    const failure = e instanceof RunFailure ? e : new RunFailure("UNCLASSIFIED_RUN_ERROR", false);
    return queue.fail(lease, clock(), failure.code, failure.retryable, failure.afterMs)
      ? "failed"
      : "lease_lost";
  } finally {
    clearInterval(timer);
  }
}
