import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  normalise,
  buildExportCss,
  extractHostname,
  toggleSiteException,
  badgeStateForTab,
} from "../src/model.js";
import { CatalogueIndex, inspectFontEntry } from "../src/catalogue.js";

const catalogue = JSON.parse(await readFile("data/catalogue.json", "utf8"));
const index = new CatalogueIndex(catalogue.families);

test("buildExportCss generates @import, font-family, line-height, and letter-spacing rules", () => {
  const settings = normalise({
    regular: { family: "Inter", weight: 400 },
    bold: { family: "Space Grotesk", weight: 700 },
    italic: { family: "Lora", weight: 500 },
    monospaceEnabled: true,
    monospace: { family: "JetBrains Mono", weight: 400 },
    typography: { scale: 108, lineHeight: 1.65, letterSpacing: 0.02 },
  });

  const css = buildExportCss(settings);
  assert(
    css.startsWith('@import url("https://fonts.googleapis.com/css2?'),
    "Should start with Google Fonts @import",
  );
  assert(css.includes("family=Inter:wght@400"));
  assert(css.includes("family=Space+Grotesk:wght@700"));
  assert(css.includes("family=Lora:ital,wght@1,500"));
  assert(css.includes("family=JetBrains+Mono:wght@400"));
  assert(css.includes('font-family: "Inter", sans-serif;'));
  assert(css.includes("font-size: 108%;"));
  assert(css.includes("line-height: 1.65;"));
  assert(css.includes("letter-spacing: 0.02em;"));
  assert(css.includes('font-family: "Space Grotesk", sans-serif;'));
  assert(css.includes('font-family: "JetBrains Mono", monospace;'));
});

test("buildExportCss handles custom local fonts and neutral typography defaults", () => {
  const settings = normalise({
    regular: { family: "custom:abc-123", weight: 500 },
    bold: { family: "", weight: 700 },
    italic: { family: "", weight: 400 },
    monospaceEnabled: false,
    typography: { scale: 100, lineHeight: 0, letterSpacing: 0 },
  });

  const css = buildExportCss(settings, undefined, {
    resolveName: (id) => (id === "custom:abc-123" ? "Studio Sans" : id),
  });
  assert(css.includes('/* Custom local font: "Studio Sans" */'));
  assert(css.includes('font-family: "Studio Sans", sans-serif;'));
  assert(!css.includes("fonts.googleapis.com"));
  assert(!css.includes("line-height:"));
  assert(!css.includes("letter-spacing:"));
  assert(!css.includes("font-size:"));
});

test("inspectFontEntry detects variable fonts, weight counts, and ranges", () => {
  const inter = index.get("Inter");
  assert.equal(inter._meta.isVariable, true);
  assert.equal(inter._meta.weightCount, 9);
  assert.equal(inter._meta.rangeLabel, "100–900");
  assert.equal(inter._meta.hasItalic, true);
  assert(inter._meta.axes.includes("wght"));

  const abel = index.get("Abel");
  assert.equal(abel._meta.isVariable, false);
  assert.equal(abel._meta.weightCount, 1);
  assert.equal(abel._meta.rangeLabel, "400");

  const atkinson = index.get("Atkinson Hyperlegible");
  assert.equal(atkinson._meta.isVariable, false);
  assert.equal(atkinson._meta.weightCount, 2);
  assert.equal(atkinson._meta.rangeLabel, "400–700");

  const customVar = inspectFontEntry({
    id: "custom:outfit",
    family: "Outfit Custom",
    weight: "100 900",
    style: "normal",
  });
  assert.equal(customVar.isVariable, true);
  assert.equal(customVar.rangeLabel, "100–900");
  assert.equal(customVar.minWeight, 100);
  assert.equal(customVar.maxWeight, 900);

  const customStatic = inspectFontEntry({
    id: "custom:static",
    family: "Static Display",
    weight: "400",
    style: "normal",
  });
  assert.equal(customStatic.isVariable, false);
  assert.equal(customStatic.weightCount, 1);
});

test("toggleSiteException and badgeStateForTab manage keyboard shortcut toggles cleanly", () => {
  assert.equal(extractHostname("https://Docs.Example.com/guide"), "docs.example.com");
  assert.equal(extractHostname("chrome://extensions"), "");
  assert.equal(extractHostname("about:blank"), "");

  const settings = normalise({ enabled: true });

  // Active site -> toggle off
  assert.equal(badgeStateForTab(settings, "https://news.ycombinator.com").text, "ON");
  const offResult = toggleSiteException(settings, "news.ycombinator.com");
  assert.deepEqual(offResult, {
    changed: true,
    enabledForSite: false,
    host: "news.ycombinator.com",
  });
  assert(settings.exceptions.sites.includes("news.ycombinator.com"));
  assert.equal(badgeStateForTab(settings, "https://news.ycombinator.com").text, "OFF");

  // Paused site -> toggle back on
  const onResult = toggleSiteException(settings, "news.ycombinator.com");
  assert.deepEqual(onResult, {
    changed: true,
    enabledForSite: true,
    host: "news.ycombinator.com",
  });
  assert(!settings.exceptions.sites.includes("news.ycombinator.com"));
  assert.equal(badgeStateForTab(settings, "https://news.ycombinator.com").text, "ON");

  // Wildcard exception is also cleared when toggling back on
  settings.exceptions.sites.push("*.example.org");
  const wildcardToggle = toggleSiteException(settings, "sub.example.org");
  assert.equal(wildcardToggle.enabledForSite, true);
  assert.equal(settings.exceptions.sites.length, 0);

  // Protected / non-http pages have empty badge and no-op toggle
  assert.equal(badgeStateForTab(settings, "chrome://settings").text, "");
  assert.equal(toggleSiteException(settings, "").changed, false);

  // Global pause shows OFF badge
  settings.enabled = false;
  assert.equal(badgeStateForTab(settings, "https://example.com").text, "OFF");
});
