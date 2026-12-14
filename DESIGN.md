# Design Blueprint — CloudBillShield × PricingAtlas

**Open Agentic Web Challenge Submission (`MVP Profile 0.3`)**
*Privacy-first Cloud & AI Token Cost-Architecture Workbench with a Federated Public Pricing Peer*

---

## 1. Problem Statement & Why the Open Agentic Web Is Required

Engineering teams and indie founders routinely get blindsided by cloud egress fees, LLM token spikes, and database storage tiers when scaling from prototype to 10× traffic. Existing cost calculators fail for three structural reasons:

1. **Proprietary workload telemetry cannot leave the browser:** Internal service names, daily active users, token-per-request profiles, and monthly budget ceilings are confidential business metrics that teams refuse to paste into third-party SaaS calculators.
2. **Provider pricing belongs to independent public publishers:** Cloud compute, bandwidth egress, serverless Postgres, and frontier LLM token rates change frequently and should live on verifiable, cited, read-only public agentic sites that any tool or agent can compose.
3. **LLMs must never hallucinate billing arithmetic:** Models are great at orchestrating scenarios and explaining trade-offs, while **deterministic integer-cent browser code** must compute exact monthly bills, 10× traffic cliffs, and provider-switch savings.

**CloudBillShield × PricingAtlas** solves all three using two interconnected Open Agentic Websites running **100% in the visitor's browser** (zero backend server, zero host LLM bill, static HTTPS + CORS on GitHub Pages):

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  VISITOR'S BROWSER (Tab-Scoped Execution — Zero Backend Server)         │
│                                                                         │
│  ┌───────────────────────────────────┐    Consent + CORS (Read-Only)    │
│  │  Hub: CloudBillShield             │ ───────────────────────────────▶ │
│  │  • agent-manifest.json            │                                  │
│  │  • cloudbillshield.network.json   │    ┌──────────────────────────┐  │
│  │  • links.json (peer_policy:closed)│ ◀─ │ Peer: PricingAtlas       │  │
│  │  • runtime/orchestrator.js        │    │ • agent-manifest.json    │  │
│  │  • site-actions.js (int-cent math)│    │ • pricing_atlas.net.json │  │
│  │  • sly_data Privacy Vault         │    │ • cited public rate card │  │
│  │    (allow.to_downstream: false)   │    └──────────────────────────┘  │
│  └───────────────────────────────────┘                                  │
│             │                                                           │
│             ▼                                                           │
│  Pluggable Inference:                                                   │
│   1. Zero-Key Deterministic Offline Mode (works instantly for judges)   │
│   2. Visitor BYOK LLM (Mozilla Otari / OpenAI-compatible / Ollama)      │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Two-Site Federated Architecture

### Site A — Main Hub: `CloudBillShield` (`/`)
- **Front Agent:** `cloudbill_architect`
- **Sub-Agents in `cloudbillshield.network.json`:**
  1. `workload_profiler` — Reads private workload inputs strictly from the in-browser `sly_data` vault (service name, monthly requests, avg input/output tokens, GB egress, DB storage GB, monthly budget cap).
  2. `cost_calculator` — Calls deterministic `site-actions.js` integer-cent math (`computeMonthlyBill`, `simulateScaleCliffs`, `compareProviderStacks`) using public rates fetched from the consented peer.
  3. `egress_auditor` — Enforces the `sly_data` privacy boundary (`allow.to_downstream.sly_data: false`) and logs every outbound peer call in the live **Privacy & Trust Inspector** so visitors can verify zero private fields ever cross origins.
- **Public Exports (`linking.exports`):** Exposes a read-only `estimate_anonymous_stack` capability so external agentic websites can also call `CloudBillShield`.

### Site B — Federated Public Peer: `PricingAtlas` (`/peers/pricing-atlas/`)
- **Front Agent:** `pricing_librarian`
- **Purpose:** Independent, read-only public Open Agentic Website publishing structured, cited 2026 pricing schedules across:
  - **LLM Inference:** OpenAI (`gpt-4o-mini`, `gpt-4.1`), Anthropic (`claude-sonnet`), local/open-weight GPU hosting
  - **Bandwidth & Compute:** AWS CloudFront/EC2 egress, Cloudflare R2/Workers (`$0` egress), Fly.io
  - **Databases:** Neon Serverless Postgres, AWS RDS, Turso/SQLite
