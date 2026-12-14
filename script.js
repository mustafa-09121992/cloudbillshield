import { AgenticWebOrchestrator } from "./runtime/orchestrator.js";
import {
  OFFLINE_FALLBACK_RATES,
  compareStacks,
  computeMonthlyBill,
  formatCents,
  simulateScaleCliffs,
} from "./site-actions.js";

const $ = (id) => document.getElementById(id);

function readPrivateWorkload() {
  return {
    serviceName: $("service-name").value,
    monthlyRequests: Number($("monthly-reqs").value),
    inputTokensPerReq: Number($("in-tokens").value),
    outputTokensPerReq: Number($("out-tokens").value),
    egressGb: Number($("egress-gb").value),
    dbStorageGb: Number($("db-gb").value),
    monthlyBudgetCents: Math.round(Number($("budget-usd").value || 0) * 100),
    llmProvider: $("llm-provider").value,
    egressProvider: $("egress-provider").value,
    dbProvider: $("db-provider").value,
  };
}

let activeRates = OFFLINE_FALLBACK_RATES;
let orchestrator = null;

function renderDashboard() {
  const w = readPrivateWorkload();
  $("lbl-reqs").textContent = w.monthlyRequests.toLocaleString("en-US");
  $("lbl-in").textContent = w.inputTokensPerReq.toLocaleString("en-US");
  $("lbl-out").textContent = w.outputTokensPerReq.toLocaleString("en-US");
  $("lbl-egress").textContent = `${w.egressGb.toLocaleString("en-US")} GB`;
  $("lbl-db").textContent = `${w.dbStorageGb.toLocaleString("en-US")} GB`;

  const bill = computeMonthlyBill(w, activeRates, 1);
  const cmp = compareStacks(w, activeRates);
  const cliffs = simulateScaleCliffs(w, activeRates);

  $("kpi-total").textContent = formatCents(bill.totalCents);
  $("kpi-total").className = `val ${bill.withinBudget ? "ok" : "over"}`;
  $("kpi-budget-status").textContent = bill.withinBudget
    ? `Within ${formatCents(bill.budgetCents)} budget`
    : `Over budget by ${formatCents(bill.overBudgetCents)}`;

  $("kpi-llm").textContent = formatCents(bill.llmTotalCents);
  $("kpi-llm-lbl").textContent = bill.llmLabel;

  $("kpi-infra").textContent = formatCents(bill.egressTotalCents + bill.dbTotalCents);
  $("kpi-driver").textContent = `Top driver: ${bill.dominantDriver}`;

  $("kpi-savings").textContent = cmp.savingsCents > 0 ? formatCents(cmp.savingsCents) : "$0.00";
  $("kpi-savings-pct").textContent =
    cmp.savingsCents > 0 ? `${cmp.savingsPct}% savings (GPT-4o-mini + R2 + Turso)` : "Already at optimal tier";

  renderCliffSvg(cliffs);
}

