/**
 * sly-egress-guard.js — Enforces MVP Profile 0.3 `allow.to_downstream.sly_data: false`.
 *
 * Keeps all private workload fields locked inside the visitor's browser tab and
 * records an immutable audit trail of every outbound peer/LLM request.
 */

export const PRIVATE_SLY_KEYS = Object.freeze([
  "sly_data",
  "serviceName",
  "monthlyRequests",
  "inputTokensPerReq",
  "outputTokensPerReq",
  "egressGb",
  "dbStorageGb",
  "monthlyBudgetCents",
  "internalNotes",
]);

export class SlyEgressGuard {
  constructor() {
    this.auditLog = [];
  }

  /**
   * Sanitize an outbound payload before contacting any peer or external router.
   * Strips any private sly_data keys and logs the exact action.
   */
  sanitizeOutbound(targetPeer, payload) {
    const strippedKeys = [];
    const safePayload = {};

    if (payload && typeof payload === "object") {
      for (const [key, value] of Object.entries(payload)) {
        if (PRIVATE_SLY_KEYS.includes(key)) {
          strippedKeys.push(key);
        } else {
          safePayload[key] = value;
        }
      }
    }

    const event = {
      timestamp: new Date().toISOString(),
      target: targetPeer,
      status: strippedKeys.length > 0 ? "BLOCKED_AND_STRIPPED" : "CLEAN_ALLOWED",
      strippedKeys,
      outboundPayload: safePayload,
    };
    this.auditLog.push(event);
    return { safePayload, strippedKeys, event };
  }

  recordEvent(target, status, detail) {
    const event = {
      timestamp: new Date().toISOString(),
      target,
      status,
      strippedKeys: [],
      detail,
    };
    this.auditLog.push(event);
    return event;
  }

  getLog() {
    return this.auditLog.slice();
  }
}
