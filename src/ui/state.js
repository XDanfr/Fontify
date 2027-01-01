import { api, getSettings, saveSettings } from "../api.js";
import {
  normalise,
  alias,
  fontKey,
  recordRecentFont,
} from "../model.js";
import { CatalogueIndex } from "../catalogue.js";
import { customList, loadFace } from "../fonts.js";
import { applyPreset } from "../presets.js";

export const popup = document.body.dataset.page === "popup";

export const state = {
  s: normalise(),
  catalogueIndex: new CatalogueIndex(),
  custom: [],
  section: "typography",
  popupRole: "regular",
  popupScope: "global",
  popupTuningOpen: false,
  tuningScope: "global",
  tuningSiteHost: "",
  picker: null,
  search: "",
  filter: "all",
  limit: 60,
  toast: "",
  activeSite: "",
  status: null,
  request: null,
  requestId: "",
  ruleFamily: "Outfit",
  ruleWeight: 400,
  ruleScope: "site",
  ruleKind: "font",
  editing: null,
  previewSize: 19,
  previewText: "Your web, your type.",
  previewBody: "The quick brown fox jumps over the lazy dog. 0123456789",
  previewBold: "Bold text for emphasis.",
  previewItalic: "Italic text for a different voice.",
  previewPreset: "pangram",
  previewSurface: "tinted",
  copiedCss: false,
  previewError: "",
  initError: "",
  ready: false,
};

let drawCallback = () => {};
let queue = Promise.resolve();
let toastTimer;
let previewRun = 0;
let pickerTrigger = null;
let editTrigger = null;
const loaded = new Set();

export function onDraw(fn) {
  drawCallback = fn;
}

export function draw() {
  drawCallback();
}

export function tell(message) {
  state.toast = message;
  clearTimeout(toastTimer);
  draw();
  toastTimer = setTimeout(() => {
    state.toast = "";
    draw();
  }, 4200);
}

export function change(mutator, message = "Saved. Applied to your open pages.") {
  queue = queue
    .then(async () => {
      const latest = await getSettings();
      mutator(latest);
      await saveSettings(latest);
      state.s = latest;
      draw();
      void preview();
      if (message) tell(message);
    })
    .catch((error) => tell(error.message));
  return queue;
}

export function fontName(id) {
  return id?.startsWith("custom:")
    ? state.custom.find((f) => f.id === id)?.family || "Missing custom font"
    : id || "Follow default / category";
}

export function weightsFor(id) {
  return state.catalogueIndex.weightsFor(id);
}

export function slotLabel(slot) {
  return slot === "sansSerif"
    ? "sans-serif"
    : slot === "monospace"
      ? "code / monospace"
      : slot;
}

export function openPicker(which, event) {
  state.picker = which;
  state.search = "";
  state.filter =
    which === "monospace"
      ? "monospace"
      : which === "serif"
        ? "serif"
        : which === "sansSerif"
          ? "sans-serif"
          : "all";
  state.limit = 60;
  pickerTrigger = event?.currentTarget || document.activeElement;
  draw();
  requestAnimationFrame(() => document.querySelector("#font-search")?.focus());
}

export function focusDialog() {
  requestAnimationFrame(() =>
    document
      .querySelector('[role="dialog"] button, [role="dialog"] input')
      ?.focus(),
  );
}

export function closePicker() {
  state.picker = null;
  draw();
  if (state.editing) focusDialog();
  else pickerTrigger?.focus();
}

export function editingRule(rule) {
  editTrigger = document.activeElement;
  state.editing = rule;
  state.ruleFamily = rule.family;
  state.ruleWeight = rule.weight;
  draw();
  focusDialog();
}

export function closeEditor() {
  state.editing = null;
  draw();
  editTrigger?.focus();
}

export async function chooseFont(family) {
  if (state.picker === "rule") {
    state.ruleFamily = family;
    const ws = weightsFor(family);
    if (!ws.includes(state.ruleWeight))
      state.ruleWeight = ws.includes(400) ? 400 : ws[0] || 400;
    closePicker();
    return;
  }
  const slot = state.picker;
  closePicker();
  await change((settings) => {
    settings[slot].family = family;
    const ws = weightsFor(family || settings.regular.family);
    if (!ws.includes(settings[slot].weight)) {
      settings[slot].weight = ws.includes(slot === "bold" ? 700 : 400)
        ? slot === "bold"
          ? 700
          : 400
        : ws[0] || 400;
    }
    if (family) {
      settings.recent = recordRecentFont(settings.recent, family);
    }
  });
}

