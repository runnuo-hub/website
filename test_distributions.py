"""Check the public recipe links against the registry checkout."""

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REGISTRY = ROOT.parent / "registry" / "distributions.toml"


class DistributionTests(unittest.TestCase):
    def setUp(self):
        index = json.loads((ROOT / "distributions.json").read_bytes())
        self.assertEqual(index["schema"], 1)
        self.packages = index["packages"]

    def test_repository_names(self):
        self.assertEqual(self.packages["commandcode-goat"], "io.github.runnuo.CommandCodeGoat")
        self.assertEqual(len(self.packages), len({name.lower() for name in self.packages.values()}))
        for name in self.packages.values():
            self.assertRegex(name, r"^io\.github\.runnuo\.[A-Z][A-Za-z0-9]{0,82}\Z")

    @unittest.skipUnless(REGISTRY.is_file(), "Requires a sibling registry checkout")
    def test_registry_matches(self):
        import tomllib

        with REGISTRY.open("rb") as source:
            records = tomllib.load(source)["packages"]
        self.assertEqual(self.packages, {key: entry["id"] for key, entry in records.items()})
