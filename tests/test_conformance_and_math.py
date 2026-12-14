from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from oaw_validate import validate_site


class TestOpenAgenticWebConformance(unittest.TestCase):
    def test_hub_conforms_to_mvp_profile_03(self) -> None:
        ok, errors, _checks = validate_site(ROOT)
        self.assertTrue(ok, f"Hub conformance failed: {errors}")

    def test_pricing_atlas_peer_conforms_to_mvp_profile_03(self) -> None:
        ok, errors, _checks = validate_site(ROOT / "peers" / "pricing-atlas")
        self.assertTrue(ok, f"Peer conformance failed: {errors}")

    def test_hub_enforces_closed_peer_policy_and_sly_data_block(self) -> None:
        manifest = json.loads((ROOT / "agent-manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["peer_policy"]["mode"], "closed")
        self.assertTrue(len(manifest["allowed_peers"]) >= 1)

        net = json.loads((ROOT / "cloudbillshield.network.json").read_text(encoding="utf-8"))
        front = net["tools"][0]
        self.assertEqual(front["name"], "cloudbill_architect")
        self.assertIs(front["allow"]["to_downstream"]["sly_data"], False)

    def test_rates_json_uses_non_negative_integer_cents(self) -> None:
        rates = json.loads((ROOT / "peers" / "pricing-atlas" / "rates.json").read_text(encoding="utf-8"))
        for group in ("llm", "egress", "database"):
            self.assertIn(group, rates)
            for name, entry in rates[group].items():
                for k, v in entry.items():
                    if k.endswith("_cents") or k.endswith("_cents_per_1m") or k.endswith("_cents_per_gb"):
                        self.assertIsInstance(v, int, f"{group}.{name}.{k} must be int")
                        self.assertGreaterEqual(v, 0)


if __name__ == "__main__":
    unittest.main()
