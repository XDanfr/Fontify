import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { CatalogueIndex, sliceWindow } from "../src/catalogue.js";

const catalogue = JSON.parse(await readFile("data/catalogue.json", "utf8"));
const index = new CatalogueIndex(catalogue.families);

test("CatalogueIndex loads full Google Fonts catalogue and supports O(1) lookup", () => {
  assert(index.size >= 1500, `Expected >= 1500 fonts, got ${index.size}`);
  const inter = index.get("Inter");
  assert.equal(inter.family, "Inter");
  assert.equal(inter._categorySlug, "sans-serif");
  assert(index.weightsFor("Inter").includes(400));
  assert(index.weightsFor("Inter").includes(700));
  // Unknown family falls back to full 100..900 weight list
  assert.equal(index.weightsFor("Unknown Custom Font").length, 9);
});

test("search ranks exact, prefix, word-start, then substring matches", () => {
  const results = index.search({ query: "inter" });
  assert(results.length > 0);
  assert.equal(results[0].family, "Inter");
  // Next results should be prefix matches starting with "inter"
  assert(results[1]._lower.startsWith("inter"));

  const mono = index.search({ query: "mono", category: "monospace" });
  assert(mono.length > 5);
  assert(mono.every((f) => f._categorySlug === "monospace"));
});

test("category filtering handles favourites, recent, custom, and standard categories", () => {
  const custom = [{ id: "custom:abc", family: "My Studio Sans" }];
  const favourites = ["Lora", "custom:abc", "JetBrains Mono"];
  const recent = ["Fraunces", "custom:abc", "Inter"];

  const favResults = index.search({
    category: "favourites",
    favourites,
    custom,
  });
  assert.deepEqual(
    favResults.map((f) => f.id).sort(),
    ["JetBrains Mono", "Lora", "custom:abc"],
  );

  // Recent preserves recency order
  const recentResults = index.search({
    category: "recent",
    recent,
    custom,
  });
  assert.deepEqual(
    recentResults.map((f) => f.id),
    ["Fraunces", "custom:abc", "Inter"],
  );

  const customOnly = index.search({ category: "custom", custom });
  assert.equal(customOnly.length, 1);
  assert.equal(customOnly[0].family, "My Studio Sans");

  for (const cat of [
    "sans-serif",
    "serif",
    "display",
    "handwriting",
    "monospace",
  ]) {
    const items = index.search({ category: cat });
    assert(items.length > 10, `Category ${cat} should have fonts`);
    assert(items.every((f) => f._categorySlug === cat));
  }
});

test("sliceWindow chunks results cleanly for incremental rendering", () => {
  const all = index.search({ category: "all" });
  const first = sliceWindow(all, 60, 0);
  assert.equal(first.items.length, 60);
  assert.equal(first.total, all.length);
  assert.equal(first.hasMore, true);
  assert.equal(first.remaining, all.length - 60);

  const exactEnd = sliceWindow(all.slice(0, 50), 60, 0);
  assert.equal(exactEnd.items.length, 50);
  assert.equal(exactEnd.hasMore, false);
  assert.equal(exactEnd.remaining, 0);
});
