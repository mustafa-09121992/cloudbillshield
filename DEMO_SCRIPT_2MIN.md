# 2-Minute YouTube Demo Script — CloudBillShield × PricingAtlas

**Target Runtime:** `1:45` (strictly under the 2:00 judging cutoff)
**Audio:** Clear English voiceover, no background music (avoids any copyright issues)
**Browser View:** Live GitHub Pages URL (`https://mustafa-09121992.github.io/cloudbillshield/`)

---

## [0:00 – 0:18] Hook & Problem
- **Visual:** Open `CloudBillShield` live in Chrome. Show the clean dark-mode workbench with private workload sliders (`Internal Service: checkout-ai-prod`, `500K req/mo`, `1,200 in / 400 out tokens`, `250 GB egress`, `$1,000/mo budget`).
- **Voiceover:** *"Engineering teams get burned by surprise cloud egress and LLM token bills every month — but you can't paste proprietary traffic and budget numbers into a third-party SaaS calculator, and you can't trust an LLM to do billing math without hallucinating. That's why I built CloudBillShield and PricingAtlas on the Open Agentic Web."*

## [0:18 – 0:45] Spec Conformance & Federated Peer Consent
- **Visual:** Briefly flash `agent-manifest.json` and `cloudbillshield.network.json` in a second tab, then return to the app and click **"Compare Stacks (1× / 5× / 10×)"**. The **Peer Consent Modal** pops up asking permission to contact `PricingAtlas` (showing: *Public rate keys only · `sly_data` blocked*). Click **Approve Peer**.
- **Voiceover:** *"CloudBillShield is a conforming MVP Profile 0.3 Open Agentic Website running 100% in your browser — zero backend server. When I ask the agent to price my stack, it requests explicit consent before contacting a second independent agentic site, PricingAtlas, which publishes cited public AWS, Cloudflare, OpenAI, Anthropic, and Neon rate cards."*

## [0:45 – 1:12] Privacy Proof (`sly_data`) & Deterministic Integer-Cent Math
- **Visual:** Point to the **Live Privacy & Trust Inspector** showing `OUTBOUND -> PricingAtlas: {categories: ["llm","egress","db"]} | sly_data_stripped: true`, then highlight the **1× / 5× / 10× Traffic-Cliff Chart** showing AWS egress + frontier model blowing past the `$1,000` budget at 5× while Cloudflare R2 (`$0` egress) + `gpt-4o-mini` saves **68%**.
- **Voiceover:** *"Notice the Privacy Audit Log: our `sly-egress-guard` guarantees your private service name, traffic, and budget stay locked inside the browser tab. All billing math runs in deterministic integer-cent site actions — zero LLM arithmetic hallucinations — instantly exposing the 5× egress cliff and showing a 68% cheaper stack."*

## [1:12 – 1:32] Visitor BYOK LLM & Community Validator Tool
- **Visual:** Open the **LLM Settings (BYOK)** drawer showing **Zero-Key Offline Mode** alongside **Mozilla Otari / OpenAI-compatible / Ollama** configuration, then briefly show a terminal running `python3 tools/oaw_validate.py .` passing `PASS: MVP Profile 0.3 conformant`.
- **Voiceover:** *"It works out of the box with zero API keys for instant testing, or visitors can plug in their own Mozilla Otari, OpenAI, or local Ollama key so the site host never pays for inference. I also built and open-sourced `oaw_validate.py`, a zero-dependency conformance validator any hackathon team can run on their own agentic site."*

## [1:32 – 1:45] Closing
- **Visual:** Show the live GitHub Pages URL and GitHub repo URL on screen.
- **Voiceover:** *"CloudBillShield and PricingAtlas are live on GitHub Pages, 100% open source under MIT, and ready to test right in your browser. Thanks for watching!"*