export async function selectPreset(presetId, presetName) {
  await change((settings) => {
    applyPreset(settings, presetId);
    if (settings.regular.family) {
      settings.recent = recordRecentFont(
        settings.recent,
        settings.regular.family,
      );
    }
  }, `Applied “${presetName}” pairing`);
}

export async function previewResult(font, button) {
  try {
    const ws = weightsFor(font.id);
    const weight = ws.includes(400) ? 400 : ws[0] || 400;
    const key = fontKey(font.id, weight, "normal");
    if (!loaded.has(key)) {
      await loadFace({ family: font.id, weight, style: "normal" });
      loaded.add(key);
    }
    if (button.isConnected) {
      const b = button.querySelector("b");
      if (b) b.style.fontFamily = `"${alias(font.id)}", sans-serif`;
    }
  } catch {
    /* A failed preview never prevents selecting a font. */
  }
}

async function applyInterfaceFonts(run) {
  const s = state.s;
  const family = s.sansSerif.family || s.regular.family;
  const profiles = [
    [
      "regular",
      family,
      s.sansSerif.family ? s.sansSerif.weight : s.regular.weight,
      "normal",
    ],
    ["bold", s.bold.family || family, s.bold.weight, "normal"],
    ["italic", s.italic.family || family, s.italic.weight, "italic"],
  ];
  const results = await Promise.allSettled(
    profiles.map(async ([, fam, weight, style]) => {
      const key = fontKey(fam, weight, style);
      if (!loaded.has(key)) {
        await loadFace({ family: fam, weight, style });
        loaded.add(key);
      }
    }),
  );
  if (run !== previewRun) return "";
  profiles.forEach(([slot, fam, weight], index) => {
    const available = results[index].status === "fulfilled";
    document.documentElement.style.setProperty(
      `--fontify-${slot}-family`,
      available
        ? `"${alias(fam)}", Outfit, system-ui, sans-serif`
        : "Outfit, system-ui, sans-serif",
    );
    document.documentElement.style.setProperty(
      `--fontify-${slot}-weight`,
      String(weight),
    );
  });
  return (
    results.find((result) => result.status === "rejected")?.reason?.message ||
    ""
  );
}

export async function preview() {
  if (!state.ready) return;
  const s = state.s;
  const run = ++previewRun;
  let errorMessage = await applyInterfaceFonts(run);
  if (run !== previewRun) return;
  for (const slot of [
    "regular",
    "bold",
    "italic",
    "serif",
    "sansSerif",
    "monospace",
  ]) {
    if (
      !["regular", "bold", "italic"].includes(slot) &&
      !document.getElementById(`sample-${slot}`)
    )
      continue;
    const family = s[slot].family || s.regular.family;
    const style = slot === "italic" ? "italic" : "normal";
    const weight =
      ["serif", "sansSerif"].includes(slot) && !s[slot].family
        ? s.regular.weight
        : s[slot].weight;
    const key = fontKey(family, weight, style);
    try {
      if (!loaded.has(key)) {
        await loadFace({ family, weight, style });
        loaded.add(key);
      }
      if (run !== previewRun) return;
      for (const target of [
        document.getElementById(`sample-${slot}`),
        document.getElementById(`glyph-${slot}`),
      ]) {
        if (!target) continue;
        target.style.fontFamily = `"${alias(family)}", sans-serif`;
        target.style.fontWeight = String(weight);
        target.style.fontStyle = style;
      }
      if (slot === "regular") {
        const h = document.getElementById("sample-heading");
        if (h) {
          h.style.fontFamily = `"${alias(family)}", sans-serif`;
          h.style.fontWeight = String(weight);
        }
      }
    } catch (error) {
      if (run !== previewRun) return;
      errorMessage = error.message;
    }
  }
  if (state.previewError !== errorMessage) {
    state.previewError = errorMessage;
    draw();
  }
}

export async function refreshCustomFonts() {
  state.custom = await customList();
  draw();
}

export async function refreshSettings() {
  state.s = await getSettings();
  draw();
  void preview();
}
