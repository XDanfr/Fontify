import { html, nothing } from "lit";
import { state, draw, change, closeEditor } from "../state.js";
import { btn, fontButton, weightSelect } from "../components.js";

export function editDialog() {
  const editing = state.editing;
  if (!editing) return nothing;
  return html`<div class="dialog">
    <section
      class="picker"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-title"
    >
      <div class="picker-head">
        <h2 id="edit-title">Refine your override</h2>
        <p class="muted">${editing.target} · ${editing.site}</p>
        <label class="field"
          ><span>Replacement typeface</span>${fontButton(
            "rule",
            state.ruleFamily,
          )}</label
        ><label class="field"
          ><span>Weight</span>${weightSelect(
            state.ruleWeight,
            (v) => {
              state.ruleWeight = v;
              draw();
            },
            state.ruleFamily,
          )}</label
        >
        <div class="row" style="margin-top:20px">
          ${btn(
            "Save changes",
            async () => {
              const id = editing.id;
              await change((x) => {
                const rule = x.rules.find((r) => r.id === id);
                if (rule) {
                  rule.family = state.ruleFamily;
                  rule.weight = state.ruleWeight;
                }
              }, "Override updated");
              closeEditor();
            },
            "filled",
          )}${btn("Cancel", closeEditor, "text")}
        </div>
      </div>
    </section>
  </div>`;
}
