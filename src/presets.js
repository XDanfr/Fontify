export const PALETTES = [
  {
    id: "rose",
    name: "Fontify Rose",
    color: "#E04B7B",
    variant: "expressive",
    swatches: ["#E04B7B", "#FFB1C8", "#7D5260"],
    tagline: "Warm editorial magenta",
  },
  {
    id: "mint",
    name: "Tempo Mint",
    color: "#00A878",
    variant: "expressive",
    swatches: ["#00A878", "#78F5C8", "#3B665A"],
    tagline: "Fresh crisp emerald",
  },
  {
    id: "violet",
    name: "Aperture Violet",
    color: "#8B5CF6",
    variant: "expressive",
    swatches: ["#8B5CF6", "#D8C6FF", "#68548E"],
    tagline: "Signature vivid iris",
  },
  {
    id: "ocean",
    name: "Ocean Cyan",
    color: "#0284C7",
    variant: "expressive",
    swatches: ["#0284C7", "#9CE4FF", "#3C6275"],
    tagline: "Deep coastal azure",
  },
  {
    id: "amber",
    name: "Amber Gold",
    color: "#D97706",
    variant: "expressive",
    swatches: ["#D97706", "#FFD599", "#725B36"],
    tagline: "Sunlit studio ochre",
  },
  {
    id: "forest",
    name: "Forest",
    color: "#2E7D32",
    variant: "tonal-spot",
    swatches: ["#2E7D32", "#A8F0A5", "#4D6351"],
    tagline: "Calm botanical sage",
  },
];

export const PALETTE_MAP = Object.fromEntries(PALETTES.map((p) => [p.id, p]));

export function getPalette(id) {
  return PALETTE_MAP[id] || PALETTE_MAP.violet;
}

export const PRESETS = [
  {
    id: "editorial-expressive",
    name: "Editorial Expressive",
    tagline: "Display warmth with crisp UI body & code",
    shape: "6-sided-cookie",
    badge: "Editorial",
    sample: "Expressive clarity.",
    profile: {
      regular: { family: "Outfit", weight: 400 },
      bold: { family: "Outfit", weight: 700 },
      italic: { family: "Inter", weight: 400 },
      sansSerif: { family: "Inter", weight: 400 },
      serif: { family: "Fraunces", weight: 400 },
      monospace: { family: "JetBrains Mono", weight: 400 },
      monospaceEnabled: true,
      typography: { scale: 100, lineHeight: 0, letterSpacing: 0 },
    },
  },
  {
    id: "classic-serif",
    name: "Classic Serif",
    tagline: "Bookish Fraunces headings paired with Newsreader",
    shape: "4-leaf-clover",
    badge: "Reading",
    sample: "Long-form poise.",
    profile: {
      regular: { family: "Newsreader", weight: 400 },
      bold: { family: "Fraunces", weight: 600 },
      italic: { family: "Newsreader", weight: 400 },
      serif: { family: "Newsreader", weight: 400 },
      sansSerif: { family: "Inter", weight: 400 },
      monospace: { family: "IBM Plex Mono", weight: 400 },
      monospaceEnabled: false,
      typography: { scale: 104, lineHeight: 1.65, letterSpacing: 0 },
    },
  },
  {
    id: "clean-geometric",
    name: "Clean Geometric",
    tagline: "Plus Jakarta Sans with Space Grotesk bold punch",
    shape: "soft-burst",
    badge: "Modern",
    sample: "Sharp geometry.",
    profile: {
      regular: { family: "Plus Jakarta Sans", weight: 400 },
      bold: { family: "Space Grotesk", weight: 700 },
      italic: { family: "", weight: 400 },
      sansSerif: { family: "Plus Jakarta Sans", weight: 400 },
      serif: { family: "Lora", weight: 400 },
      monospace: { family: "JetBrains Mono", weight: 400 },
      monospaceEnabled: false,
      typography: { scale: 100, lineHeight: 0, letterSpacing: 0 },
    },
  },
  {
    id: "dyslexia-friendly",
    name: "Dyslexia-Friendly",
    tagline: "Lexend + Atkinson Hyperlegible with airy rhythm",
    shape: "puffy",
    badge: "Accessible",
    sample: "Effortless flow.",
    profile: {
      regular: { family: "Lexend", weight: 400 },
      bold: { family: "Atkinson Hyperlegible", weight: 700 },
      italic: { family: "Atkinson Hyperlegible", weight: 400 },
      sansSerif: { family: "Atkinson Hyperlegible", weight: 400 },
      serif: { family: "Lexend", weight: 400 },
      monospace: { family: "JetBrains Mono", weight: 400 },
      monospaceEnabled: true,
      typography: { scale: 106, lineHeight: 1.65, letterSpacing: 0.03 },
    },
  },
  {
    id: "code-studio",
    name: "Code Studio",
    tagline: "Bricolage Grotesque prose & Fira Code everywhere",
    shape: "9-sided-cookie",
    badge: "Developer",
    sample: "ship(type => joy)",
    profile: {
      regular: { family: "Bricolage Grotesque", weight: 400 },
      bold: { family: "Bricolage Grotesque", weight: 700 },
      italic: { family: "", weight: 400 },
      sansSerif: { family: "Inter", weight: 400 },
      serif: { family: "", weight: 400 },
      monospace: { family: "Fira Code", weight: 400 },
      monospaceEnabled: true,
      typography: { scale: 100, lineHeight: 0, letterSpacing: 0 },
    },
  },
];

export const PRESET_MAP = Object.fromEntries(PRESETS.map((p) => [p.id, p]));

export function applyPreset(settings, presetId) {
  const preset = PRESET_MAP[presetId];
  if (!preset) return settings;
  const p = preset.profile;
  for (const slot of [
    "regular",
    "bold",
    "italic",
    "serif",
    "sansSerif",
    "monospace",
  ]) {
    settings[slot] = { ...p[slot] };
  }
  settings.monospaceEnabled = p.monospaceEnabled;
  if (p.typography) {
    settings.typography = { ...p.typography };
  }
  return settings;
}

export function detectActivePreset(settings) {
  for (const preset of PRESETS) {
    const p = preset.profile;
    const match =
      settings.regular?.family === p.regular.family &&
      settings.bold?.family === p.bold.family &&
      settings.serif?.family === p.serif.family &&
      settings.sansSerif?.family === p.sansSerif.family &&
      settings.monospace?.family === p.monospace.family &&
      settings.monospaceEnabled === p.monospaceEnabled;
    if (match) return preset.id;
  }
  return null;
}
