import "@m3e/web/theme";
import "@m3e/web/button";
import "@m3e/web/switch";
import "@m3e/web/icon-button";
import "@m3e/web/shape";
import { html, render, nothing } from "lit";
import { api, getSettings } from "./api.js";
import { customList } from "./fonts.js";
import { getPalette } from "./presets.js";
import {
  state,
  popup,
  onDraw,
  draw,
  closePicker,
  closeEditor,
  preview,
  refreshCustomFonts,
  refreshSettings,
} from "./ui/state.js";
import { header, navIcon, btn } from "./ui/components.js";
import { popupView } from "./ui/views/popup.js";
import { typography } from "./ui/views/typography.js";
import { library } from "./ui/views/library.js";
import { exceptions } from "./ui/views/exceptions.js";
import { rules } from "./ui/views/rules.js";
import { preferences } from "./ui/views/preferences.js";
import { pickerDialog } from "./ui/views/picker.js";
import { editDialog } from "./ui/views/editor.js";

document.body.classList.toggle("popup", popup);
document.body.classList.toggle(
  "toolbar-popup",
  popup && api.extension.getViews({ type: "popup" }).includes(window),
);

const app = document.getElementById("app");
const nav = [
  ["typography", "text_fields", "Typography"],
  ["library", "collections_bookmark", "Font library"],
  ["exceptions", "block", "Exceptions"],
  ["rules", "tune", "Overrides"],
  ["preferences", "settings", "Preferences"],
];
const sections = { typography, library, exceptions, rules, preferences };

function renderApp() {
  const s = state.s;
  const palette = getPalette(s.palette);
  render(
    html`<m3e-theme
      color=${palette.color}
      variant=${palette.variant}
      motion=${s.motion}
      scheme=${s.theme}
      strong-focus
      data-motion=${s.motion}
      ><div class="shell" ?inert=${!!(state.picker || state.editing)}>
        ${header()}${state.initError
          ? html`<section class="panel" role="alert">
              <h2>Fontify could not open</h2>
              <p class="muted">${state.initError}</p>
              ${btn("Try again", () => void init(), "filled")}
            </section>`
          : !state.ready
            ? html`<p class="muted" role="status">
                Loading your settings and font library…
              </p>`
            : popup
              ? popupView()
              : html`<div class="layout">
                  <aside>
                    <nav class="nav" aria-label="Settings">
                      ${nav.map(
                        ([id, icon, label]) =>
                          html`<button
                            aria-current=${state.section === id
                              ? "page"
                              : "false"}
                            @click=${() => {
                              state.section = id;
                              draw();
                              void preview();
                            }}
                          >
                            ${navIcon(icon)}<span>${label}</span>
                          </button>`,
                      )}
                    </nav>
                    <p class="nav-note muted">
                      Changes save automatically.<br /><br /><span
                        class="footer-credit"
                        >Fontify · By XDan</span
                      >
                    </p>
                  </aside>
                  <main>${sections[state.section]()}</main>
                </div>`}
      </div>
      ${state.editing && !state.picker
        ? editDialog()
        : nothing}${pickerDialog()}${state.toast
        ? html`<div class="toast" role="status">${state.toast}</div>`
        : nothing}</m3e-theme
    >`,
    app,
  );
}

onDraw(renderApp);

document.addEventListener("keydown", (e) => {
  if ((state.picker || state.editing) && e.key === "Escape") {
    if (state.picker) closePicker();
    else closeEditor();
  }
  if ((state.picker || state.editing) && e.key === "Tab") {
    const modal = document.querySelector("[role=dialog]");
    if (!modal) return;
    const focusable = [
      ...modal.querySelectorAll("button,input,select,m3e-button"),
    ].filter((el) => !el.disabled && !el.hasAttribute("disabled"));
    const first = focusable[0],
      last = focusable.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  }
});

api.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;
  if (changes.settings) await refreshSettings();
  if (changes.fontsChanged) await refreshCustomFonts();
});

async function init() {
  state.initError = "";
  draw();
  try {
    state.s = await getSettings();
    const rawCatalogue = await (
      await fetch(api.runtime.getURL("catalogue.json"))
    ).json();
    state.catalogueIndex.setFamilies(rawCatalogue.families);
    state.custom = await customList();
    if (popup) {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      if (tab?.url && /^https?:/.test(tab.url)) {
        state.activeSite = new URL(tab.url).hostname;
        try {
          state.status = await api.tabs.sendMessage(tab.id, { type: "status" });
        } catch {
          state.status = null;
        }
      }
    } else {
      state.requestId =
        new URLSearchParams(location.hash.slice(1)).get("override") || "";
      if (state.requestId) {
        const stored = await api.storage.local.get(
          `request:${state.requestId}`,
        );
        state.request = stored[`request:${state.requestId}`];
        if (state.request && Date.now() - state.request.created < 3600000) {
          state.ruleKind = state.request.kind;
          state.ruleFamily = state.s.regular.family;
          state.ruleWeight = state.s.regular.weight;
          state.ruleScope = "site";
          state.section = "rules";
        } else {
          state.request = null;
          await api.storage.local.remove(`request:${state.requestId}`);
        }
      } else {
        state.request = null;
      }
    }
    state.ready = true;
    draw();
    void preview();
  } catch (error) {
    state.initError = error.message;
    draw();
  }
}

if (!popup) window.addEventListener("hashchange", () => void init());
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
  if (state.s.theme === "auto") draw();
});

draw();
void init();
