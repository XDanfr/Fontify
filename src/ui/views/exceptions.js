import { html } from "lit";
import { state, tell, change } from "../state.js";
import { hero, btn, empty } from "../components.js";

async function addException() {
  const type = document.getElementById("exception-type").value;
  let value = document.getElementById("exception-value").value.trim();
  if (!value) return tell("Enter an exception first.");
  if (type === "sites") {
    value = value
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    if (!/^(\*\.)?[a-z0-9.-]+(?::\d+)?$/.test(value))
      return tell("Use a hostname, such as example.com or *.example.com.");
  }
  if (type === "selectors") {
    try {
      document.querySelector(value);
    } catch {
      return tell("That CSS selector is invalid.");
    }
  }
  await change((x) => {
    if (!x.exceptions[type].includes(value)) x.exceptions[type].push(value);
  }, "Exception added");
  document.getElementById("exception-value").value = "";
}

export function exceptions() {
  const s = state.s;
  return html`${hero(
      "Exceptions",
      "Leave favourite sites, specific fonts, and selected page elements exactly as they are.",
    )}
    <div class="card-stack">
      <div class="stack-item">
        <h2>Add an exception</h2>
        <p class="muted" style="margin-top:8px">
          Exceptions always take priority over your saved overrides.
        </p>
        <div class="spacer"></div>
        <div class="form-grid">
          <label class="field"
            ><span>Exception type</span
            ><select id="exception-type">
              <option value="sites">Website</option>
              <option value="fonts">Font family</option>
              <option value="selectors">CSS selector</option>
            </select></label
          ><label class="field"
            ><span>Hostname, family, or selector</span
            ><input
              id="exception-value"
              placeholder="*.example.com"
              @keydown=${(e) => {
                if (e.key === "Enter") void addException();
              }} /></label
          >${btn("Add exception", addException, "filled")}
        </div>
        <p class="note">
          Website: <b>example.com</b> for one host, <b>*.example.com</b> for it
          and its subdomains. Font: the original family name, such as Arial.
          Selector: <b>.brand-name</b> or <b>#editor</b>, matched on every site.
        </p>
      </div>
    </div>

    <div class="card-stack">
      ${["sites", "fonts", "selectors"].map(
        (type, i) =>
          html`<div class="stack-item">
            <div class="panel-head row between">
              <h2>${["Websites", "Font families", "Page elements"][i]}</h2>
              <span class="pill tabular-nums"
                >${s.exceptions[type].length}</span
              >
            </div>
            <div class="list">
              ${s.exceptions[type].length
                ? s.exceptions[type].map(
                    (v) =>
                      html`<div class="list-item">
                        <span>${v}</span
                        ><button
                          class="icon-btn"
                          aria-label=${`Remove exception ${v}`}
                          @click=${() =>
                            change((x) => {
                              x.exceptions[type] = x.exceptions[type].filter(
                                (item) => item !== v,
                              );
                            }, "Exception removed")}
                        >
                          ×
                        </button>
                      </div>`,
                  )
                : empty(
                    "Nothing excluded here.",
                    [
                      "Pause a site from the popup, or add its hostname above.",
                      "Right-click selected text → Fontify → Keep this font unchanged.",
                      "Add a CSS selector to preserve matching elements and their descendants.",
                    ][i],
                    "⊘",
                  )}
            </div>
          </div>`,
      )}
    </div>`;
}
