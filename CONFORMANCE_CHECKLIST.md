# Stage One Conformance & Submission Checklist (`MVP Profile 0.3`)

Use this checklist before publishing to GitHub Pages and submitting on Devpost (`cognizant-agenticweb.devpost.com`).

## A. Stage One — Open Agentic Web Conformance (Pass / Fail)

- [ ] **Publicly accessible HTTPS website** (GitHub Pages: `https://mustafa-09121992.github.io/cloudbillshield/`), free of charge, unrestricted through **January 18, 2027, 5:00 pm PT**.
- [ ] **Conforming `.json` agent network & manifest files** served with CORS enabled:
  - [ ] `agent-manifest.json` and `.well-known/agent-manifest.json`
  - [ ] `cloudbillshield.network.json` (data-only resolved agent graph)
  - [ ] `links.json` (`nsdeploy-link/v1` peer metadata)
  - [ ] `peers/pricing-atlas/agent-manifest.json`, `.well-known/agent-manifest.json`, and `pricing_atlas.network.json`
- [ ] **Browser `runtime/` file** (`runtime/orchestrator.js`) executes the agent network directly in a standard modern browser with zero server-side code.
- [ ] **Interactive user/agent interface** (`index.html`) lets visitors run workload analyses, chat with the agent network, and inspect tool/peer calls.
- [ ] **Pluggable LLM & BYOK interface** (`runtime/llm-router.js`) lets visitors configure their own provider/router (Mozilla Otari, OpenAI-compatible, or local Ollama) + API key (kept strictly in browser memory/session, never sent to host), **plus** a zero-key deterministic offline mode for instant judging.
- [ ] **Site & Peer Interaction:**
  - [ ] Agent network calls page-local deterministic actions (`site-actions.js`).
  - [ ] Agent network calls federated peer (`PricingAtlas`) only after explicit visitor consent and under `peer_policy.mode = "closed"`.
  - [ ] `sly_data` privacy boundary (`runtime/sly-egress-guard.js`) blocks private workload fields from ever leaving the browser tab.
  - [ ] Hub exports a callable capability (`linking.exports`) so other agentic websites can invoke it.

## B. Automated Verification (Before Deployment)

- [ ] `python3 tools/oaw_validate.py .` exits `0` (Hub conformance passed).
- [ ] `python3 tools/oaw_validate.py peers/pricing-atlas` exits `0` (Peer conformance passed).
- [ ] `python3 -m unittest discover -s tests -v` exits `0` (integer-cent math, 10× cliff solver, and `sly_data` egress guard verified).
- [ ] Workspace live preview (`present_view`) visually verified with zero external CDN requests and zero console errors.

## C. Devpost Submission Package (Due Jan 11, 2027, 11:00 AM EST)

- [ ] Public GitHub repo (`mustafa-09121992/cloudbillshield`) with green GitHub Actions CI.
- [ ] Live GitHub Pages URL verified in browser (Hub + Peer).
- [ ] Text description covering features, architecture, `sly_data` privacy boundary, testing instructions, and community-shared `tools/oaw_validate.py`.
- [ ] 2–4 clean screenshots of the live workbench, peer consent modal, and Privacy Audit Log.
- [ ] **YouTube demo video (< 2 minutes):** publicly visible, English narration, showing live browser execution (no unauthorized trademarks/copyrighted music).