function renderCliffSvg(cliffs) {
  const maxVal = Math.max(100, ...cliffs.map((c) => Math.max(c.totalCents, c.budgetCents)));
  const width = 760;
  const height = 148;
  const barMaxW = 470;
  const rows = cliffs
    .map((c, idx) => {
      const y = 26 + idx * 40;
      const llmW = Math.round((c.llmTotalCents / maxVal) * barMaxW);
      const egrW = Math.round((c.egressTotalCents / maxVal) * barMaxW);
      const dbW = Math.max(2, Math.round((c.dbTotalCents / maxVal) * barMaxW));
      const colorBadge = c.withinBudget ? "#10b981" : "#ef4444";
      return `
        <text x="12" y="${y + 15}" fill="#e2e8f0" font-size="13" font-family="ui-monospace,monospace" font-weight="700">${c.scaleMultiplier}× Traffic</text>
        <rect x="118" y="${y}" width="${llmW}" height="20" rx="3" fill="#38bdf8"/>
        <rect x="${118 + llmW}" y="${y}" width="${egrW}" height="20" fill="#f59e0b"/>
        <rect x="${118 + llmW + egrW}" y="${y}" width="${dbW}" height="20" rx="3" fill="#a855f7"/>
        <text x="605" y="${y + 15}" fill="${colorBadge}" font-size="13" font-family="ui-monospace,monospace" font-weight="700">${formatCents(c.totalCents)}/mo</text>
      `;
    })
    .join("");

  const budgetX = 118 + Math.min(barMaxW, Math.round((cliffs[0].budgetCents / maxVal) * barMaxW));
  $("cliff-chart").innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" rx="8" fill="#0b1120"/>
      ${rows}
      <line x1="${budgetX}" y1="14" x2="${budgetX}" y2="132" stroke="#f43f5e" stroke-dasharray="4 3" stroke-width="1.5"/>
      <text x="${Math.min(width - 140, budgetX + 6)}" y="14" fill="#fda4af" font-size="11" font-family="ui-monospace,monospace">Budget ${formatCents(cliffs[0].budgetCents)}</text>
      <text x="12" y="142" fill="#94a3b8" font-size="11" font-family="ui-monospace,monospace">■ Cyan: LLM Tokens   ■ Amber: Bandwidth Egress   ■ Purple: Database</text>
    </svg>
  `;
}

function appendChat(role, meta, text) {
  const log = $("chat-log");
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.innerHTML = `<div class="meta"></div><div class="body"></div>`;
  div.querySelector(".meta").textContent = meta;
  div.querySelector(".body").textContent = text;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function renderAuditLog(entries) {
  const el = $("audit-log");
  if (!entries || !entries.length) return;
  el.innerHTML = entries
    .slice()
    .reverse()
    .map((e) => {
      const cls = e.status === "BLOCKED_AND_STRIPPED" || e.status === "CLEAN_ALLOWED" ? "tag-blocked" : "tag-warn";
      const stripped = e.strippedKeys?.length ? ` · stripped=[${e.strippedKeys.join(",")}]` : "";
      const payload = e.outboundPayload ? ` · sent=${JSON.stringify(e.outboundPayload)}` : ` · ${e.detail || ""}`;
      return `<div class="audit-item"><span class="${cls}">[${e.status}]</span> ${e.target}${stripped}${payload}</div>`;
    })
    .join("");
}

function requestPeerConsentUI(info) {
  return new Promise((resolve) => {
    const modal = $("consent-modal");
    $("consent-payload").textContent = JSON.stringify(info.requestedPayload, null, 2);
    modal.classList.add("open");

    const cleanup = (approved) => {
      modal.classList.remove("open");
      $("consent-approve").onclick = null;
      $("consent-decline").onclick = null;
      const badge = $("peer-status-badge");
      if (approved) {
        badge.textContent = "Peer: PricingAtlas Approved";
        badge.className = "badge";
      } else {
        badge.textContent = "Peer: Declined (Offline Fallback)";
        badge.className = "badge warn";
      }
      resolve(approved);
    };

    $("consent-approve").onclick = () => cleanup(true);
    $("consent-decline").onclick = () => cleanup(false);
  });
}

async function handleQuery(queryText) {
  appendChat("user", "visitor", queryText);
  try {
    const res = await orchestrator.runQuery(queryText);
    if (orchestrator.cachedRates) {
      activeRates = orchestrator.cachedRates;
      renderDashboard();
    }
    const meta = `cloudbill_architect · ${res.providerUsed} · ${res.rateSource} · ${res.trace.length}/${orchestrator.maxSteps} steps`;
    const body = res.warning ? `${res.answer}\n\n[Note] ${res.warning}` : res.answer;
    appendChat("agent", meta, body);
    renderAuditLog(res.auditLog);
  } catch (err) {
    appendChat("agent", "cloudbill_architect · error", `Execution halted safely: ${err?.message || err}`);
  }
}

async function init() {
  let manifest = { allowed_peers: ["./peers/pricing-atlas"], peer_policy: { mode: "closed" } };
  let network = { max_steps: 8 };
  try {
    const [mResp, nResp] = await Promise.all([
      fetch("./agent-manifest.json"),
      fetch("./cloudbillshield.network.json"),
    ]);
    if (mResp.ok) manifest = await mResp.json();
    if (nResp.ok) network = await nResp.json();
  } catch {
    // Runs cleanly even if opened via file:// or restricted preview
  }

  orchestrator = new AgenticWebOrchestrator({
    manifest,
    network,
    getPrivateWorkload: readPrivateWorkload,
    requestPeerConsent: requestPeerConsentUI,
  });

  for (const id of [
    "service-name",
    "monthly-reqs",
    "in-tokens",
    "out-tokens",
    "egress-gb",
    "db-gb",
    "budget-usd",
    "llm-provider",
    "egress-provider",
    "db-provider",
  ]) {
    $(id).addEventListener("input", renderDashboard);
    $(id).addEventListener("change", renderDashboard);
  }

  $("chat-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const q = $("chat-input").value.trim();
    if (!q) return;
    $("chat-input").value = "";
    await handleQuery(q);
  });

  for (const chip of document.querySelectorAll("#sample-chips .chip")) {
    chip.addEventListener("click", () => handleQuery(chip.dataset.q));
  }

  // BYOK LLM Settings modal
  $("open-byok-btn").addEventListener("click", () => $("byok-modal").classList.add("open"));
  $("byok-close").addEventListener("click", () => $("byok-modal").classList.remove("open"));
  $("byok-save").addEventListener("click", () => {
    const mode = $("byok-mode").value;
    const baseUrl = $("byok-url").value;
    const model = $("byok-model").value;
    const apiKey = $("byok-key").value;
    orchestrator.llm.configure({ mode, baseUrl, model, apiKey });
    $("llm-mode-badge").textContent = mode === "byok" ? `LLM: BYOK (${model})` : "LLM: Zero-Key Offline";
    $("byok-modal").classList.remove("open");
  });

  renderDashboard();
}

init();
