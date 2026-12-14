/**
 * llm-router.js — Pluggable browser inference router:
 *   1. Zero-key Deterministic Offline Mode (default — instant judging, $0 cost)
 *   2. Visitor BYOK OpenAI-compatible / Mozilla Otari / Local Ollama mode
 */

export class LlmRouter {
  constructor() {
    this.mode = "offline"; // "offline" | "byok"
    this.baseUrl = "https://api.otari.ai/api/v1";
    this.model = "gpt-4o-mini";
    this.apiKey = ""; // Kept strictly in tab memory — never persisted or sent to site host
  }

  configure({ mode, baseUrl, model, apiKey }) {
    this.mode = mode === "byok" ? "byok" : "offline";
    if (baseUrl) this.baseUrl = baseUrl.trim().replace(/\/+$/, "");
    if (model) this.model = model.trim();
    if (typeof apiKey === "string") this.apiKey = apiKey.trim();
  }

  /**
   * Optionally ask the visitor's BYOK LLM to narrate already-computed deterministic numbers.
   * Never sends raw private sly_data fields; falls back cleanly to offline narration on error.
   */
  async narrate({ userQuery, deterministicSummary, fallbackText }) {
    if (this.mode !== "byok") {
      return { text: fallbackText, providerUsed: "deterministic-offline", warning: null };
    }
    if (!this.apiKey && !this.baseUrl.includes("localhost") && !this.baseUrl.includes("127.0.0.1")) {
      return {
        text: fallbackText,
        providerUsed: "deterministic-offline",
        warning: "BYOK mode selected without an API key; fell back to Zero-Key Deterministic Mode.",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const headers = { "Content-Type": "application/json" };
      if (this.apiKey) headers["Authorization"] = `Bearer ${this.apiKey}`;
      const resp = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: this.model,
          temperature: 0,
          messages: [
            {
              role: "system",
              content:
                "You are CloudBillShield. Summarize ONLY the verified deterministic numbers provided below. Never invent or alter dollar figures.",
            },
            {
              role: "user",
              content: `Question: ${userQuery}\n\nVerified Deterministic Results:\n${JSON.stringify(deterministicSummary, null, 2)}`,
            },
          ],
        }),
      });
      if (!resp.ok) {
        return {
          text: fallbackText,
          providerUsed: "deterministic-offline",
          warning: `BYOK LLM returned HTTP ${resp.status}; fell back cleanly to Deterministic Offline Mode.`,
        };
      }
      const data = await resp.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim()) {
        return { text: content.trim(), providerUsed: `byok:${this.model}`, warning: null };
      }
      return {
        text: fallbackText,
        providerUsed: "deterministic-offline",
        warning: "BYOK LLM returned empty content; fell back to Deterministic Offline Mode.",
      };
    } catch (err) {
      return {
        text: fallbackText,
        providerUsed: "deterministic-offline",
        warning: `BYOK LLM request failed (${err?.name || "NetworkError"}); fell back to Deterministic Offline Mode.`,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
