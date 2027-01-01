import { html, nothing } from "lit";
import { api } from "../../api.js";
import { customList, importFont, fontDB } from "../../fonts.js";
import { recordRecentFont } from "../../model.js";
import {
  state,
  draw,
  tell,
  change,
  fontName,
  openPicker,
} from "../state.js";
import { hero, btn, empty } from "../components.js";

async function upload(event) {
  const files = [...event.target.files];
  for (const file of files) {
    try {
      await importFont(file);
      state.custom = await customList();
      await api.storage.local.set({ fontsChanged: Date.now() });
      tell(`${file.name} added to your library`);
    } catch (error) {
      tell(error.message);
    }
  }
  event.target.value = "";
  draw();
}

async function removeCustom(font) {
  if (
    !confirm(
      `Remove ${font.family}? Profiles and overrides using it will return to Outfit.`,
    )
  )
    return;
  await change((x) => {
    for (const slot of [
      "regular",
      "bold",
      "italic",
      "serif",
      "sansSerif",
      "monospace",
    ]) {
      if (x[slot].family === font.id) {
        x[slot].family =
          slot === "regular"
            ? "Outfit"
            : slot === "monospace"
              ? "JetBrains Mono"
              : "";
      }
    }
    x.rules = x.rules.filter((r) => r.family !== font.id);
    x.favourites = x.favourites.filter((f) => f !== font.id);
    x.recent = x.recent.filter((f) => f !== font.id);
  }, "Font removed");
  await fontDB("delete", font.id);
  state.custom = await customList();
  await api.storage.local.set({ fontsChanged: Date.now() });
  draw();
}

function quickApply(familyId) {
  void change((x) => {
    x.regular.family = familyId;
    x.recent = recordRecentFont(x.recent, familyId);
  }, `Regular font set to ${fontName(familyId)}`);
}

export function library() {
  const s = state.s;
  return html`${hero(
      "Font library",
      "Browse Google Fonts, jump to pinned favourites or recent picks, or upload TTF/OTF files.",
    )}
    <div class="card-stack">
      <div class="stack-item">
        <div class="row between">
          <div>
            <h2 class="tabular-nums">
              ${state.catalogueIndex.size.toLocaleString()} Google Fonts
              families
            </h2>
            <p class="muted" style="margin-top:8px">
              Pre-indexed instant search, category filters, pinned favourites,
              and recent history.
            </p>
          </div>
          ${btn(
            "Choose regular font",
            (e) => openPicker("regular", e),
            "filled",
          )}
        </div>
        <p class="note">
          Choosing a font here sets your regular typeface. Google fonts download
          on demand and are cached on your device. Custom fonts never leave your
          browser.
        </p>
      </div>

      <div class="stack-item">
        <div class="row between" style="margin-bottom:12px">
          <h3>Quick-pick favourites</h3>
          <span class="pill tabular-nums">${s.favourites.length}</span>
        </div>
        ${s.favourites.length
          ? html`<div class="preset-chips">
              ${s.favourites.map(
                (id) => html`<button
                  type="button"
                  class=${`chip ${s.regular.family === id ? "chip-active" : ""}`}
                  aria-pressed=${s.regular.family === id ? "true" : "false"}
                  @click=${() => quickApply(id)}
                >
                  ★ ${fontName(id)}
                </button>`,
              )}
            </div>`
          : html`<p class="muted" style="font-size:13px">
              Star any font in the picker to pin it here for one-click access.
            </p>`}
        ${s.recent.length
          ? html`<div style="margin-top:16px">
              <span class="eyebrow" style="display:block;margin-bottom:10px"
                >RECENTLY USED</span
              >
              <div class="preset-chips">
                ${s.recent.slice(0, 8).map(
                  (id) => html`<button
                    type="button"
                    class=${`chip ${s.regular.family === id ? "chip-active" : ""}`}
                    aria-pressed=${s.regular.family === id ? "true" : "false"}
                    @click=${() => quickApply(id)}
                  >
                    ${fontName(id)}
                  </button>`,
                )}
              </div>
            </div>`
          : nothing}
      </div>
    </div>

    <div class="card-stack">
      <div class="stack-item">
        <h2>Your own collection</h2>
        <div class="upload">
          <h3>Add font files</h3>
          <p class="muted">
            TTF or OTF · Up to 15 MB per file · Multiple files welcome
          </p>
          <input
            type="file"
            accept=".ttf,.otf"
            multiple
            aria-label="Upload custom fonts"
            @change=${upload}
          />
        </div>
        <div class="list">
          ${state.custom.length
            ? state.custom.map(
                (f) =>
                  html`<div class="list-item">
                    <div class="details">
                      <strong>${f.family}</strong>
                      <p class="muted tabular-nums">
                        ${f.name} · ${(f.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                    <div class="row">
                      ${btn("Use", () => quickApply(f.id))}<button
                        class="icon-btn"
                        aria-label=${`Remove ${f.family}`}
                        @click=${() => void removeCustom(f)}
                      >
                        ×
                      </button>
                    </div>
                  </div>`,
              )
            : empty(
                "No uploaded fonts yet",
                "Add a font file to make it available everywhere in Fontify.",
                "Aa",
              )}
        </div>
      </div>
    </div>`;
}
