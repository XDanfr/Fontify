import { html, nothing } from "lit";
import { api } from "../api.js";
import { buildExportCss } from "../model.js";
import { PALETTES, detectActivePreset, PRESET_MAP } from "../presets.js";
import {
  state,
  popup,
  draw,
  tell,
  change,
  fontName,
  weightsFor,
  slotLabel,
  openPicker,
  preview,
} from "./state.js";

const WEIGHT_NAMES = {
  100: "Thin",
  200: "Extra light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extra bold",
  900: "Black",
};

export function navIcon(name) {
  return html`<span class="nav-icon" aria-hidden="true">
    <span
      class="symbol symbol-outline"
      style=${`--symbol:url("symbols/${name}-0.svg")`}
    ></span>
    <span
      class="symbol symbol-filled"
      style=${`--symbol:url("symbols/${name}-1.svg")`}
    ></span>
  </span>`;
}

export function btn(text, click, variant = "tonal") {
  return html`<m3e-button variant=${variant} @click=${click}
    >${text}</m3e-button
  >`;
}

export function switchControl(label, checked, click) {
  return html`<m3e-switch
    aria-label=${label}
    .checked=${checked}
    @change=${(e) => click(e.target.checked)}
  ></m3e-switch>`;
}

export function empty(title, text, symbol = "Aa") {
  return html`<div class="empty">
    <div class="symbol" aria-hidden="true">${symbol}</div>
    <h3>${title}</h3>
    <p class="muted">${text}</p>
  </div>`;
}

export function hero(title, description, badge = "") {
  return html`<div class="hero">
    <div>
      ${badge ? html`<span class="hero-kicker">${badge}</span>` : nothing}
      <h1>${title}</h1>
      <p class="muted">${description}</p>
    </div>
  </div>`;
}

export function weightSelect(value, onChange, id = "Outfit", disabled = false) {
  const weights = [...weightsFor(id)];
  if (!weights.includes(+value)) weights.push(+value);
  weights.sort((a, b) => a - b);
  return html`<select
    aria-label="Font weight"
    ?disabled=${disabled}
    .value=${String(value)}
    @change=${(e) => onChange(+e.target.value)}
  >
    ${weights.map(
      (w) =>
        html`<option value=${w} ?selected=${w === +value}>
          ${w} · ${WEIGHT_NAMES[w] || "Weight"}
        </option>`,
    )}
  </select>`;
}

export function fontButton(which, value) {
  return html`<button
    class="font-choice"
    @click=${(e) => openPicker(which, e)}
    aria-label=${`Choose ${slotLabel(which)} font`}
  >
    <span>${fontName(value)}</span><span aria-hidden="true">⌄</span>
  </button>`;
}

/** M3E connected segmented button group where the active segment morphs to a full pill. */
export function segmentedGroup({
  options,
  selected,
  onSelect,
  ariaLabel,
  compact = false,
}) {
  return html`<div
    class=${`seg-group ${compact ? "seg-group-compact" : ""}`}
    role="group"
    aria-label=${ariaLabel}
  >
    ${options.map(
      ({ value, label, disabled = false }) => html`<button
        type="button"
        class=${`seg-btn ${selected === value ? "is-selected" : ""}`}
        aria-pressed=${selected === value ? "true" : "false"}
        ?disabled=${disabled}
        @click=${() => onSelect(value)}
      >
        <span>${label}</span>
      </button>`,
    )}
  </div>`;
}

/** Rich M3E tonal colour palette switcher. */
export function paletteSwitcher(selectedId, onSelect, compact = false) {
  return html`<div
    class=${`palette-grid ${compact ? "palette-grid-compact" : ""}`}
    role="group"
    aria-label="Accent colour palette"
  >
    ${PALETTES.map(
      (p) => html`<button
        type="button"
        class=${`palette-card ${selectedId === p.id ? "is-selected" : ""}`}
        aria-pressed=${selectedId === p.id ? "true" : "false"}
        aria-label=${`${p.name} theme`}
        @click=${() => onSelect(p.id, p.name)}
      >
        <span class="palette-swatch" aria-hidden="true">
          <span
            class="swatch-half swatch-primary"
            style=${`background:${p.swatches[0]}`}
          ></span>
          <span
            class="swatch-quarter swatch-secondary"
            style=${`background:${p.swatches[1]}`}
          ></span>
          <span
            class="swatch-quarter swatch-tertiary"
            style=${`background:${p.swatches[2]}`}
          ></span>
        </span>
        ${compact
          ? html`<span class="palette-short">${p.name.split(" ").at(-1)}</span>`
          : html`<span class="palette-meta">
              <strong>${p.name}</strong>
              <small>${p.tagline}</small>
            </span>`}
      </button>`,
    )}
  </div>`;
}

