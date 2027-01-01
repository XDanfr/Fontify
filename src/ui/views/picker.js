import { html, nothing } from "lit";
import { sliceWindow, inspectFontEntry } from "../../catalogue.js";
import {
  state,
  draw,
  change,
  fontName,
  slotLabel,
  closePicker,
  chooseFont,
  previewResult,
} from "../state.js";
import { btn, empty } from "../components.js";

const FILTER_CHIPS = [
  ["all", "All"],
  ["favourites", "★ Saved"],
  ["recent", "Recent"],
  ["sans-serif", "Sans"],
  ["serif", "Serif"],
  ["display", "Display"],
  ["handwriting", "Handwriting"],
  ["monospace", "Mono"],
  ["custom", "Custom"],
];

function handleResultsScroll(e, hasMore) {
  if (!hasMore) return;
  const el = e.currentTarget;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 160) {
    state.limit += 60;
    draw();
  }
}

export function pickerDialog() {
  const picker = state.picker;
  if (!picker) return nothing;
  const s = state.s;
  const allMatches = state.catalogueIndex.search({
    query: state.search,
    category: state.filter,
    favourites: s.favourites,
    recent: s.recent,
    custom: state.custom,
  });
  const win = sliceWindow(allMatches, state.limit, 0);

  return html`<div
    class="dialog"
    @click=${(e) => {
      if (e.target === e.currentTarget) closePicker();
    }}
  >
    <section
      class="picker"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-title"
    >
      <div class="picker-head">
        <div class="row between">
          <h2 id="picker-title">
            Choose your ${picker === "rule" ? "override" : slotLabel(picker)}
            font.
          </h2>
          <button
            class="icon-btn"
            aria-label="Close font picker"
            @click=${closePicker}
          >
            ×
          </button>
        </div>
        <p class="muted tabular-nums" style="font-size:13px">
          ${state.catalogueIndex.size.toLocaleString()} Google Fonts families,
          plus your uploaded fonts.
        </p>
        <label class="field"
          ><span class="hidden">Search fonts</span
          ><input
            id="font-search"
            type="search"
            aria-label="Search fonts"
            placeholder="Search font names"
            .value=${state.search}
            @input=${(e) => {
              state.search = e.target.value;
              state.limit = 60;
              draw();
            }}
        /></label>
        <div class="picker-filters" aria-label="Font categories">
          ${FILTER_CHIPS.map(
            ([value, label]) =>
              html`<button
                type="button"
                class="chip"
                aria-pressed=${state.filter === value ? "true" : "false"}
                @click=${() => {
                  state.filter = value;
                  state.limit = 60;
                  draw();
                }}
              >
                ${label}
              </button>`,
          )}
        </div>
      </div>
      <div
        class="font-results"
        @scroll=${(e) => handleResultsScroll(e, win.hasMore)}
      >
        ${picker !== "regular" && picker !== "rule" && picker !== "monospace"
          ? html`<div class="font-result">
              <button class="choose" @click=${() => void chooseFont("")}>
                <b
                  >${["bold", "italic"].includes(picker)
                    ? "Follow text category"
                    : "Use default typeface"}</b
                ><small
                  >${["bold", "italic"].includes(picker)
                    ? "Keep serif and sans-serif families distinct"
                    : `Use ${fontName(s.regular.family)}`}</small
                >
              </button>
            </div>`
          : nothing}${win.items.length
          ? win.items.map((f) => {
              const meta = f._meta || inspectFontEntry(f);
              return html`<div class="font-result">
                <button
                  class="choose"
                  @click=${() => void chooseFont(f.id)}
                  @pointerenter=${(e) => void previewResult(f, e.currentTarget)}
                  @focus=${(e) => void previewResult(f, e.currentTarget)}
                >
                  <span class="font-result-head">
                    <b>${f.family}</b>
                    ${meta.isVariable
                      ? html`<span
                          class="vf-pill"
                          title=${`Variable font (${meta.axes.join(", ")})`}
                          aria-label="Variable font"
                          >VF</span
                        >`
                      : nothing}
                  </span>
                  <small class="tabular-nums"
                    >${f.category} ·
                    ${f._categorySlug === "custom"
                      ? `On your device${meta.isVariable ? ` · ${meta.rangeLabel}` : ""}`
                      : `${meta.weightCount} ${meta.weightCount === 1 ? "weight" : "weights"}${meta.weightCount > 1 ? ` (${meta.rangeLabel})` : ""}${meta.hasItalic ? " · italic" : ""}`}</small
                  ></button
                ><button
                  class=${`icon-btn ${s.favourites.includes(f.id) ? "active" : ""}`}
                  aria-label=${`${s.favourites.includes(f.id) ? "Unsave" : "Save"} ${f.family}`}
                  aria-pressed=${s.favourites.includes(f.id) ? "true" : "false"}
                  @click=${() =>
                    change((x) => {
                      x.favourites = x.favourites.includes(f.id)
                        ? x.favourites.filter((v) => v !== f.id)
                        : [...x.favourites, f.id];
                    }, "Favourites updated")}
                >
                  ${s.favourites.includes(f.id) ? "★" : "☆"}
                </button>
              </div>`;
            })
          : empty(
              "No fonts found.",
              state.filter === "recent"
                ? "Fonts you select will appear here automatically."
                : "Try a different name or category.",
            )}
        ${win.hasMore
          ? html`<div style="text-align:center;padding:15px">
              ${btn("Show more", () => {
                state.limit += 60;
                draw();
              })}
            </div>`
          : nothing}
      </div>
      <div class="picker-footer">
        <span class="tabular-nums"
          >${win.total.toLocaleString()} results · Hover or focus to
          preview</span
        >${btn("Done", closePicker, "text")}
      </div>
    </section>
  </div>`;
}
