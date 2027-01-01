import { html, nothing } from "lit";
import { api } from "../../api.js";
import {
  TYPOGRAPHY_DEFAULTS,
  matchesSite,
  normaliseTypography,
  hasTypographyAdjustments,
  resolveSiteProfile,
} from "../../model.js";
import { PRESETS, detectActivePreset } from "../../presets.js";
import {
  state,
  draw,
  change,
  selectPreset,
  slotLabel,
} from "../state.js";
import {
  hero,
  btn,
  switchControl,
  fontButton,
  segmentedGroup,
  paletteSwitcher,
  expressiveSlider,
  specimen,
} from "../components.js";

const POPUP_ROLES = [
  { value: "regular", label: "Regular" },
  { value: "sansSerif", label: "Sans" },
  { value: "serif", label: "Serif" },
  { value: "monospace", label: "Mono" },
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
];

function getActiveTuning(s) {
  if (state.popupScope === "site" && state.activeSite) {
    const existing = resolveSiteProfile(s, state.activeSite);
    return existing ? normaliseTypography(existing) : { ...TYPOGRAPHY_DEFAULTS };
  }
  return normaliseTypography(s.typography);
}

function updatePopupTuning(patch) {
  const site = state.activeSite;
  const isSite = state.popupScope === "site" && site;
  void change((x) => {
    if (isSite) {
      const current = x.siteProfiles[site] || {
        enabled: true,
        ...TYPOGRAPHY_DEFAULTS,
      };
      x.siteProfiles[site] = {
        ...current,
        enabled: true,
        ...patch,
      };
    } else {
      x.typography = { ...x.typography, ...patch };
    }
  }, "");
}

function resetPopupTuning() {
  const site = state.activeSite;
  const isSite = state.popupScope === "site" && site;
  void change((x) => {
    if (isSite) {
      delete x.siteProfiles[site];
    } else {
      x.typography = { ...TYPOGRAPHY_DEFAULTS };
    }
  }, isSite ? `Reset ${site} tuning` : "Typography tuning reset");
}