- **Trust Boundary:** `CloudBillShield` lists `PricingAtlas` in `allowed_peers` under `peer_policy.mode = "closed"`. Before the first cross-origin/peer fetch, the UI prompts the visitor for **explicit consent** showing exactly what is requested (public rate-card keys only — zero `sly_data`).

---

## 3. Repository & Static Bundle Layout

```text
cloudbillshield/
├── DESIGN.md                              # This architecture blueprint
├── CONFORMANCE_CHECKLIST.md               # Stage One Pass/Fail verification matrix
├── README.md                              # Overview, live URLs, testing & BYOK guide
├── LICENSE                                # MIT License
├── index.html                             # CloudBillShield Product Workbench + Agent UI
├── styles.css                             # Clean dark-mode responsive UI (zero external CDNs)
├── script.js                              # UI bindings, interactive sliders, chat & privacy log
├── site-actions.js                        # Deterministic integer-cent billing & 10x cliff solver
├── agent-manifest.json                    # MVP Profile 0.3 Hub manifest
├── .well-known/
│   └── agent-manifest.json                # Standard discovery mirror
├── cloudbillshield.network.json           # Resolved data-only multi-agent network graph
├── links.json                             # Peer-link metadata (`nsdeploy-link/v1`)
├── runtime/
│   ├── orchestrator.js                    # Browser multi-agent runtime + peer consent loader
│   ├── sly-egress-guard.js                # Enforces `sly_data` non-egress & audit logging
│   └── llm-router.js                      # Zero-key offline mode + Visitor BYOK (Otari/OpenAI/Ollama)
├── peers/
│   └── pricing-atlas/
│       ├── index.html                     # Standalone human- & agent-readable PricingAtlas page
│       ├── agent-manifest.json            # Peer MVP Profile 0.3 manifest
│       ├── .well-known/
│       │   └── agent-manifest.json
│       ├── pricing_atlas.network.json     # Peer resolved agent network graph
│       ├── links.json
│       ├── rates.json                     # Cited public provider rate schedules
│       └── site-actions.js                # Read-only peer rate lookup actions
├── tools/
│   └── oaw_validate.py                    # Community-shared Open Agentic Web conformance validator CLI
├── tests/
│   └── test_conformance_and_math.py       # Automated spec conformance, privacy-guard & billing tests
└── .github/
    └── workflows/
        └── ci.yml                         # Runs conformance validator + unit tests on every push
```

---

## 4. Mapping to Stage Two Judging Criteria

| Judging Criterion (25% each) | How CloudBillShield × PricingAtlas Scores High |
|---|---|
| **1. Technological Implementation** | Strict MVP Profile 0.3 conformance (`agent-manifest.json`, `.well-known/`, `*.network.json`, `links.json`, `peer_policy: closed`), real multi-agent browser runtime, `sly_data` egress guard, consent-gated peer linking, and pluggable BYOK inference (Otari / OpenAI / Ollama) + zero-key offline mode. |
| **2. Design** | Full product workbench (workload sliders, live cost breakdown table, 1× / 5× / 10× traffic-cliff SVG chart, interactive agent chat, peer consent dialog, and live Privacy Audit Log) — not a bare chat box. |
| **3. Potential Impact** | Solves a universal, painful engineering problem (cloud & AI token bill surprises) AND contributes **`tools/oaw_validate.py`** — a zero-dependency open-source **MVP Profile 0.3 Conformance Validator** any hackathon team can run against their own site. |
| **4. Quality of the Idea** | Non-obvious use of the Open Agentic Web: separates **private workload secrets** (browser `sly_data`) from **public verifiable pricing schedules** (federated peer) and **deterministic integer-cent math** (browser actions) so no single SaaS sees your architecture and no LLM hallucinates your bill. |

---

## 5. Community-Shared Tool (`tools/oaw_validate.py`)

To strengthen **Potential Impact**, we will also ship a standalone zero-dependency Python CLI (`tools/oaw_validate.py`) that validates any local folder or live HTTPS URL against MVP Profile 0.3:
- Checks `agent-manifest.json` & `.well-known/agent-manifest.json` presence and required keys (`brand`, `networks`, `front_man`, `hocon`, `peer_policy`, `linking`).
- Verifies referenced `*.network.json` and `links.json` parse cleanly and resolve all declared agents/tools.
- Verifies no hardcoded API keys or secrets appear in published static files.
