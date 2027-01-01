import { html, nothing } from "lit";
import {
  TYPOGRAPHY_DEFAULTS,
  normaliseHost,
  normaliseTypography,
  hasTypographyAdjustments,
} from "../../model.js";
import { PRESETS, detectActivePreset } from "../../presets.js";
import {
  state,
  draw,
  tell,
  change,
  selectPreset,
  fontName,
  preview,
} from "../state.js";
import {
  hero,
  btn,
  switchControl,
  fontButton,
  weightSelect,
  segmentedGroup,
  expressiveSlider,
  specimen,
} from "../components.js";

function activeTuning() {
  const s = state.s;
  if (state.tuningScope === "site" && state.tuningSiteHost) {
    const profile = s.siteProfiles[state.tuningSiteHost];
    return profile ? normaliseTypography(profile) : { ...TYPOGRAPHY_DEFAULTS };
  }
  return normaliseTypography(s.typography);
}

function updateTuning(patch) {
  const isSite = state.tuningScope === "site" && state.tuningSiteHost;
  const host = state.tuningSiteHost;
  void change((x) => {
    if (isSite) {
      const current = x.siteProfiles[host] || {
        enabled: true,
        ...TYPOGRAPHY_DEFAULTS,
      };
      x.siteProfiles[host] = { ...current, enabled: true, ...patch };
    } else {
      x.typography = { ...x.typography, ...patch };
    }
  }, "");
}

function resetTuning() {
  const isSite = state.tuningScope === "site" && state.tuningSiteHost;
  const host = state.tuningSiteHost;
  void change((x) => {
    if (isSite) {
      delete x.siteProfiles[host];
    } else {
      x.typography = { ...TYPOGRAPHY_DEFAULTS };
    }
  }, isSite ? `Reset ${host} fine-tuning` : "Typography fine-tuning reset");
}

function addTuningSite() {
  const input = document.getElementById("tuning-site-input");
  const host = normaliseHost(input?.value || "");
  if (!host || !/^(\*\.)?[a-z0-9.-]+(?::\d+)?$/.test(host)) {
    tell("Enter a hostname like docs.example.com or *.example.com.");
    return;
  }
  state.tuningSiteHost = host;
  if (input) input.value = "";
  void change((x) => {
    if (!x.siteProfiles[host]) {
      x.siteProfiles[host] = { enabled: true, ...TYPOGRAPHY_DEFAULTS };
    }
  }, `Per-site profile ready for ${host}`);
}

function presetsSection() {
  const activeId = detectActivePreset(state.s);
  return html`<section class="card-stack">
    <div class="stack-item">
      <div class="panel-head row between">
        <div>
          <h2>Curated font pairings</h2>
          <p class="muted">
            Transform any site in one click with balanced display, reading, and
            code pairings.
          </p>
        </div>
        ${activeId ? html`<span class="pill">Active pairing</span>` : nothing}
      </div>
      <div class="preset-grid">
        ${PRESETS.map((preset) => {
          const isActive = activeId === preset.id;
          return html`<button
            type="button"
            class=${`preset-card ${isActive ? "is-active" : ""}`}
            aria-pressed=${isActive ? "true" : "false"}
            @click=${() => void selectPreset(preset.id, preset.name)}
          >
            <div class="preset-card-top">
              <div class="preset-shape-badge" aria-hidden="true">
                <m3e-shape
                  name=${preset.shape}
                  class="preset-shape"
                ></m3e-shape>
                <span class="preset-shape-letter"
                  >${preset.name.slice(0, 1)}</span
                >
              </div>
              <span class="preset-tag">${preset.badge}</span>
            </div>
            <strong>${preset.name}</strong>
            <span class="preset-tagline">${preset.tagline}</span>
            <span class="preset-families">
              ${preset.profile.regular.family}
              ${preset.profile.sansSerif.family &&
              preset.profile.sansSerif.family !== preset.profile.regular.family
                ? ` · ${preset.profile.sansSerif.family}`
                : ""}
              ${preset.profile.monospaceEnabled
                ? ` · ${preset.profile.monospace.family}`
                : ""}
            </span>
          </button>`;
        })}
      </div>
    </div>
  </section>`;
}

