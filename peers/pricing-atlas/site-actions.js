/**
 * Read-only site actions for the PricingAtlas federated peer.
 */

export async function websiteGetPublicRates(categories = ["llm", "egress", "database"]) {
  const resp = await fetch("./rates.json", { headers: { Accept: "application/json" } });
  if (!resp.ok) throw new Error(`Failed to fetch rates.json: HTTP ${resp.status}`);
  const all = await resp.json();
  const out = { schema_version: all.schema_version, publisher: all.publisher, currency: all.currency };
  for (const cat of categories) {
    if (all[cat]) out[cat] = all[cat];
  }
  return out;
}
