import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalise,
  normaliseTypography,
  resolveTypography,
  buildTypographyCss,
  recordRecentFont,
  exportBackupPayload,
  migrateBackupPayload,
} from "../src/model.js";
import { syncTypographyStyle, clearTypographyStyle } from "../src/css-injector.js";

test("typography fine-tuning normalisation clamps and rounds values", () => {
  assert.deepEqual(normaliseTypography(), {
    scale: 100,
    lineHeight: 0,
    letterSpacing: 0,
  });
  assert.deepEqual(
    normaliseTypography({ scale: 250, lineHeight: 3.9, letterSpacing: 0.5 }),
    { scale: 140, lineHeight: 2.4, letterSpacing: 0.15 },
  );
  assert.deepEqual(
    normaliseTypography({ scale: 40, lineHeight: 0.4, letterSpacing: -0.9 }),
    { scale: 80, lineHeight: 1.0, letterSpacing: -0.05 },
  );
  assert.deepEqual(
    normaliseTypography({ scale: 108.4, lineHeight: 1.62, letterSpacing: 0.024 }),
    { scale: 108, lineHeight: 1.6, letterSpacing: 0.025 },
  );
});

test("resolveTypography merges global and per-site profiles with wildcard support", () => {
  const s = normalise({
    typography: { scale: 104, lineHeight: 1.5, letterSpacing: 0.01 },
    siteProfiles: {
      "docs.example.com": {
        enabled: true,
        scale: 112,
        lineHeight: 1.8,
        letterSpacing: 0.02,
      },
      "*.news.org": {
        enabled: true,
        scale: 108,
        lineHeight: 1.7,
        letterSpacing: 0,
      },
      "paused.dev": {
        enabled: false,
        scale: 130,
        lineHeight: 2.0,
        letterSpacing: 0.05,
      },
    },
  });

  assert.deepEqual(resolveTypography(s, "docs.example.com"), {
    scale: 112,
    lineHeight: 1.8,
    letterSpacing: 0.02,
  });
  assert.deepEqual(resolveTypography(s, "world.news.org"), {
    scale: 108,
    lineHeight: 1.7,
    letterSpacing: 0,
  });
  // Disabled site profile falls back to global typography
  assert.deepEqual(resolveTypography(s, "paused.dev"), {
    scale: 104,
    lineHeight: 1.5,
    letterSpacing: 0.01,
  });
  // Unmatched site falls back to global typography
  assert.deepEqual(resolveTypography(s, "other.com"), {
    scale: 104,
    lineHeight: 1.5,
    letterSpacing: 0.01,
  });
});

test("buildTypographyCss returns empty string for neutral defaults and scoped CSS otherwise", () => {
  assert.equal(
    buildTypographyCss({ scale: 100, lineHeight: 0, letterSpacing: 0 }),
    "",
  );

  const scaleOnly = buildTypographyCss({
    scale: 110,
    lineHeight: 0,
    letterSpacing: 0,
  });
  assert(scaleOnly.includes("font-size: 110% !important"));
  assert(!scaleOnly.includes("line-height:"));

  const full = buildTypographyCss({
    scale: 106,
    lineHeight: 1.65,
    letterSpacing: 0.03,
  });
  assert(full.includes("font-size: 106% !important"));
  assert(full.includes("line-height: 1.65 !important"));
  assert(full.includes("letter-spacing: 0.03em !important"));
  assert(full.includes("pre, code, kbd, samp"));
});

test("recordRecentFont deduplicates, prepends, and enforces limit", () => {
  let list = [];
  list = recordRecentFont(list, "Outfit", 3);
  list = recordRecentFont(list, "Inter", 3);
  list = recordRecentFont(list, "Lora", 3);
  assert.deepEqual(list, ["Lora", "Inter", "Outfit"]);
  list = recordRecentFont(list, "Inter", 3);
  assert.deepEqual(list, ["Inter", "Lora", "Outfit"]);
  list = recordRecentFont(list, "Fraunces", 3);
  assert.deepEqual(list, ["Fraunces", "Inter", "Lora"]);
});

