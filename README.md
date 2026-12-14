# CloudBillShield × PricingAtlas

**Privacy-first Cloud & AI Token Cost-Architecture Workbench** built on the **Open Agentic Web (`MVP Profile 0.3`)** — 100% browser-run, zero backend server, zero host LLM bill.

## Live Architecture (Two Interconnected Open Agentic Websites)

1. **Hub — `CloudBillShield`** (`/`):
   - Keeps proprietary workload telemetry (`serviceName`, traffic volume, token counts, egress GB, DB GB, monthly budget) strictly inside the browser's `sly_data` vault (`allow.to_downstream.sly_data: false`).
   - Runs a browser-side multi-agent orchestrator (`cloudbill_architect` → `workload_profiler`, `cost_calculator`, `egress_auditor`) bounded by `max_steps: 8`.
   - Performs all billing, 1×/5×/10× traffic-cliff, and stack-optimization arithmetic in deterministic integer-cent `site-actions.js` code — zero LLM arithmetic hallucinations.
   - Supports **Zero-Key Deterministic Offline Mode** (works instantly in 1 click) **and** **Visitor BYOK LLM Settings** (Mozilla Otari, OpenAI-compatible, or local Ollama).
2. **Federated Public Peer — `PricingAtlas`** (`/peers/pricing-atlas/`):
   - Independent read-only Open Agentic Website publishing cited 2026 provider rate schedules (OpenAI, Anthropic, AWS, Cloudflare R2, Fly.io, Neon, Turso).
   - Contacted only after explicit visitor consent under `peer_policy.mode = "closed"`, with `sly-egress-guard.js` stripping and auditing every outbound payload.

## Community-Shared Conformance Validator (`tools/oaw_validate.py`)

Zero-dependency Python 3.10+ validator any Open Agentic Web builder can run on their own site:

```bash
python3 tools/oaw_validate.py .
python3 tools/oaw_validate.py peers/pricing-atlas
```

## Testing Locally

```bash
python3 -m unittest discover -s tests -v
python3 -m http.server 8080
# Open http://127.0.0.1:8080/
```

## License

MIT — see [`LICENSE`](./LICENSE).