/** Expressive M3E slider with tabular-nums readout and instant reset. */
export function expressiveSlider({
  label,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  display,
  onInput,
  onReset,
  isDefault = true,
  useOutput = false,
}) {
  return html`<div class="slider-field">
    <div class="slider-head">
      <span class="slider-label">${label}</span>
      <div class="slider-meta">
        ${useOutput
          ? html`<output class="slider-badge tabular-nums">${display}</output>`
          : html`<span class="slider-badge tabular-nums">${display}</span>`}
        ${!isDefault && onReset
          ? html`<button
              type="button"
              class="reset-pill"
              aria-label=${`Reset ${label.toLowerCase()}`}
              @click=${onReset}
            >
              Reset
            </button>`
          : nothing}
      </div>
    </div>
    <input
      class="m3e-range"
      type="range"
      aria-label=${ariaLabel || label}
      min=${min}
      max=${max}
      step=${step}
      .value=${String(value)}
      @input=${(e) => onInput(+e.target.value)}
    />
  </div>`;
}

export function header() {
  const s = state.s;
  const light =
    s.theme === "light" ||
    (s.theme === "auto" && matchMedia("(prefers-color-scheme: light)").matches);
  return html`<header class="topbar">
    <a
      class="brand"
      href=${popup ? "options.html" : "#"}
      @click=${popup
        ? (e) => {
            e.preventDefault();
            api.runtime.openOptionsPage();
          }
        : (e) => {
            e.preventDefault();
            state.section = "typography";
            draw();
          }}
      ><img src="icons/48.png" alt="" /><span
        >fontify<span class="brand-dot">.</span></span
      ></a
    >
    <div class="top-actions">
      ${!popup
        ? html`<span class="footer-credit">By XDan</span>`
        : nothing}<m3e-icon-button
        aria-label=${light ? "Switch to dark theme" : "Switch to light theme"}
        @click=${() =>
          change((v) => {
            v.theme = light ? "dark" : "light";
          }, "Theme updated")}
        ><span aria-hidden="true">${light ? "☾" : "☀"}</span></m3e-icon-button
      >
    </div>
  </header>`;
}

const SPECIMEN_PRESETS = [
  {
    id: "editorial",
    label: "Editorial Article",
    heading: "Typography is what language looks like.",
    body: "Long-form essays demand generous rhythm, clear hierarchy, and unhurried letterforms so readers stay immersed from the opening paragraph to the closing note.",
    bold: "Strong subheads anchor the eye.",
    italic: "Pull quotes carry a distinct cadence.",
  },
  {
    id: "code",
    label: "Code & UI",
    heading: "Interface & documentation clarity",
    body: "const theme = resolveTokens({ scale: 1.0, tracking: '0em' }); // Numerals 0123456789 & glyphs {} [] =>",
    bold: "Status: 200 OK · 14.2 ms latency",
    italic: "Deprecated: migrate to v2 tokens",
  },
  {
    id: "dense",
    label: "Dense Reading",
    heading: "Reference manual & research notes",
    body: "Section 4.2: When scanning dense technical specifications, tables, and footnotes (pp. 114–129), distinct character shapes prevent 1/l/I and 0/O confusion.",
    bold: "Key requirement: verify line-height ≥ 1.50.",
    italic: "See Appendix B for tabular figures.",
  },
  {
    id: "pangram",
    label: "Pangram",
    heading: "Your web, your type.",
    body: "The quick brown fox jumps over the lazy dog. 0123456789",
    bold: "Bold text for emphasis.",
    italic: "Italic text for a different voice.",
  },
];

let copiedCssTimer;

function applySpecimenPreset(preset) {
  state.previewPreset = preset.id;
  state.previewText = preset.heading;
  state.previewBody = preset.body;
  state.previewBold = preset.bold;
  state.previewItalic = preset.italic;
  const headingEl = document.getElementById("sample-heading");
  if (headingEl) headingEl.textContent = preset.heading;
  const bodyEl = document.getElementById("sample-body");
  if (bodyEl) bodyEl.textContent = preset.body;
  draw();
  void preview();
}

async function copySpecimenCss(tuning) {
  const css = buildExportCss(state.s, tuning, { resolveName: fontName });
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(css);
    } else {
      const ta = document.createElement("textarea");
      ta.value = css;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    state.copiedCss = true;
    clearTimeout(copiedCssTimer);
    draw();
    tell("CSS snippet copied to clipboard");
    copiedCssTimer = setTimeout(() => {
      state.copiedCss = false;
      draw();
    }, 1800);
  } catch {
    tell("Could not copy CSS to clipboard");
  }
}

