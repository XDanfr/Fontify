/** Inspect a catalogue or custom font entry for weight counts, ranges, and variable-axis support. */
export function inspectFontEntry(entry) {
  if (!entry || typeof entry !== "object") {
    return {
      weightCount: 1,
      minWeight: 400,
      maxWeight: 400,
      rangeLabel: "400",
      hasItalic: false,
      isVariable: false,
      axes: [],
    };
  }
  const customRangeMatch =
    typeof entry.weight === "string" &&
    entry.weight.trim().match(/^(\d+)\s+(\d+)$/);
  if (customRangeMatch) {
    const minWeight = Number(customRangeMatch[1]);
    const maxWeight = Number(customRangeMatch[2]);
    const hasItalic = entry.style === "italic";
    return {
      weightCount: Math.max(2, Math.round((maxWeight - minWeight) / 100) + 1),
      minWeight,
      maxWeight,
      rangeLabel: `${minWeight}–${maxWeight}`,
      hasItalic,
      isVariable: true,
      axes: ["wght"],
    };
  }

  const rawWeights = Array.isArray(entry.weights) && entry.weights.length
    ? entry.weights
    : [Number(entry.weight) || 400];
  const weights = [...new Set(rawWeights.map(Number).filter(Number.isFinite))].sort(
    (a, b) => a - b,
  );
  const minWeight = weights[0] ?? 400;
  const maxWeight = weights.at(-1) ?? minWeight;
  const hasItalic =
    (Array.isArray(entry.styles) && entry.styles.includes("italic")) ||
    entry.style === "italic";
  const hasNonStandardWeights = weights.some((w) => w % 100 !== 0);
  const isVariable = Boolean(
    entry.variable ||
      (Array.isArray(entry.axes) && entry.axes.length > 0) ||
      weights.length >= 7 ||
      hasNonStandardWeights,
  );
  const axes = Array.isArray(entry.axes) && entry.axes.length
    ? entry.axes
    : isVariable
      ? ["wght"]
      : [];

  return {
    weightCount: weights.length,
    minWeight,
    maxWeight,
    rangeLabel:
      weights.length > 1 ? `${minWeight}–${maxWeight}` : `${minWeight}`,
    hasItalic,
    isVariable,
    axes,
  };
}

/** Pre-indexed search and category filter engine for the 1,950+ Google Fonts catalogue. */
export class CatalogueIndex {
  constructor(families = []) {
    this.items = [];
    this.byFamily = new Map();
    this.byCategory = new Map();
    this.setFamilies(families);
  }

  setFamilies(families = []) {
    this.items = [];
    this.byFamily.clear();
    this.byCategory.clear();
    for (const raw of families) {
      if (!raw || typeof raw.family !== "string") continue;
      const lower = raw.family.toLowerCase();
      const categorySlug = (raw.category || "sans-serif")
        .toLowerCase()
        .replaceAll(" ", "-");
      const entry = {
        ...raw,
        id: raw.family,
        _lower: lower,
        _words: lower.split(/[\s-]+/),
        _categorySlug: categorySlug,
        _meta: inspectFontEntry(raw),
      };
      this.items.push(entry);
      this.byFamily.set(raw.family, entry);
      let bucket = this.byCategory.get(categorySlug);
      if (!bucket) {
        bucket = [];
        this.byCategory.set(categorySlug, bucket);
      }
      bucket.push(entry);
    }
  }

  get size() {
    return this.items.length;
  }

  get(family) {
    return this.byFamily.get(family) || null;
  }

  weightsFor(family) {
    const entry = this.byFamily.get(family);
    return entry?.weights?.length
      ? entry.weights.filter((w) => w % 100 === 0)
      : [100, 200, 300, 400, 500, 600, 700, 800, 900];
  }

  /**
   * Search and filter catalogue + custom fonts with relevance scoring.
   * Categories: 'all' | 'favourites' | 'recent' | 'custom' | 'sans-serif' | 'serif' | 'display' | 'handwriting' | 'monospace'
   */
  search({
    query = "",
    category = "all",
    favourites = [],
    recent = [],
    custom = [],
  } = {}) {
    const term = query.trim().toLowerCase();
    const customItems = custom.map((f) => ({
      family: f.family,
      id: f.id,
      weight: f.weight,
      style: f.style,
      category: "Custom",
      _lower: f.family.toLowerCase(),
      _words: f.family.toLowerCase().split(/[\s-]+/),
      _categorySlug: "custom",
      _meta: inspectFontEntry(f),
    }));

    let pool;
    if (category === "custom") {
      pool = customItems;
    } else if (category === "favourites") {
      const favSet = new Set(favourites);
      pool = [
        ...customItems.filter((f) => favSet.has(f.id)),
        ...this.items.filter((f) => favSet.has(f.id)),
      ];
    } else if (category === "recent") {
      const customById = new Map(customItems.map((f) => [f.id, f]));
      pool = [];
      for (const id of recent) {
        const hit = customById.get(id) || this.byFamily.get(id);
        if (hit) pool.push(hit);
      }
    } else if (category === "all") {
      pool = customItems.length ? [...customItems, ...this.items] : this.items;
    } else {
      pool = this.byCategory.get(category) || [];
    }

    if (!term) return pool;

    const exact = [];
    const prefix = [];
    const wordStart = [];
    const contains = [];

    for (const item of pool) {
      const lower = item._lower;
      if (lower === term) {
        exact.push(item);
      } else if (lower.startsWith(term)) {
        prefix.push(item);
      } else if (item._words.some((w) => w.startsWith(term))) {
        wordStart.push(item);
      } else if (lower.includes(term)) {
        contains.push(item);
      }
    }
    return [...exact, ...prefix, ...wordStart, ...contains];
  }
}

export function sliceWindow(items, limit = 60, offset = 0) {
  const safeOffset = Math.max(0, offset);
  const safeLimit = Math.max(1, limit);
  return {
    items: items.slice(safeOffset, safeOffset + safeLimit),
    total: items.length,
    hasMore: safeOffset + safeLimit < items.length,
    remaining: Math.max(0, items.length - (safeOffset + safeLimit)),
  };
}