function fineTuningSection() {
  const s = state.s;
  const siteHosts = Object.keys(s.siteProfiles || {});
  if (
    state.tuningScope === "site" &&
    !state.tuningSiteHost &&
    siteHosts.length
  ) {
    state.tuningSiteHost = siteHosts[0];
  }
  const tuning = activeTuning();
  const isTuned = hasTypographyAdjustments(tuning);

  return html`<section class="card-stack">
    <div class="stack-item">
      <div class="panel-head row between">
        <div>
          <h2>Typography fine-tuning</h2>
          <p class="muted">
            Dial in global or per-site font scale, line height, and letter
            spacing with live preview.
          </p>
        </div>
        ${segmentedGroup({
          options: [
            { value: "global", label: "Global" },
            { value: "site", label: "Per-site" },
          ],
          selected: state.tuningScope,
          onSelect: (val) => {
            state.tuningScope = val;
            draw();
          },
          ariaLabel: "Typography tuning scope",
        })}
      </div>

      ${state.tuningScope === "site"
        ? html`<div class="site-tuning-bar">
            ${siteHosts.length
              ? html`<div class="preset-chips" role="group" aria-label="Configured sites">
                  ${siteHosts.map(
                    (host) => html`<button
                      type="button"
                      class=${`chip ${state.tuningSiteHost === host ? "chip-active" : ""}`}
                      aria-pressed=${state.tuningSiteHost === host
                        ? "true"
                        : "false"}
                      @click=${() => {
                        state.tuningSiteHost = host;
                        draw();
                      }}
                    >
                      ${host}
                    </button>`,
                  )}
                </div>`
              : nothing}
            <div class="site-add-row">
              <label class="field" style="margin-top:0;flex:1">
                <span>Add or select website hostname</span>
                <input
                  id="tuning-site-input"
                  placeholder="docs.example.com"
                  @keydown=${(e) => {
                    if (e.key === "Enter") addTuningSite();
                  }}
                />
              </label>
              ${btn("Add site", addTuningSite, "tonal")}
            </div>
          </div>`
        : nothing}

      ${state.tuningScope === "global" || state.tuningSiteHost
        ? html`<div class="tuning-grid">
              ${expressiveSlider({
                label: "Font scale",
                value: tuning.scale,
                min: 80,
                max: 140,
                step: 1,
                display: `${tuning.scale}%`,
                isDefault: tuning.scale === 100,
                onInput: (v) => updateTuning({ scale: v }),
                onReset: () => updateTuning({ scale: 100 }),
              })}
              ${expressiveSlider({
                label: "Line height",
                value: tuning.lineHeight || 1.0,
                min: 1.0,
                max: 2.4,
                step: 0.05,
                display:
                  tuning.lineHeight > 0 ? tuning.lineHeight.toFixed(2) : "Auto",
                isDefault: tuning.lineHeight === 0,
                onInput: (v) => updateTuning({ lineHeight: v }),
                onReset: () => updateTuning({ lineHeight: 0 }),
              })}
              ${expressiveSlider({
                label: "Letter spacing",
                value: tuning.letterSpacing,
                min: -0.05,
                max: 0.15,
                step: 0.005,
                display:
                  tuning.letterSpacing === 0
                    ? "0em"
                    : `${tuning.letterSpacing > 0 ? "+" : ""}${tuning.letterSpacing.toFixed(3)}em`,
                isDefault: tuning.letterSpacing === 0,
                onInput: (v) => updateTuning({ letterSpacing: v }),
                onReset: () => updateTuning({ letterSpacing: 0 }),
              })}
            </div>
            <div class="row between" style="margin-top:16px">
              <span class="muted" style="font-size:13px">
                ${state.tuningScope === "site"
                  ? `Editing per-site rhythm for ${state.tuningSiteHost}`
                  : "Applied cleanly via a single scoped stylesheet — code & icons stay crisp."}
              </span>
              ${btn(
                "Reset tuning",
                resetTuning,
                isTuned ? "tonal" : "outlined",
              )}
            </div>`
        : html`<p class="note">
            Add a website hostname above to create custom per-site scale, line
            height, and tracking rules.
          </p>`}
    </div>
  </section>`;
}