export function popupView() {
  const s = state.s;
  const activeSite = state.activeSite;
  const excluded =
    activeSite && s.exceptions.sites.some((p) => matchesSite(activeSite, p));
  const role = state.popupRole;
  const activePreset = detectActivePreset(s);
  const tuning = getActiveTuning(s);
  const isTuned = hasTypographyAdjustments(tuning);

  return html`${hero(
      "Your fonts, on this page.",
      "Pick a typeface, apply a pairing, or fine-tune readability.",
    )}
    <div class="card-stack">
      <div class="stack-item">
        <div class="settings-row">
          <div>
            <h3>Fontify is ${s.enabled ? "on" : "paused"}</h3>
            <p class="muted tabular-nums">
              ${state.status?.count
                ? `${state.status.count.toLocaleString()} text elements restyled`
                : state.status?.failures
                  ? "A font could not load. Check settings."
                  : activeSite
                    ? excluded
                      ? "This site is an exception"
                      : "Ready for this site"
                    : "Open a website to get started"}
            </p>
          </div>
          ${switchControl("Enable Fontify", s.enabled, (v) =>
            change((x) => {
              x.enabled = v;
            }),
          )}
        </div>
        <div class="popup-role-wrap">
          ${segmentedGroup({
            options: POPUP_ROLES,
            selected: role,
            onSelect: (val) => {
              state.popupRole = val;
              draw();
            },
            ariaLabel: "Typography role",
            compact: true,
          })}
        </div>
        <div class="popup-role-controls">
          <div class="field" style="margin-top:10px">
            <span
              >${role === "regular"
                ? "Regular typeface"
                : `${slotLabel(role)[0].toUpperCase() + slotLabel(role).slice(1)} typeface`}</span
            >${fontButton(role, s[role].family)}
          </div>
          ${role === "monospace"
            ? html`<div class="row between" style="margin-top:10px">
                <span class="eyebrow">Replace code & mono</span>
                ${switchControl(
                  "Replace code and monospace fonts",
                  s.monospaceEnabled,
                  (v) =>
                    change((x) => {
                      x.monospaceEnabled = v;
                    }),
                )}
              </div>`
            : nothing}
        </div>
      </div>

      ${activeSite
        ? html`<div class="stack-item">
            <div class="row between">
              <div style="min-width:0">
                <span class="eyebrow">THIS WEBSITE</span>
                <p
                  class="muted"
                  style="font-size:13px;max-width:210px;overflow-wrap:anywhere"
                >
                  ${activeSite}
                </p>
              </div>
              ${btn(excluded ? "Resume here" : "Pause here", () =>
                change((x) => {
                  x.exceptions.sites = excluded
                    ? x.exceptions.sites.filter(
                        (p) => !matchesSite(activeSite, p),
                      )
                    : [...x.exceptions.sites, activeSite];
                }),
              )}
            </div>
          </div>`
        : html`<div class="stack-item">
            <p class="muted" style="font-size:12px">
              Browser settings, stores and other protected pages cannot be
              restyled.
            </p>
          </div>`}
    </div>

    <div class="footer">
      <span class="footer-credit">By XDan</span>${btn(
        "All settings ↗",
        () => api.runtime.openOptionsPage(),
        "filled",
      )}
    </div>

    ${specimen({ tuning, compact: true })}

    <div class="card-stack">
      <div class="stack-item">
        <div class="row between" style="margin-bottom:10px">
          <span class="eyebrow">ONE-CLICK PAIRINGS</span>
          ${activePreset
            ? html`<span class="pill">Active</span>`
            : nothing}
        </div>
        <div class="preset-chips" role="group" aria-label="Curated font pairings">
          ${PRESETS.map(
            (preset) => html`<button
              type="button"
              class=${`chip ${activePreset === preset.id ? "chip-active" : ""}`}
              aria-pressed=${activePreset === preset.id ? "true" : "false"}
              @click=${() => void selectPreset(preset.id, preset.name)}
            >
              ${preset.name}
            </button>`,
          )}
        </div>
      </div>

      <div class="stack-item">
        <div class="row between" style="margin-bottom:10px">
          <div>
            <span class="eyebrow">FINE-TUNING</span>
            <p class="muted" style="font-size:12px">
              ${state.popupScope === "site" && activeSite
                ? `Customizing ${activeSite}`
                : "Global spacing & scale"}
            </p>
          </div>
          ${activeSite
            ? segmentedGroup({
                options: [
                  { value: "global", label: "Global" },
                  { value: "site", label: "This site" },
                ],
                selected: state.popupScope,
                onSelect: (val) => {
                  state.popupScope = val;
                  draw();
                },
                ariaLabel: "Fine-tuning scope",
                compact: true,
              })
            : nothing}
        </div>
        <div class="tuning-sliders">
          ${expressiveSlider({
            label: "Font scale",
            value: tuning.scale,
            min: 80,
            max: 140,
            step: 2,
            display: `${tuning.scale}%`,
            isDefault: tuning.scale === 100,
            onInput: (v) => updatePopupTuning({ scale: v }),
            onReset: () => updatePopupTuning({ scale: 100 }),
          })}
          ${expressiveSlider({
            label: "Line height",
            value: tuning.lineHeight || 1.0,
            min: 1.0,
            max: 2.2,
            step: 0.05,
            display:
              tuning.lineHeight > 0 ? tuning.lineHeight.toFixed(2) : "Auto",
            isDefault: tuning.lineHeight === 0,
            onInput: (v) => updatePopupTuning({ lineHeight: v }),
            onReset: () => updatePopupTuning({ lineHeight: 0 }),
          })}
          ${expressiveSlider({
            label: "Letter spacing",
            value: tuning.letterSpacing,
            min: -0.05,
            max: 0.12,
            step: 0.005,
            display:
              tuning.letterSpacing === 0
                ? "0em"
                : `${tuning.letterSpacing > 0 ? "+" : ""}${tuning.letterSpacing.toFixed(3)}em`,
            isDefault: tuning.letterSpacing === 0,
            onInput: (v) => updatePopupTuning({ letterSpacing: v }),
            onReset: () => updatePopupTuning({ letterSpacing: 0 }),
          })}
        </div>
        ${isTuned
          ? html`<div style="margin-top:10px">
              ${btn("Reset fine-tuning", resetPopupTuning, "outlined")}
            </div>`
          : nothing}
      </div>

      <div class="stack-item">
        <span class="eyebrow" style="display:block;margin-bottom:10px"
          >THEME PALETTE</span
        >
        ${paletteSwitcher(
          s.palette,
          (id, name) =>
            change((x) => {
              x.palette = id;
            }, `${name} palette applied`),
          true,
        )}
      </div>
    </div>`;
}