/** Expressive Live Typography Specimen Preview Card with multi-surface sandbox & CSS export. */
export function specimen({ tuning = state.s.typography, compact = false } = {}) {
  const s = state.s;
  const scale = tuning?.scale ?? 100;
  const lineHeight = tuning?.lineHeight ?? 0;
  const letterSpacing = tuning?.letterSpacing ?? 0;
  const activePresetId = detectActivePreset(s);
  const activePreset = activePresetId ? PRESET_MAP[activePresetId] : null;
  const badgeShape = activePreset?.shape || "6-sided-cookie";
  const surface = compact ? "tinted" : state.previewSurface || "tinted";

  const scaledPx = Math.round((state.previewSize * scale) / 100);
  const sampleStyle = [
    `font-size:${compact ? Math.round((14 * scale) / 100) : scaledPx}px`,
    lineHeight > 0 ? `line-height:${lineHeight}` : "",
    letterSpacing !== 0 ? `letter-spacing:${letterSpacing}em` : "",
  ]
    .filter(Boolean)
    .join(";");

  const headingStyle = [
    letterSpacing !== 0 ? `letter-spacing:calc(-0.02em + ${letterSpacing}em)` : "",
    lineHeight > 0 ? `line-height:${Math.max(1.08, lineHeight - 0.35)}` : "",
  ]
    .filter(Boolean)
    .join(";");

  return html`<div
    class=${`preview surface-${surface} ${compact ? "preview-compact" : ""}`}
  >
    <div class="specimen-top">
      <div class="specimen-heading-wrap">
        <p class="eyebrow">
          Live specimen${activePreset ? ` · ${activePreset.name}` : ""}
        </p>
        <div class="specimen-metrics" aria-label="Active typography metrics">
          <span class="metric-chip tabular-nums"
            >${fontName(s.regular.family)} · ${s.regular.weight}</span
          >
          <span class="metric-chip tabular-nums">${scale}%</span>
          ${lineHeight > 0
            ? html`<span class="metric-chip tabular-nums"
                >LH ${lineHeight.toFixed(2)}</span
              >`
            : nothing}
          ${letterSpacing !== 0
            ? html`<span class="metric-chip tabular-nums"
                >${letterSpacing > 0 ? "+" : ""}${letterSpacing.toFixed(
                  3,
                )}em</span
              >`
            : nothing}
        </div>
      </div>
      <div class="specimen-badge" aria-hidden="true">
        <m3e-shape name=${badgeShape} class="specimen-shape"></m3e-shape>
        <span class="specimen-shape-glyph">Aa</span>
      </div>
    </div>

    ${!compact
      ? html`<div class="specimen-toolbar">
          <div
            class="specimen-pills"
            role="group"
            aria-label="Quick specimen presets"
          >
            ${SPECIMEN_PRESETS.map(
              (preset) => html`<button
                type="button"
                class=${`chip ${state.previewPreset === preset.id ? "chip-active" : ""}`}
                aria-pressed=${state.previewPreset === preset.id
                  ? "true"
                  : "false"}
                @click=${() => applySpecimenPreset(preset)}
              >
                ${preset.label}
              </button>`,
            )}
          </div>
          <div class="specimen-actions">
            ${segmentedGroup({
              options: [
                { value: "tinted", label: "Tinted" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ],
              selected: surface,
              onSelect: (val) => {
                state.previewSurface = val;
                draw();
              },
              ariaLabel: "Preview surface backdrop",
              compact: true,
            })}
            <button
              type="button"
              class="specimen-copy-btn"
              @click=${() => void copySpecimenCss(tuning)}
            >
              ${state.copiedCss ? "Copied!" : "Copy CSS"}
            </button>
          </div>
        </div>`
      : nothing}

    ${compact
      ? html`<h2 id="sample-heading" style=${headingStyle}>
            ${state.previewText}
          </h2>
          <p id="sample-regular" style=${sampleStyle}>
            ${state.previewBody}
            <strong id="sample-bold">${state.previewBold}</strong>
            <em id="sample-italic">${state.previewItalic}</em>
          </p>`
      : html`<h2
            id="sample-heading"
            class="specimen-editable"
            contenteditable="true"
            role="textbox"
            aria-label="Edit specimen heading"
            spellcheck="false"
            style=${headingStyle}
            @input=${(e) => {
              state.previewText = e.currentTarget.textContent || "";
              state.previewPreset = "custom";
              const input = document.getElementById("preview-text-input");
              if (input) input.value = state.previewText;
            }}
            @blur=${() => draw()}
          >
            ${state.previewText}
          </h2>
          <p id="sample-regular" style=${sampleStyle}>
            <span
              id="sample-body"
              class="specimen-editable"
              contenteditable="true"
              role="textbox"
              aria-label="Edit specimen sample text"
              spellcheck="false"
              @input=${(e) => {
                state.previewBody = e.currentTarget.textContent || "";
                state.previewPreset = "custom";
              }}
              @blur=${() => draw()}
              >${state.previewBody}</span
            >
            <strong id="sample-bold">${state.previewBold}</strong>
            <em id="sample-italic">${state.previewItalic}</em>
          </p>`}
    <small
      >${s.monospaceEnabled
        ? `Code uses ${fontName(s.monospace.family)}. Icons stay themselves.`
        : "Code and icon fonts keep their original typeface."}</small
    >${state.previewError
      ? html`<div class="preview-error" role="status">${state.previewError}</div>`
      : nothing}
  </div>`;
}