function categoryControls() {
  const s = state.s;
  return html`<section class="card-stack">
    <div class="stack-item">
      <div class="panel-head">
        <h2>Serif & sans-serif</h2>
        <p class="muted">
          Choose by the page’s original text category, or use your regular
          typeface.
        </p>
      </div>
      <div class="two-col">
        ${[
          ["serif", "Serif"],
          ["sansSerif", "Sans-serif"],
        ].map(
          ([slot, label]) =>
            html`<div class="font-card">
              <p class="eyebrow">${label}</p>
              <div class="glyph" id=${`sample-${slot}`}>Aa</div>
              ${fontButton(slot, s[slot].family)}<label class="field"
                ><span>${label} weight</span>${weightSelect(
                  s[slot].weight,
                  (v) =>
                    change((x) => {
                      x[slot].weight = v;
                    }),
                  s[slot].family || s.regular.family,
                  !s[slot].family,
                )}</label
              >
            </div>`,
        )}
      </div>
      <p class="note">
        A blank category follows the default font and weight. Bold and italic
        use that category’s family unless you have explicitly chosen a different
        bold or italic font.
      </p>
    </div>

    <div class="stack-item">
      <div class="settings-row" style="padding-top:0">
        <div>
          <h2>Code & monospace</h2>
          <p class="muted">
            Replace code blocks, inline code and other fixed-width text with
            your chosen typeface.
          </p>
        </div>
        ${switchControl(
          "Replace code and monospace fonts",
          s.monospaceEnabled,
          (v) =>
            change((x) => {
              x.monospaceEnabled = v;
            }),
        )}
      </div>
      <div class="two-col">
        <label class="field"
          ><span>Code / monospace typeface</span>${fontButton(
            "monospace",
            s.monospace.family,
          )}</label
        ><label class="field"
          ><span>Code / monospace weight</span>${weightSelect(
            s.monospace.weight,
            (v) =>
              change((x) => {
                x.monospace.weight = v;
              }),
            s.monospace.family,
          )}</label
        >
      </div>
      <pre class="code-preview" id="sample-monospace">
const font = "${fontName(s.monospace.family)}";
console.log(font);</pre
      >
      <p class="muted" style="font-size:13px;margin-top:12px">
        Replacement is off by default. Icons and exceptions stay protected, and
        saved right-click overrides take priority.
      </p>
    </div>
  </section>`;
}

export function typography() {
  const s = state.s;
  const tuning = activeTuning();
  return html`${hero(
      "Make yourself at font.",
      "Choose the fonts you read on the web. Changes apply to open pages automatically.",
    )}
    <div class="card-stack">
      <div class="stack-item">
        <div class="settings-row" style="padding:4px 0">
          <div>
            <h3>Apply your fonts</h3>
            <p class="muted">Pause to restore each page’s original typography.</p>
          </div>
          ${switchControl("Enable Fontify", s.enabled, (v) =>
            change((x) => {
              x.enabled = v;
            }),
          )}
        </div>
      </div>
    </div>

    <div class="cards">
      ${["regular", "bold", "italic"].map(
        (slot, i) =>
          html`<div class="font-card">
            <p class="eyebrow">${["Regular", "Bold", "Italic"][i]}</p>
            <div
              class="glyph"
              id=${`glyph-${slot}`}
              style=${slot === "italic"
                ? "font-style:italic"
                : slot === "bold"
                  ? "font-weight:750"
                  : ""}
            >
              ${["Aa", "Bb", "Ii"][i]}
            </div>
            ${fontButton(slot, s[slot].family)}<label class="field"
              ><span>${slot[0].toUpperCase() + slot.slice(1)} weight</span
              >${weightSelect(
                s[slot].weight,
                (v) =>
                  change((x) => {
                    x[slot].weight = v;
                  }),
                s[slot].family || s.regular.family,
              )}</label
            >
          </div>`,
      )}
    </div>

    <div class="spacer"></div>
    ${specimen({ tuning })}

    <div class="card-stack" style="margin-top:12px">
      <div class="stack-item">
        <div class="two-col">
          <label class="field" style="margin-top:0"
            ><span>Your preview text</span
            ><input
              id="preview-text-input"
              .value=${state.previewText}
              maxlength="200"
              @input=${(e) => {
                state.previewText = e.target.value;
                state.previewPreset = "custom";
                draw();
                void preview();
              }} /></label
          ><label class="field" style="margin-top:0"
            ><span>Preview size</span>
            <div class="range-row">
              <input
                class="m3e-range"
                type="range"
                aria-label="Preview size"
                min="14"
                max="32"
                .value=${String(state.previewSize)}
                @input=${(e) => {
                  state.previewSize = +e.target.value;
                  draw();
                  void preview();
                }}
              /><output class="slider-badge tabular-nums"
                >${state.previewSize}px</output
              >
            </div></label
          >
        </div>
        <p class="note">
          Bold and italic can each have their own typeface. “Follow text
          category” uses the serif or sans-serif family selected below, with its
          selected style weight. Bold italics use the italic profile.
        </p>
      </div>
    </div>

    ${presetsSection()} ${fineTuningSection()} ${categoryControls()}`;
}
