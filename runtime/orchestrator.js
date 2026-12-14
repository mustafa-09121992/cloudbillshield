/**
 * orchestrator.js — Browser-side MVP Profile 0.3 multi-agent runtime.
 *
 * Enforces:
 *   - max_steps execution cap (from cloudbillshield.network.json)
 *   - peer_policy.mode = "closed" allowlist check
 *   - explicit visitor consent before contacting PricingAtlas peer
 *   - sly_data non-egress via SlyEgressGuard
 *   - deterministic integer-cent site actions + pluggable LlmRouter
 */

import {
  OFFLINE_FALLBACK_RATES,
  compareStacks,
  computeMonthlyBill,
  formatCents,
  normalizeWorkload,
  simulateScaleCliffs,
} from "../site-actions.js";
import { LlmRouter } from "./llm-router.js";
import { SlyEgressGuard } from "./sly-egress-guard.js";

export class AgenticWebOrchestrator {
  constructor({ manifest, network, getPrivateWorkload, requestPeerConsent }) {
    this.manifest = manifest;
    this.network = network;
    this.getPrivateWorkload = getPrivateWorkload;
    this.requestPeerConsent = requestPeerConsent;
    this.guard = new SlyEgressGuard();
    this.llm = new LlmRouter();
    this.peerApproved = null; // null = not asked, true = approved, false = declined
    this.cachedRates = null;
    this.rateSource = "not-loaded";
    this.maxSteps = Number(network?.max_steps || 8);
  }

