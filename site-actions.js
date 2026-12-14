/**
 * site-actions.js — Deterministic integer-cent cloud & LLM billing engine.
 *
 * All arithmetic runs strictly in integer cents in the visitor's browser so
 * LLMs never hallucinate tax, token, egress, or database totals.
 */

export const OFFLINE_FALLBACK_RATES = Object.freeze({
  schema_version: "2026.12-offline-fallback",
  publisher: "CloudBillShield Embedded Reference Snapshot",
  currency: "USD",
  llm: {
    "claude-sonnet": { label: "Anthropic Claude Sonnet", input_cents_per_1m: 300, output_cents_per_1m: 1500 },
    "gpt-4.1": { label: "OpenAI GPT-4.1", input_cents_per_1m: 200, output_cents_per_1m: 800 },
    "gpt-4o-mini": { label: "OpenAI GPT-4o-mini", input_cents_per_1m: 15, output_cents_per_1m: 60 },
    "local-ollama": { label: "Self-Hosted Ollama", input_cents_per_1m: 0, output_cents_per_1m: 0, fixed_monthly_cents: 4500 },
  },
  egress: {
    "aws-ec2": { label: "AWS EC2 / NAT Egress", free_gb: 100, cents_per_gb: 9 },
    "fly-io": { label: "Fly.io Egress", free_gb: 100, cents_per_gb: 2 },
    "cloudflare-r2": { label: "Cloudflare R2 + Workers", free_gb: 0, cents_per_gb: 0, fixed_monthly_cents: 500 },
  },
  database: {
    "aws-rds": { label: "AWS RDS Postgres", fixed_monthly_cents: 5400, cents_per_gb: 12 },
    "neon": { label: "Neon Serverless Postgres", fixed_monthly_cents: 1900, cents_per_gb: 35 },
    "turso": { label: "Turso Edge SQLite", fixed_monthly_cents: 900, cents_per_gb: 25 },
  },
});

export function clampInt(value, min = 0, max = 1_000_000_000) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function formatCents(cents) {
  const safe = clampInt(cents, -1_000_000_000_000, 1_000_000_000_000);
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const dollars = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, "0");
  return `${sign}$${dollars.toLocaleString("en-US")}.${rem}`;
}

export function normalizeWorkload(raw) {
  return {
    serviceName: String(raw?.serviceName || "checkout-ai-prod").slice(0, 64),
    monthlyRequests: clampInt(raw?.monthlyRequests ?? 500_000, 0, 100_000_000),
    inputTokensPerReq: clampInt(raw?.inputTokensPerReq ?? 1200, 0, 200_000),
    outputTokensPerReq: clampInt(raw?.outputTokensPerReq ?? 400, 0, 50_000),
    egressGb: clampInt(raw?.egressGb ?? 800, 0, 1_000_000),
    dbStorageGb: clampInt(raw?.dbStorageGb ?? 120, 0, 100_000),
    monthlyBudgetCents: clampInt(raw?.monthlyBudgetCents ?? 100_000, 0, 1_000_000_000),
    llmProvider: String(raw?.llmProvider || "claude-sonnet"),
    egressProvider: String(raw?.egressProvider || "aws-ec2"),
    dbProvider: String(raw?.dbProvider || "aws-rds"),
  };
}

export function computeMonthlyBill(rawWorkload, rates = OFFLINE_FALLBACK_RATES, scaleMultiplier = 1) {
  const w = normalizeWorkload(rawWorkload);
  const mult = Math.max(1, clampInt(scaleMultiplier, 1, 100));

  const llm = rates.llm?.[w.llmProvider] || OFFLINE_FALLBACK_RATES.llm["gpt-4o-mini"];
  const egress = rates.egress?.[w.egressProvider] || OFFLINE_FALLBACK_RATES.egress["aws-ec2"];
  const db = rates.database?.[w.dbProvider] || OFFLINE_FALLBACK_RATES.database["aws-rds"];

  const scaledRequests = w.monthlyRequests * mult;
  const totalInputTokens = scaledRequests * w.inputTokensPerReq;
  const totalOutputTokens = scaledRequests * w.outputTokensPerReq;

  const llmInputCents = Math.round((totalInputTokens / 1_000_000) * (llm.input_cents_per_1m || 0));
  const llmOutputCents = Math.round((totalOutputTokens / 1_000_000) * (llm.output_cents_per_1m || 0));
  const llmFixedCents = llm.fixed_monthly_cents || 0;
  const llmTotalCents = llmInputCents + llmOutputCents + llmFixedCents;

  const scaledEgressGb = w.egressGb * mult;
  const billableEgressGb = Math.max(0, scaledEgressGb - (egress.free_gb || 0));
  const egressTotalCents = Math.round(billableEgressGb * (egress.cents_per_gb || 0)) + (egress.fixed_monthly_cents || 0);

  const scaledDbGb = Math.round(w.dbStorageGb * Math.max(1, Math.ceil(mult / 2)));
  const dbTotalCents = (db.fixed_monthly_cents || 0) + Math.round(scaledDbGb * (db.cents_per_gb || 0));

  const totalCents = llmTotalCents + egressTotalCents + dbTotalCents;
  const overBudgetCents = Math.max(0, totalCents - w.monthlyBudgetCents);

  return {
    scaleMultiplier: mult,
    llmLabel: llm.label,
    egressLabel: egress.label,
    dbLabel: db.label,
    llmTotalCents,
    egressTotalCents,
    dbTotalCents,
    totalCents,
    budgetCents: w.monthlyBudgetCents,
    withinBudget: totalCents <= w.monthlyBudgetCents,
    overBudgetCents,
    dominantDriver:
      llmTotalCents >= egressTotalCents && llmTotalCents >= dbTotalCents
        ? "LLM Tokens"
        : egressTotalCents >= dbTotalCents
          ? "Bandwidth Egress"
          : "Database Storage",
  };
}

export function simulateScaleCliffs(rawWorkload, rates = OFFLINE_FALLBACK_RATES) {
  return [1, 5, 10].map((m) => computeMonthlyBill(rawWorkload, rates, m));
}

export function compareStacks(rawWorkload, rates = OFFLINE_FALLBACK_RATES) {
  const current = computeMonthlyBill(rawWorkload, rates, 1);
  const optimizedWorkload = {
    ...normalizeWorkload(rawWorkload),
    llmProvider: "gpt-4o-mini",
    egressProvider: "cloudflare-r2",
    dbProvider: "turso",
  };
  const optimized = computeMonthlyBill(optimizedWorkload, rates, 1);
  const savingsCents = current.totalCents - optimized.totalCents;
  const savingsPct = current.totalCents > 0 ? Math.round((savingsCents / current.totalCents) * 1000) / 10 : 0;

  return {
    current,
    optimized,
    savingsCents,
    savingsPct,
  };
}
