# Spec Alignment & Failure-Mode Fallback Plan (`MVP Profile 0.3`)

Verified directly against `cognizant-ai-labs/agentic-web` (`docs/worldwide_agentic_web_mvp_spec.md` and `examples/marrow_point_pizza_agentified`).

---

## 1. Exact Schema Alignment

### A. `agent-manifest.json` & `.well-known/agent-manifest.json`
| Official Field | CloudBillShield Hub Value | PricingAtlas Peer Value |
|---|---|---|
| `brand` | `"CloudBillShield — Private Cloud & AI Cost Workbench"` | `"PricingAtlas — Open Public Cloud & LLM Rate Card"` |
| `networks[0].name` | `"cloudbillshield"` | `"pricing_atlas"` |
| `networks[0].front_man` | `"cloudbill_architect"` | `"pricing_librarian"` |
| `networks[0].hocon` | `"./cloudbillshield.network.json"` | `"./pricing_atlas.network.json"` |
| `networks[0].sample_queries` | 5 realistic one-click cost/scale/privacy queries | 4 public rate-lookup queries |
| `llm_router` | `{"base_url": "https://api.otari.ai/api/v1", "mock": true, "byok_router": "https://api.otari.ai/api/v1"}` | Same (read-only static bundle) |
| `allowed_peers` | Explicit same-origin & GitHub Pages peer URL for `PricingAtlas` | `[]` (leaf publisher) |
| `peer_policy` | `{"mode": "closed", "deny_origins": [], "note": "Calls only PricingAtlas after explicit visitor consent; never forwards sly_data."}` | `{"mode": "closed", "deny_origins": []}` |
| `linking` | `{"protocol": "nsdeploy-link/v1", "exports": [{"network": "cloudbillshield", "front_man": "cloudbill_architect", ...}]}` | `{"protocol": "nsdeploy-link/v1", "exports": [{"network": "pricing_atlas", "front_man": "pricing_librarian", ...}]}` |

### B. `*.network.json` (Neuro SAN Data-Only Graph)
Matches `little_oven_pizza.network.json` top-level structure:
- `metadata` (`description`, `tags`, `version`)
- `llm_config` (`model_name`, `temperature: 0`)
- `max_steps` (`8` — hard execution cap preventing runaway loops)
- `link_labels` (`{"pricing_atlas": "PricingAtlas Public Rate Card"}`)
- `commondefs` (`replacement_strings` for grounding & privacy rules)
- `tools` (array with `front_man` at index `0`, sub-agents `workload_profiler`, `cost_calculator`, `egress_auditor`, and page-local `website_*` actions: `website_read_private_workload`, `website_compute_monthly_bill`, `website_simulate_scale_cliffs`, `website_compare_stacks`, plus `allow.to_downstream.sly_data: false`)

---

## 2. Failure-Mode & Fallback Matrix

| Failure Mode | Trigger | Fail-Closed Behavior & User Experience |
|---|---|---|
| **1. Visitor Denies Peer Consent** | Visitor clicks *"Decline"* on the `PricingAtlas` peer consent modal | Hub **never** fetches peer URL; logs `PEER_CONSENT_DENIED` in Privacy Audit Log; falls back cleanly to built-in offline reference rates clearly labeled *"Offline Fallback Rates (Peer Not Contacted)"*. |
| **2. Peer Unreachable / CORS / 404** | Network offline, peer origin blocked, or `rates.json` fails schema check | Runtime catches fetch/JSON error, logs `PEER_FETCH_FALLBACK` with HTTP/error reason, and falls back to verified embedded snapshot with a visible warning banner (never crashes or emits `NaN`). |
| **3. `sly_data` Egress Violation Attempt** | Any outbound peer payload or external LLM request contains private keys (`serviceName`, `monthlyBudgetCents`, `internalNotes`, or `sly_data` object) | `runtime/sly-egress-guard.js` **blocks and strips** the payload before dispatch, records a `BLOCKED_EGRESS` audit event, and enforces `allow.to_downstream.sly_data: false`. |
| **4. Visitor BYOK LLM Error (401 / 429 / Timeout / Invalid Key)** | Bad API key, rate-limited provider, or unreachable local Ollama | Catches error cleanly without losing chat state, displays exact status (`401 Unauthorized` / `429 Rate Limited` / `Timeout`), and automatically falls back to **Deterministic Offline Mode** so the workbench remains 100% usable. |
| **5. Runaway Agent Loop (`max_steps`)** | Cyclic delegation or repeated tool calls exceeding `max_steps: 8` | Orchestrator halts immediately at step 8, returns partial deterministic results + `STEP_LIMIT_REACHED` diagnostic. |
| **6. Malformed / Extreme Workload Inputs** | Negative numbers, `NaN`, `Infinity`, or absurd values (`> 1e12`) in sliders/inputs | `site-actions.js` clamps and validates all inputs into safe non-negative integers before integer-cent arithmetic (`Math.round`), guaranteeing exact cent formatting and zero `NaN` outputs. |
