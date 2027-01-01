import { PALETTE_MAP } from "./presets.js";

export const TYPOGRAPHY_DEFAULTS = {
  scale: 100,
  lineHeight: 0,
  letterSpacing: 0,
};

export const DEFAULTS = {
  version: 2,
  enabled: true,
  theme: "dark",
  palette: "violet",
  motion: "expressive",
  onlineFonts: true,
  monospaceEnabled: false,
  serif: { family: "", weight: 400 },
  sansSerif: { family: "", weight: 400 },
  monospace: { family: "JetBrains Mono", weight: 400 },
  regular: { family: "Outfit", weight: 400 },
  bold: { family: "", weight: 700 },
  italic: { family: "", weight: 400 },
  typography: { ...TYPOGRAPHY_DEFAULTS },
  siteProfiles: {},
  exceptions: { sites: [], fonts: [], selectors: [] },
  rules: [],
  recent: [],
  favourites: [
    "Outfit",
    "Inter",
    "Atkinson Hyperlegible",
    "Lora",
    "Space Grotesk",
  ],
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function normaliseTypography(input = {}) {
  const t = { ...TYPOGRAPHY_DEFAULTS };
  if (!input || typeof input !== "object") return t;
  if (Number.isFinite(+input.scale)) {
    t.scale = Math.round(clamp(+input.scale, 80, 140));
  }
  if (Number.isFinite(+input.lineHeight)) {
    const lh = +input.lineHeight;
    t.lineHeight =
      lh <= 0 ? 0 : Math.round(clamp(lh, 1.0, 2.4) * 20) / 20;
  }
  if (Number.isFinite(+input.letterSpacing)) {
    const ls = +input.letterSpacing;
    t.letterSpacing = Math.round(clamp(ls, -0.05, 0.15) * 200) / 200;
  }
  return t;
}

export function normaliseHost(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
}

export function normaliseSiteProfile(input = {}) {
  const base = normaliseTypography(input);
  return {
    enabled: typeof input?.enabled === "boolean" ? input.enabled : true,
    ...base,
    ...(typeof input?.regular === "string" && input.regular.length <= 200
      ? { regular: input.regular }
      : {}),
    ...(typeof input?.preset === "string" && input.preset.length <= 80
      ? { preset: input.preset }
      : {}),
  };
}

export function normalise(input = {}) {
  const s = structuredClone(DEFAULTS);
  if (!input || typeof input !== "object") return s;
  for (const k of ["enabled", "onlineFonts", "monospaceEnabled"])
    if (typeof input[k] === "boolean") s[k] = input[k];
  if (["dark", "light", "auto"].includes(input.theme)) s.theme = input.theme;
  if (typeof input.palette === "string" && PALETTE_MAP[input.palette])
    s.palette = input.palette;
  if (["expressive", "standard"].includes(input.motion))
    s.motion = input.motion;
  for (const k of [
    "regular",
    "bold",
    "italic",
    "serif",
    "sansSerif",
    "monospace",
  ]) {
    if (typeof input[k]?.family === "string" && input[k].family.length <= 200)
      s[k].family = input[k].family;
    if (Number.isFinite(+input[k]?.weight))
      s[k].weight =
        Math.round(clamp(+input[k].weight, 100, 900) / 100) * 100;
  }
  s.typography = normaliseTypography(input.typography);
  if (input.siteProfiles && typeof input.siteProfiles === "object") {
    const entries = Object.entries(input.siteProfiles).slice(0, 200);
    for (const [rawHost, profile] of entries) {
      const host = normaliseHost(rawHost);
      if (!host || host.length > 253 || !profile || typeof profile !== "object")
        continue;
      s.siteProfiles[host] = normaliseSiteProfile(profile);
    }
  }
  for (const k of ["sites", "fonts", "selectors"])
    s.exceptions[k] = (
      Array.isArray(input.exceptions?.[k]) ? input.exceptions[k] : []
    )
      .filter((v) => typeof v === "string" && v.length < 500)
      .slice(0, 500);
  s.rules = (Array.isArray(input.rules) ? input.rules : [])
    .filter(
      (r) =>
        r &&
        typeof r.id === "string" &&
        ["font", "block"].includes(r.kind) &&
        typeof r.target === "string" &&
        typeof r.site === "string" &&
        typeof r.family === "string",
    )
    .map((r) => ({
      ...r,
      weight:
        Math.round(clamp(+r.weight || 400, 100, 900) / 100) * 100,
    }))
    .slice(0, 500);
  s.favourites = (
    Array.isArray(input.favourites) ? input.favourites : s.favourites
  )
    .filter((x) => typeof x === "string" && x.length <= 200)
    .slice(0, 200);
  s.recent = (Array.isArray(input.recent) ? input.recent : [])
    .filter((x) => typeof x === "string" && x.length > 0 && x.length <= 200)
    .slice(0, 24);
  return s;
}

export function recordRecentFont(recent = [], family, max = 16) {
  if (!family || typeof family !== "string") return recent;
  const next = [family, ...recent.filter((f) => f !== family)];
  return next.slice(0, max);
}

export function hasTypographyAdjustments(tuning) {
  if (!tuning) return false;
  return (
    (Number.isFinite(tuning.scale) && tuning.scale !== 100) ||
    (Number.isFinite(tuning.lineHeight) && tuning.lineHeight > 0) ||
    (Number.isFinite(tuning.letterSpacing) && tuning.letterSpacing !== 0)
  );
}

export function resolveSiteProfile(settings, host) {
  if (!host || !settings?.siteProfiles) return null;
  const cleanHost = normaliseHost(host);
  if (settings.siteProfiles[cleanHost]) {
    return settings.siteProfiles[cleanHost];
  }
  for (const [pattern, profile] of Object.entries(settings.siteProfiles)) {
    if (matchesSite(cleanHost, pattern)) return profile;
  }
  return null;
}

export function resolveTypography(settings, host) {
  const site = resolveSiteProfile(settings, host);
  if (site && site.enabled !== false) {
    return normaliseTypography(site);
  }
  return normaliseTypography(settings?.typography);
}

/**
 * Generate scoped CSS for typography fine-tuning (scale %, line-height, letter-spacing).
 * Returns an empty string when all adjustments are neutral.
 */
export function buildTypographyCss(tuning) {
  const t = normaliseTypography(tuning);
  if (!hasTypographyAdjustments(t)) return "";

  const rules = [];
  if (t.scale !== 100) {
    const pct = `${t.scale}%`;
    rules.push(
      `:root { font-size: ${pct} !important; -webkit-text-size-adjust: ${pct}; }`,
    );
  }

  const textProps = [];
  if (t.lineHeight > 0) {
    textProps.push(`line-height: ${t.lineHeight} !important;`);
  }
  if (t.letterSpacing !== 0) {
    textProps.push(`letter-spacing: ${t.letterSpacing}em !important;`);
  }
  if (textProps.length) {
    rules.push(
      `body, p, li, dd, dt, blockquote, article, section, main, td, th, span, a, label, h1, h2, h3, h4, h5, h6 { ${textProps.join(" ")} }`,
    );
    rules.push(
      `pre, code, kbd, samp, svg, svg *, math, math *, [data-fontify-owned], [data-fontify-owned] * { letter-spacing: normal !important; }`,
    );
  }
  return rules.join("\n");
}

function escapeCssString(value) {
  return String(value).replace(/["\\]/g, "\\$&");
}

/**
 * Generate a ready-to-use CSS snippet (@import + font-family + spacing/scale rules)
 * representing the active Fontify configuration.
 */
export function buildExportCss(settings, tuning, { resolveName } = {}) {
  const s = normalise(settings);
  const t = normaliseTypography(tuning ?? s.typography);
  const nameOf = (id) => (resolveName ? resolveName(id) : id);
  const isCustom = (id) => typeof id === "string" && id.startsWith("custom:");

  const googleFaces = new Map();
  const customNotes = new Set();
  const trackFace = (familyId, weight = 400, style = "normal") => {
    if (!familyId) return;
    if (isCustom(familyId)) {
      customNotes.add(nameOf(familyId));
      return;
    }
    let entry = googleFaces.get(familyId);
    if (!entry) {
      entry = { normal: new Set(), italic: new Set() };
      googleFaces.set(familyId, entry);
    }
    entry[style === "italic" ? "italic" : "normal"].add(+weight || 400);
  };

  const regularId = s.regular.family || "Outfit";
  const regularName = nameOf(regularId) || "Outfit";
  trackFace(regularId, s.regular.weight, "normal");
  trackFace(s.bold.family || regularId, s.bold.weight, "normal");
  trackFace(s.italic.family || regularId, s.italic.weight, "italic");
  if (s.serif.family) trackFace(s.serif.family, s.serif.weight, "normal");
  if (s.sansSerif.family)
    trackFace(s.sansSerif.family, s.sansSerif.weight, "normal");
  if (s.monospaceEnabled && s.monospace.family) {
    trackFace(s.monospace.family, s.monospace.weight, "normal");
  }

  const lines = [];
  if (googleFaces.size > 0) {
    const familyParams = [...googleFaces.entries()].map(([family, styles]) => {
      const encoded = encodeURIComponent(family).replace(/%20/g, "+");
      if (styles.italic.size > 0) {
        const tuples = [
          ...[...styles.normal]
            .sort((a, b) => a - b)
            .map((w) => `0,${w}`),
          ...[...styles.italic]
            .sort((a, b) => a - b)
            .map((w) => `1,${w}`),
        ];
        return `family=${encoded}:ital,wght@${tuples.join(";")}`;
      }
      const weights = [...styles.normal].sort((a, b) => a - b);
      return `family=${encoded}:wght@${weights.join(";")}`;
    });
    lines.push(
      `@import url("https://fonts.googleapis.com/css2?${familyParams.join("&")}&display=swap");`,
    );
  }
  for (const customName of customNotes) {
    lines.push(`/* Custom local font: "${escapeCssString(customName)}" */`);
  }

  const bodyProps = [
    `  font-family: "${escapeCssString(regularName)}", sans-serif;`,
    `  font-weight: ${s.regular.weight};`,
  ];
  if (t.scale !== 100) bodyProps.push(`  font-size: ${t.scale}%;`);
  if (t.lineHeight > 0) bodyProps.push(`  line-height: ${t.lineHeight};`);
  if (t.letterSpacing !== 0)
    bodyProps.push(`  letter-spacing: ${t.letterSpacing}em;`);

  lines.push("", "body {", ...bodyProps, "}");

  if (s.bold.family || s.bold.weight !== 700) {
    const boldProps = [];
    if (s.bold.family) {
      boldProps.push(
        `  font-family: "${escapeCssString(nameOf(s.bold.family))}", sans-serif;`,
      );
    }
    boldProps.push(`  font-weight: ${s.bold.weight};`);
    lines.push("", "strong, b, h1, h2, h3 {", ...boldProps, "}");
  }

  if (s.italic.family || s.italic.weight !== 400) {
    const italicProps = [];
    if (s.italic.family) {
      italicProps.push(
        `  font-family: "${escapeCssString(nameOf(s.italic.family))}", sans-serif;`,
      );
    }
    italicProps.push(`  font-weight: ${s.italic.weight};`, `  font-style: italic;`);
    lines.push("", "em, i {", ...italicProps, "}");
  }

  if (s.monospaceEnabled && s.monospace.family) {
    lines.push(
      "",
      "code, pre, kbd, samp {",
      `  font-family: "${escapeCssString(nameOf(s.monospace.family))}", monospace;`,
      `  font-weight: ${s.monospace.weight};`,
      "}",
    );
  }

  return lines.join("\n");
}

export function extractHostname(url) {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return "";
  try {
    return normaliseHost(new URL(url).hostname);
  } catch {
    return "";
  }
}

/**
 * Toggle Fontify on/off for a specific hostname via exceptions.sites.
 * Returns { changed, enabledForSite, host }.
 */
export function toggleSiteException(settings, rawHost) {
  const host = normaliseHost(rawHost);
  if (!host || !settings?.exceptions) {
    return { changed: false, enabledForSite: false, host: "" };
  }
  const sites = Array.isArray(settings.exceptions.sites)
    ? settings.exceptions.sites
    : [];
  const isExcluded = sites.some((pattern) => matchesSite(host, pattern));
  if (isExcluded) {
    settings.exceptions.sites = sites.filter(
      (pattern) => !matchesSite(host, pattern),
    );
    return { changed: true, enabledForSite: true, host };
  }
  settings.exceptions.sites = [...sites, host];
  return { changed: true, enabledForSite: false, host };
}

/** Compute the action badge text & colour for a tab URL. */
export function badgeStateForTab(settings, url) {
  const host = extractHostname(url);
  if (!host) {
    return { text: "", color: "#625B71", active: false, host: "" };
  }
  if (!settings?.enabled) {
    return { text: "OFF", color: "#625B71", active: false, host };
  }
  const excluded = (settings.exceptions?.sites || []).some((pattern) =>
    matchesSite(host, pattern),
  );
  if (excluded) {
    return { text: "OFF", color: "#B3261E", active: false, host };
  }
  return { text: "ON", color: "#6750A4", active: true, host };
}

export function exportBackupPayload(settings, customFonts = []) {
  return {
    app: "Fontify",
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: normalise(settings),
    customFonts: Array.isArray(customFonts) ? customFonts : [],
  };
}

export function migrateBackupPayload(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Choose a valid Fontify backup.");
  }
  if (data.app !== "Fontify" || ![1, 2].includes(data.version) || !data.settings) {
    throw new Error("Choose a valid Fontify backup.");
  }
  const customFonts = data.customFonts || [];
  if (!Array.isArray(customFonts) || customFonts.length > 100) {
    throw new Error("Invalid custom font list.");
  }
  for (const f of customFonts) {
    if (
      !f ||
      !f.custom ||
      !/^custom:[a-z0-9-]+$/i.test(f.id) ||
      typeof f.family !== "string" ||
      typeof f.data !== "string" ||
      !/^data:[^;,]*;base64,[A-Za-z0-9+/=]+$/.test(f.data) ||
      f.data.length > 22 * 1024 * 1024
    ) {
      throw new Error("A custom font in this backup is invalid.");
    }
  }
  return {
    migratedFrom: data.version,
    settings: normalise(data.settings),
    customFonts,
  };
}

export function matchesSite(host, pattern) {
  const p = pattern
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  return (
    p === "*" ||
    (p.startsWith("*.")
      ? host === p.slice(2) || host.endsWith(p.slice(1))
      : host === p)
  );
}

export function firstFamily(stack) {
  return stack
    .split(",")[0]
    .trim()
    .replace(/^['"]|['"]$/g, "");
}

export function isMonospace(stack) {
  return /(^|[,\s"'])(monospace|ui-monospace|[\w-]*mono[\w-]*|consolas|courier(?: new)?|menlo|monaco|lucida console)(?=[,\s"']|$)/i.test(
    stack,
  );
}

export function isIcon(stack, text = "") {
  return (
    /icon|awesome|material (symbols|icons)|wingdings|glyph|octicon|symbol/i.test(
      stack,
    ) ||
    (/^[\s\uE000-\uF8FF]+$/.test(text) && text.trim().length > 0)
  );
}

export function classifyFont(stack, categories = {}) {
  const families = stack.split(",").map(firstFamily);
  for (const family of families) {
    const name = family.toLowerCase(),
      category = categories[name];
    if (category === "serif") return "serif";
    if (category === "sans-serif") return "sansSerif";
    if (category === "monospace" || isMonospace(family)) return "monospace";
    if (
      /^(georgia|times(?: new roman)?|cambria|garamond|palatino(?: linotype)?|baskerville|constantia|book antiqua|didot|bodoni(?: mt)?)$/.test(
        name,
      )
    )
      return "serif";
    if (name === "serif" || name === "ui-serif") return "serif";
    if (
      name === "sans-serif" ||
      name === "ui-sans-serif" ||
      name === "system-ui"
    )
      return "sansSerif";
  }
  return "sansSerif";
}

export function profileFor(style, s, category = "sansSerif") {
  const base =
    category === "monospace"
      ? s.monospace
      : s[category]?.family
        ? s[category]
        : s.regular;
  const italic =
    style.fontStyle === "italic" || style.fontStyle.startsWith("oblique");
  if (category === "monospace")
    return { ...base, style: italic ? "italic" : "normal", category };
  if (italic)
    return {
      ...s.italic,
      family: s.italic.family || base.family,
      style: "italic",
      category,
    };
  if (+style.fontWeight >= 600)
    return {
      ...s.bold,
      family: s.bold.family || base.family,
      style: "normal",
      category,
    };
  return { ...base, style: "normal", category };
}

export function resolveRule(s, host, family, element) {
  return [...s.rules]
    .reverse()
    .find(
      (r) =>
        matchesSite(host, r.site) &&
        (r.kind === "font"
          ? r.target.toLowerCase() === family.toLowerCase()
          : safeMatches(element, r.target)),
    );
}

export function safeMatches(el, selector) {
  try {
    return el.matches(selector) || !!el.closest(selector);
  } catch {
    return false;
  }
}

export function alias(family) {
  return (
    "Fontify_" +
    Array.from(family)
      .map((c) => c.codePointAt(0).toString(16))
      .join("_")
  );
}

export function fontKey(family, weight, style) {
  return JSON.stringify([family, weight, style]);
}
