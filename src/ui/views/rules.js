import { html, nothing } from "lit";
import { api } from "../../api.js";
import {
  state,
  draw,
  tell,
  change,
  fontName,
  editingRule,
} from "../state.js";
import {
  hero,
  btn,
  switchControl,
  fontButton,
  weightSelect,
  empty,
} from "../components.js";

async function saveRule() {
  const request = state.request;
  if (!request) return;
  const kind = state.ruleKind;
  if (kind === "block" && request.shadow)
    return tell(
      "Persistent block selectors cannot reach inside a shadow root. Choose a font-family override instead.",
    );
  await change((x) => {
    x.rules.push({
      id: crypto.randomUUID(),
      kind,
      target: kind === "font" ? request.family : request.selector,
      site: kind === "block" || state.ruleScope === "site" ? request.site : "*",
      family: state.ruleFamily,
      weight: state.ruleWeight,
      label: request.text,
    });
  }, "Override saved. Return to your page to see it.");
  await api.storage.local.remove(`request:${state.requestId}`);
  state.request = null;
  history.replaceState(null, "", "options.html");
  state.section = "rules";
  draw();
}

function composer() {
  const request = state.request;
  return request
    ? html`<section class="panel override-panel">
        <p class="eyebrow">Selected text</p>
        <h2>Override ${request.family}</h2>
        <p class="muted">Selected on ${request.site}</p>
        <blockquote>${request.text}</blockquote>
        <div class="two-col">
          <label class="field"
            ><span>What should change?</span
            ><select
              .value=${state.ruleKind}
              @change=${(e) => {
                state.ruleKind = e.target.value;
                draw();
              }}
            >
              <option value="font" ?selected=${state.ruleKind === "font"}>
                Every occurrence of this font
              </option>
              <option value="block" ?selected=${state.ruleKind === "block"}>
                Only this text / code block
              </option>
            </select></label
          ><label class="field"
            ><span>Where?</span
            ><select
              .value=${state.ruleScope}
              ?disabled=${state.ruleKind === "block"}
              @change=${(e) => {
                state.ruleScope = e.target.value;
              }}
            >
              <option value="site" ?selected=${state.ruleScope === "site"}>
                This website
              </option>
              <option value="global" ?selected=${state.ruleScope === "global"}>
                All websites
              </option>
            </select></label
          ><label class="field"
            ><span>Replacement typeface</span>${fontButton(
              "rule",
              state.ruleFamily,
            )}</label
          ><label class="field"
            ><span>Replacement weight</span>${weightSelect(
              state.ruleWeight,
              (v) => {
                state.ruleWeight = v;
                draw();
              },
              state.ruleFamily,
            )}</label
          >
        </div>
        <p class="note">
          An explicit override can restyle code and monospace text. A block rule
          follows its CSS selector; major changes to the page layout may require
          recreating it. Exceptions still win.
        </p>
        <div class="row">
          ${btn("Save override", saveRule, "filled")}${btn(
            "Cancel",
            async () => {
              await api.storage.local.remove(`request:${state.requestId}`);
              state.request = null;
              history.replaceState(null, "", "options.html");
              draw();
            },
            "text",
          )}
        </div>
      </section>`
    : nothing;
}

function siteProfilesCard() {
  const entries = Object.entries(state.s.siteProfiles || {});
  return html`<div class="stack-item">
    <div class="panel-head row between">
      <div>
        <h2>Per-site typography profiles</h2>
        <p class="muted" style="margin-top:6px">
          Toggle or delete custom scale, line-height, and spacing rules for
          individual websites.
        </p>
      </div>
      <span class="pill tabular-nums">${entries.length}</span>
    </div>
    <div class="list">
      ${entries.length
        ? entries.map(
            ([host, profile]) => html`<div class="list-item">
              <div class="details">
                <strong>${host}</strong>
                <p class="muted tabular-nums">
                  Scale ${profile.scale ?? 100}% · Line
                  ${profile.lineHeight > 0
                    ? profile.lineHeight.toFixed(2)
                    : "Auto"}
                  · Track
                  ${profile.letterSpacing
                    ? `${profile.letterSpacing > 0 ? "+" : ""}${profile.letterSpacing.toFixed(3)}em`
                    : "0em"}
                  ${profile.regular ? ` · ${fontName(profile.regular)}` : ""}
                </p>
              </div>
              <div class="row">
                ${switchControl(
                  `Enable profile for ${host}`,
                  profile.enabled !== false,
                  (v) =>
                    change((x) => {
                      if (x.siteProfiles[host])
                        x.siteProfiles[host].enabled = v;
                    }, v ? `${host} profile enabled` : `${host} profile paused`),
                )}
                ${btn("Tune", () => {
                  state.tuningScope = "site";
                  state.tuningSiteHost = host;
                  state.section = "typography";
                  draw();
                })}
                <button
                  class="icon-btn"
                  aria-label=${`Delete site profile ${host}`}
                  @click=${() =>
                    change((x) => {
                      delete x.siteProfiles[host];
                      if (state.tuningSiteHost === host)
                        state.tuningSiteHost = "";
                    }, `Removed profile for ${host}`)}
                >
                  ×
                </button>
              </div>
            </div>`,
          )
        : empty(
            "No per-site profiles yet",
            "Switch to Per-site tuning in Typography or from the popup on any website.",
            "◎",
          )}
    </div>
  </div>`;
}

export function rules() {
  const s = state.s;
  return html`${hero(
      "Overrides & site rules",
      "Fine-tune a font family, a single block, or per-site typography profiles. Your latest matching rule takes priority.",
    )}${composer()}
    <div class="card-stack">
      <div class="stack-item">
        <div class="panel-head row between">
          <div>
            <h2>Saved overrides</h2>
            <p class="muted" style="margin-top:6px">
              Highlight text on any page, then right-click → Fontify to create
              one.
            </p>
          </div>
          <span class="pill tabular-nums">${s.rules.length}</span>
        </div>
        <div class="list">
          ${s.rules.length
            ? [...s.rules].reverse().map(
                (r) =>
                  html`<div class="list-item">
                    <div class="details">
                      <strong
                        >${r.kind === "font" ? r.target : "Text / code block"} →
                        ${fontName(r.family)}</strong
                      >
                      <p class="muted tabular-nums">
                        ${r.site === "*" ? "Every website" : r.site} · Weight
                        ${r.weight} ·
                        ${r.kind === "font" ? "Font family" : r.target}
                      </p>
                      <p class="muted">${r.label || ""}</p>
                    </div>
                    <div class="row">
                      ${btn("Edit", () => {
                        editingRule(r);
                      })}<button
                        class="icon-btn"
                        aria-label=${`Remove override ${r.target}`}
                        @click=${() =>
                          change((x) => {
                            x.rules = x.rules.filter(
                              (item) => item.id !== r.id,
                            );
                          }, "Override removed")}
                      >
                        ×
                      </button>
                    </div>
                  </div>`,
              )
            : empty(
                "No saved overrides yet",
                "Select some text, right-click, and choose whether to replace its font family or just that text or code block.",
                "↳",
              )}
        </div>
      </div>

      ${siteProfilesCard()}
    </div>`;
}