test("settings export and v1 -> v2 backup migration", () => {
  // Legacy v1 backup should migrate seamlessly without losing any fields
  const legacyV1 = {
    app: "Fontify",
    version: 1,
    settings: {
      version: 1,
      enabled: true,
      theme: "light",
      onlineFonts: false,
      monospaceEnabled: true,
      regular: { family: "Lora", weight: 500 },
      monospace: { family: "Fira Code", weight: 400 },
      exceptions: { sites: ["bank.example"], fonts: ["Arial"], selectors: [] },
      rules: [
        {
          id: "r1",
          kind: "font",
          site: "*",
          target: "Georgia",
          family: "Inter",
          weight: 600,
        },
      ],
      favourites: ["Lora", "Inter"],
    },
    customFonts: [],
  };

  const migrated = migrateBackupPayload(legacyV1);
  assert.equal(migrated.migratedFrom, 1);
  assert.equal(migrated.settings.theme, "light");
  assert.equal(migrated.settings.palette, "violet");
  assert.equal(migrated.settings.motion, "expressive");
  assert.equal(migrated.settings.regular.family, "Lora");
  assert.equal(migrated.settings.rules.length, 1);
  assert.deepEqual(migrated.settings.typography, {
    scale: 100,
    lineHeight: 0,
    letterSpacing: 0,
  });

  // Round-trip v2 export & import
  migrated.settings.palette = "mint";
  migrated.settings.motion = "standard";
  migrated.settings.siteProfiles = {
    "docs.dev": { enabled: true, scale: 110, lineHeight: 1.7, letterSpacing: 0.02 },
  };
  const exported = exportBackupPayload(migrated.settings, []);
  assert.equal(exported.version, 2);
  assert(typeof exported.exportedAt === "string");

  const reimported = migrateBackupPayload(exported);
  assert.equal(reimported.migratedFrom, 2);
  assert.equal(reimported.settings.palette, "mint");
  assert.equal(reimported.settings.motion, "standard");
  assert.equal(reimported.settings.siteProfiles["docs.dev"].scale, 110);

  // Reject invalid payloads
  assert.throws(
    () => migrateBackupPayload({ app: "Other", version: 1, settings: {} }),
    /valid Fontify backup/,
  );
  assert.throws(
    () =>
      migrateBackupPayload({
        app: "Fontify",
        version: 2,
        settings: {},
        customFonts: [{ id: "bad", custom: true, family: "X", data: "nope" }],
      }),
    /custom font in this backup is invalid/,
  );
});

test("css-injector avoids duplicate style elements and skips redundant mutations", () => {
  const styles = [];
  const mockRoot = {
    querySelector() {
      return styles[0] || null;
    },
    ownerDocument: {
      createElement() {
        const el = {
          id: "",
          attrs: {},
          textContent: "",
          setAttribute(k, v) {
            this.attrs[k] = v;
          },
          remove() {
            const i = styles.indexOf(el);
            if (i >= 0) styles.splice(i, 1);
          },
        };
        return el;
      },
    },
    appendChild(el) {
      styles.push(el);
    },
  };

  assert.equal(syncTypographyStyle(mockRoot, ":root { font-size: 110%; }"), true);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].id, "fontify-tuning-style");
  assert.equal(styles[0].attrs["data-fontify-owned"], "true");

  // Same CSS string should be a no-op
  assert.equal(syncTypographyStyle(mockRoot, ":root { font-size: 110%; }"), false);
  assert.equal(styles.length, 1);

  // Updated CSS reuses the single style element (no duplicates)
  assert.equal(syncTypographyStyle(mockRoot, ":root { font-size: 120%; }"), true);
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, ":root { font-size: 120%; }");

  // Clearing removes the style element cleanly
  assert.equal(clearTypographyStyle(mockRoot), true);
  assert.equal(styles.length, 0);
  assert.equal(clearTypographyStyle(mockRoot), false);
});