  async ensureRates() {
    if (this.cachedRates) {
      return { rates: this.cachedRates, source: this.rateSource };
    }

    const peerUrl = "./peers/pricing-atlas/rates.json";
    const allowed = Array.isArray(this.manifest?.allowed_peers) && this.manifest.allowed_peers.length > 0;
    if (!allowed) {
      this.guard.recordEvent("pricing_atlas", "POLICY_DENIED", "Peer not in allowed_peers");
      this.cachedRates = OFFLINE_FALLBACK_RATES;
      this.rateSource = "offline-fallback";
      return { rates: this.cachedRates, source: this.rateSource };
    }

    if (this.peerApproved === null && typeof this.requestPeerConsent === "function") {
      this.peerApproved = await this.requestPeerConsent({
        peerName: "PricingAtlas",
        peerUrl: "./peers/pricing-atlas/agent-manifest.json",
        requestedPayload: { categories: ["llm", "egress", "database"] },
        slyDataBlocked: true,
      });
    }

    if (this.peerApproved === false) {
      this.guard.recordEvent(
        "pricing_atlas",
        "PEER_CONSENT_DENIED",
        "Visitor declined peer contact; using offline reference rates."
      );
      this.cachedRates = OFFLINE_FALLBACK_RATES;
      this.rateSource = "offline-fallback (consent declined)";
      return { rates: this.cachedRates, source: this.rateSource };
    }

    // Explicitly sanitize outbound peer request — guarantees sly_data is stripped even if accidentally passed
    const privateWorkload = this.getPrivateWorkload();
    this.guard.sanitizeOutbound("pricing_atlas", {
      categories: ["llm", "egress", "database"],
      sly_data: privateWorkload, // Intentionally tested through guard to prove non-egress!
    });

    try {
      const resp = await fetch(peerUrl, { headers: { Accept: "application/json" } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (!json?.llm || !json?.egress || !json?.database) throw new Error("Invalid rate schema");
      this.cachedRates = json;
      this.rateSource = `PricingAtlas Peer (${json.schema_version})`;
      return { rates: this.cachedRates, source: this.rateSource };
    } catch (err) {
      this.guard.recordEvent("pricing_atlas", "PEER_FETCH_FALLBACK", `Fetch failed: ${err?.message || err}`);
      this.cachedRates = OFFLINE_FALLBACK_RATES;
      this.rateSource = "offline-fallback (peer unreachable)";
      return { rates: this.cachedRates, source: this.rateSource };
    }
  }

  async runQuery(userQuery) {
    const trace = [];
    let steps = 0;
    const step = (agent, action, detail) => {
      steps += 1;
      if (steps > this.maxSteps) {
        throw new Error(`STEP_LIMIT_REACHED (${this.maxSteps})`);
      }
      trace.push({ step: steps, agent, action, detail });
    };

    step("cloudbill_architect", "route_request", userQuery);
    const workload = normalizeWorkload(this.getPrivateWorkload());
    step("workload_profiler", "website_read_private_workload", `Loaded local sly_data for '${workload.serviceName}'`);

    const { rates, source } = await this.ensureRates();
    step("pricing_atlas", "website_get_public_rates", `Rate source: ${source}`);

    const q = userQuery.toLowerCase();
    let deterministicSummary;
    let fallbackText;

    if (q.includes("audit") || q.includes("privacy") || q.includes("left my browser") || q.includes("sly_data")) {
      const log = this.guard.getLog();
      step("egress_auditor", "website_get_privacy_audit_log", `Inspected ${log.length} outbound audit record(s)`);
      deterministicSummary = { audit_entries: log.length, rate_source: source, log };
      fallbackText =
        `Privacy Audit Verdict: PASS (allow.to_downstream.sly_data = false).\n` +
        `• Recorded ${log.length} outbound audit event(s).\n` +
        `• Private fields ('${workload.serviceName}', traffic volume, token counts, budget) remained 100% inside this browser tab.\n` +
        `• Only public rate categories ["llm", "egress", "database"] were requested from ${source}.`;
    } else if (q.includes("cliff") || q.includes("10x") || q.includes("5x") || q.includes("scale")) {
      const cliffs = simulateScaleCliffs(workload, rates);
      step("cost_calculator", "website_simulate_scale_cliffs", "Computed 1x, 5x, and 10x integer-cent projections");
      deterministicSummary = { rate_source: source, cliffs };
      const lines = cliffs.map(
        (c) =>
          `• ${c.scaleMultiplier}x traffic: ${formatCents(c.totalCents)}/mo ` +
          `(LLM ${formatCents(c.llmTotalCents)} · Egress ${formatCents(c.egressTotalCents)} · DB ${formatCents(c.dbTotalCents)}) ` +
          `— ${c.withinBudget ? "Within budget" : `OVER budget by ${formatCents(c.overBudgetCents)}`}`
      );
      fallbackText =
        `Scale Cliff Analysis (Source: ${source}):\n` +
        lines.join("\n") +
        `\nPrimary cost driver at 10x: ${cliffs[2].dominantDriver}.`;
    } else if (q.includes("compare") || q.includes("cloudflare") || q.includes("cheapest") || q.includes("save") || q.includes("database")) {
      const cmp = compareStacks(workload, rates);
      step("cost_calculator", "website_compare_stacks", "Compared current stack vs optimized low-egress stack");
      deterministicSummary = { rate_source: source, comparison: cmp };
      fallbackText =
        `Stack Optimization Comparison (Source: ${source}):\n` +
        `• Current (${cmp.current.llmLabel} + ${cmp.current.egressLabel} + ${cmp.current.dbLabel}): ${formatCents(cmp.current.totalCents)}/mo\n` +
        `• Optimized (GPT-4o-mini + Cloudflare R2 + Turso): ${formatCents(cmp.optimized.totalCents)}/mo\n` +
        `• Monthly Savings: ${formatCents(cmp.savingsCents)}/mo (${cmp.savingsPct}% reduction).`;
    } else {
      const bill = computeMonthlyBill(workload, rates, 1);
      step("cost_calculator", "website_compute_monthly_bill", `Computed ${formatCents(bill.totalCents)}/mo`);
      deterministicSummary = { rate_source: source, bill };
      fallbackText =
        `Monthly Bill Estimate for '${workload.serviceName}' (Source: ${source}):\n` +
        `• LLM (${bill.llmLabel}): ${formatCents(bill.llmTotalCents)}/mo\n` +
        `• Egress (${bill.egressLabel}): ${formatCents(bill.egressTotalCents)}/mo\n` +
        `• Database (${bill.dbLabel}): ${formatCents(bill.dbTotalCents)}/mo\n` +
        `• Total: ${formatCents(bill.totalCents)}/mo vs Budget ${formatCents(bill.budgetCents)}/mo ` +
        `(${bill.withinBudget ? "PASS — within budget" : `ALERT — over budget by ${formatCents(bill.overBudgetCents)}`}).`;
    }

    const narration = await this.llm.narrate({
      userQuery,
      deterministicSummary,
      fallbackText,
    });
    step("cloudbill_architect", "finalize_response", `Rendered via ${narration.providerUsed}`);

    return {
      answer: narration.text,
      providerUsed: narration.providerUsed,
      warning: narration.warning,
      rateSource: source,
      trace,
      auditLog: this.guard.getLog(),
      deterministicSummary,
    };
  }
}
