import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  PALETTES,
  PALETTE_MAP,
  getPalette,
  PRESETS,
  applyPreset,
  detectActivePreset,
} from "../src/presets.js";
import { normalise } from "../src/model.js";

const catalogue = JSON.parse(await readFile("data/catalogue.json", "utf8"));
const familySet = new Set(catalogue.families.map((f) => f.family));

test("every curated preset font exists in Google Fonts catalogue", () => {
  assert(PRESETS.length >= 5, "Should provide at least 5 curated presets");
  for (const preset of PRESETS) {
    assert(preset.id && preset.name && preset.shape);
    for (const slot of [
      "regular",
      "bold",
      "italic",
      "serif",
      "sansSerif",
      "monospace",
    ]) {
      const fam = preset.profile[slot]?.family;
      if (fam) {
        assert(
          familySet.has(fam),
          `Preset "${preset.id}" slot "${slot}" references missing family "${fam}"`,
        );
      }
    }
  }
});

test("applyPreset and detectActivePreset work cleanly", () => {
  const s = normalise();
  assert.equal(detectActivePreset(s), null);

  applyPreset(s, "editorial-expressive");
  assert.equal(s.regular.family, "Outfit");
  assert.equal(s.sansSerif.family, "Inter");
  assert.equal(s.serif.family, "Fraunces");
  assert.equal(s.monospace.family, "JetBrains Mono");
  assert.equal(s.monospaceEnabled, true);
  assert.equal(detectActivePreset(s), "editorial-expressive");

  applyPreset(s, "dyslexia-friendly");
  assert.equal(s.regular.family, "Lexend");
  assert.equal(s.sansSerif.family, "Atkinson Hyperlegible");
  assert.equal(s.typography.scale, 106);
  assert.equal(s.typography.lineHeight, 1.65);
  assert.equal(s.typography.letterSpacing, 0.03);
  assert.equal(detectActivePreset(s), "dyslexia-friendly");

  // Mutating regular family breaks preset match cleanly
  s.regular.family = "Roboto";
  assert.equal(detectActivePreset(s), null);
});

test("colour palettes cover required M3E themes with safe fallback", () => {
  assert.equal(PALETTES.length, 6);
  for (const id of ["rose", "mint", "violet", "ocean", "amber", "forest"]) {
    assert(PALETTE_MAP[id], `Palette "${id}" must exist`);
    assert.match(PALETTE_MAP[id].color, /^#[0-9A-Fa-f]{6}$/);
    assert.equal(PALETTE_MAP[id].swatches.length, 3);
  }
  assert.equal(getPalette("rose").id, "rose");
  assert.equal(getPalette("nonexistent").id, "violet");
});
