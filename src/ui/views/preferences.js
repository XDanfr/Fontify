import { html } from "lit";
import { api, getSettings, saveSettings } from "../../api.js";
import {
  DEFAULTS,
  alias,
  exportBackupPayload,
  migrateBackupPayload,
} from "../../model.js";
import { customList, fontDB } from "../../fonts.js";
import { state, draw, tell, change, preview } from "../state.js";
import {
  hero,
  btn,
  switchControl,
  segmentedGroup,
  paletteSwitcher,
} from "../components.js";

async function exportSettings() {
  const customFonts = (await fontDB("getAll")).filter((f) => f.custom);
  const backup = exportBackupPayload(state.s, customFonts);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "fontify-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  tell("Backup exported (v2 JSON), including your custom fonts & site profiles");
}

async function restoreBackup(e) {
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 80 * 1024 * 1024)
      throw new Error("Backup is too large (80 MB limit).");
    const raw = JSON.parse(await file.text());
    const { settings: migrated, customFonts } = migrateBackupPayload(raw);
    if (
      !confirm(
        "Replace your settings with this backup? Existing custom fonts will stay in your library.",
      )
    )
      return;
    for (const f of customFonts) {
      const test = new FontFace(alias(f.id), `url(${f.data})`);
      await test.load();
    }
    for (const f of customFonts) await fontDB("put", f);
    await saveSettings(migrated);
    state.s = await getSettings();
    state.custom = await customList();
    await api.storage.local.set({ fontsChanged: Date.now() });
    draw();
    void preview();
    tell("Your collection is restored");
  } catch (error) {
    tell(error.message);
  } finally {
    e.target.value = "";
  }
}

async function clearCache() {
  const fonts = await fontDB("getAll");
  await Promise.all(
    fonts.filter((f) => !f.custom).map((f) => fontDB("delete", f.id)),
  );
  tell("Google font cache cleared. Custom fonts are safe.");
}

export function preferences() {
  const s = state.s;
  return html`${hero(
      "Preferences",
      "Personalise your M3 Expressive colour theme, motion feel, font downloads, and JSON backups.",
    )}
    <div class="card-stack">
      <div class="stack-item">
        <div class="panel-head">
          <h2>Expressive theme palette</h2>
          <p class="muted">
            Rich tonal Material 3 Expressive palettes with smooth effects
            transitions and guaranteed contrast.
          </p>
        </div>
        ${paletteSwitcher(s.palette, (id, name) =>
          change((x) => {
            x.palette = id;
          }, `${name} theme applied`),
        )}
      </div>

      <div class="stack-item">
        <div class="settings-row" style="padding-top:0">
          <div>
            <h3>Colour mode</h3>
            <p class="muted">
              Switch between Dark, Light, or follow your system preference.
            </p>
          </div>
          ${segmentedGroup({
            options: [
              { value: "dark", label: "Dark" },
              { value: "light", label: "Light" },
              { value: "auto", label: "System" },
            ],
            selected: s.theme,
            onSelect: (mode) =>
              change((x) => {
                x.theme = mode;
              }, "Theme updated"),
            ariaLabel: "Colour mode",
          })}
        </div>
        <div class="settings-row" style="padding-bottom:0">
          <div>
            <h3>Motion feel</h3>
            <p class="muted">
              Expressive uses bouncy M3E spatial springs; Calm uses crisp damped
              transitions.
            </p>
          </div>
          ${segmentedGroup({
            options: [
              { value: "expressive", label: "Expressive" },
              { value: "standard", label: "Calm" },
            ],
            selected: s.motion,
            onSelect: (motion) =>
              change((x) => {
                x.motion = motion;
              }, motion === "expressive" ? "Expressive springs enabled" : "Calm motion enabled"),
            ariaLabel: "Motion feel",
          })}
        </div>
      </div>

      <div class="stack-item">
        <div class="settings-row" style="padding-top:0">
          <div>
            <h3>Google Fonts downloads</h3>
            <p class="muted">
              Download selected fonts from Google. Turn off for cached and
              custom fonts only.
            </p>
          </div>
          ${switchControl("Allow Google Fonts downloads", s.onlineFonts, (v) =>
            change((x) => {
              x.onlineFonts = v;
            }),
          )}
        </div>
        <div class="settings-row" style="padding-bottom:0">
          <div>
            <h3>Downloaded font cache</h3>
            <p class="muted">
              Free up local storage. Files download again when you use them.
            </p>
          </div>
          ${btn("Clear cache", clearCache, "outlined")}
        </div>
      </div>
    </div>

    <div class="card-stack">
      <div class="stack-item">
        <h2>Import / export profiles</h2>
        <p class="muted" style="margin:10px 0 20px">
          Back up your settings, theme palette, per-site profiles, overrides,
          exceptions and custom font files as versioned JSON. Compatible with
          both v1 and v2 backups.
        </p>
        <div class="row">
          ${btn("Export backup", exportSettings, "filled")}${btn(
            "Import backup",
            () => document.getElementById("backup-file").click(),
          )}<input
            class="hidden"
            id="backup-file"
            type="file"
            accept="application/json,.json"
            @change=${restoreBackup}
          />
        </div>
      </div>

      <div class="stack-item">
        <div class="settings-row" style="padding:0">
          <div>
            <h3>Start fresh</h3>
            <p class="muted">
              Reset settings, site profiles and rules. Keep uploaded fonts.
            </p>
          </div>
          ${btn(
            "Reset settings",
            () => {
              if (
                confirm(
                  "Reset your typography, exceptions and overrides? Uploaded fonts will stay.",
                )
              )
                void change((x) => {
                  Object.assign(x, structuredClone(DEFAULTS));
                }, "Settings reset");
            },
            "outlined",
          )}
        </div>
      </div>
    </div>

    <div class="card-stack">
      <div class="stack-item">
        <h2>About Fontify</h2>
        <p class="muted" style="margin:12px 0">
          Fontify ${FONTIFY_VERSION} · MIT licensed · Built with Material 3
          Expressive components.
        </p>
        <p class="muted">
          No analytics. No accounts. No browsing history stored. Your settings
          and font files stay in this browser. Downloading a Google font sends
          its family and style to Google, along with normal network information.
          It sends no selected text or page URL.
        </p>
        <p class="note">
          Fontify works on normal web pages, including dynamically added text
          and open shadow roots. Browser pages, extension stores, PDF viewers,
          canvas text and closed shadow roots are outside its reach. Page fonts
          are changed only after a replacement font loads successfully.
        </p>
        <div class="row" style="margin-top:20px">
          <a
            href="https://github.com/XDanfr/Fontify"
            target="_blank"
            rel="noopener noreferrer"
            >Source & feedback ↗</a
          ><a
            href="https://matraic.github.io/m3e/"
            target="_blank"
            rel="noopener noreferrer"
            >M3E ↗</a
          >
        </div>
      </div>
    </div>`;
}
