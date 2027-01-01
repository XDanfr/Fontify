import { api, getSettings, saveSettings } from "./api.js";
import { fontDB, fetchGoogleFont } from "./fonts.js";
import {
  DEFAULTS,
  fontKey,
  extractHostname,
  toggleSiteException,
  badgeStateForTab,
} from "./model.js";

const inflight = new Map();
let cataloguePromise = null;

function getCatalogueMap() {
  if (!cataloguePromise) {
    cataloguePromise = fetch(api.runtime.getURL("catalogue.json"))
      .then((r) => r.json())
      .then((data) => new Map(data.families.map((f) => [f.family, f])))
      .catch((error) => {
        cataloguePromise = null;
        throw error;
      });
  }
  return cataloguePromise;
}

async function font(message) {
  const s = await getSettings();
  if (message.family.startsWith("custom:")) {
    const f = await fontDB("get", message.family);
    if (!f) throw new Error("Custom font is missing.");
    return [
      {
        data: f.data,
        weight: f.weight || "400",
        style: f.style || "normal",
      },
    ];
  }
  const catalogueMap = await getCatalogueMap();
  const entry = catalogueMap.get(message.family);
  if (!entry) throw new Error("Choose a font from the catalogue.");
  if (!entry.styles.includes(message.style))
    message = { ...message, style: entry.styles[0] };
  const availableWeights =
    message.style === "italic"
      ? entry.italicWeights || entry.weights
      : entry.weights;
  if (availableWeights.length && !availableWeights.includes(message.weight)) {
    const weight = availableWeights.reduce((nearest, value) =>
      Math.abs(value - message.weight) < Math.abs(nearest - message.weight)
        ? value
        : nearest,
    );
    message = { ...message, weight };
  }
  const cached = await fontDB(
    "get",
    fontKey(message.family, message.weight, message.style),
  );
  if (cached) return cached.faces;
  if (!s.onlineFonts)
    throw new Error(
      "Downloads are paused. Use a cached or custom font, or enable Google Fonts downloads.",
    );
  return fetchGoogleFont(message);
}

async function pruneRequests() {
  const stored = await api.storage.local.get(null);
  const stale = Object.keys(stored).filter(
    (key) =>
      key.startsWith("request:") &&
      (!stored[key]?.created || Date.now() - stored[key].created > 3600000),
  );
  if (stale.length) await api.storage.local.remove(stale);
}
void pruneRequests().catch((error) =>
  console.debug("Fontify request cleanup:", error.message),
);

async function menus() {
  await api.contextMenus.removeAll();
  api.contextMenus.create({
    id: "fontify",
    title: "Fontify",
    contexts: ["selection"],
  });
  for (const [id, title] of [
    ["font", "Override this font…"],
    ["block", "Override this text / code block…"],
    ["preserve", "Keep this font unchanged"],
  ]) {
    api.contextMenus.create({
      id,
      parentId: "fontify",
      title,
      contexts: ["selection"],
    });
  }
}

async function updateBadgeForTab(tab, settings) {
  if (!api.action?.setBadgeText || !tab?.id) return;
  try {
    const s = settings || (await getSettings());
    const badge = badgeStateForTab(s, tab.url || "");
    await api.action.setBadgeText({ tabId: tab.id, text: badge.text });
    if (badge.text && api.action.setBadgeBackgroundColor) {
      await api.action.setBadgeBackgroundColor({
        tabId: tab.id,
        color: badge.color,
      });
    }
    if (badge.text && api.action.setBadgeTextColor) {
      await api.action.setBadgeTextColor({ tabId: tab.id, color: "#FFFFFF" });
    }
  } catch (error) {
    console.debug("Fontify badge update:", error.message);
  }
}

async function syncActiveTabBadge(settings) {
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    if (tab) await updateBadgeForTab(tab, settings);
  } catch (error) {
    console.debug("Fontify active badge sync:", error.message);
  }
}

api.runtime.onInstalled.addListener(async () => {
  if (!(await api.storage.local.get("settings")).settings)
    await saveSettings(DEFAULTS);
  await menus();
  await syncActiveTabBadge();
});

api.runtime.onStartup.addListener(async () => {
  await menus();
  await syncActiveTabBadge();
});

if (api.commands?.onCommand) {
  api.commands.onCommand.addListener(async (command, tab) => {
    if (command !== "toggle-site-fontify") return;
    try {
      const targetTab =
        tab ||
        (await api.tabs.query({ active: true, currentWindow: true }))[0];
      const host = extractHostname(targetTab?.url);
      if (!host) return;
      const settings = await getSettings();
      const result = toggleSiteException(settings, host);
      if (!result.changed) return;
      await saveSettings(settings);
      await updateBadgeForTab(targetTab, settings);
    } catch (error) {
      console.warn("Fontify shortcut toggle:", error.message);
    }
  });
}

if (api.tabs?.onActivated) {
  api.tabs.onActivated.addListener(async ({ tabId }) => {
    try {
      const tab = await api.tabs.get(tabId);
      await updateBadgeForTab(tab);
    } catch {
      /* Ignore transient or closed tabs. */
    }
  });
}

if (api.tabs?.onUpdated) {
  api.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.url || changeInfo.status === "complete") {
      await updateBadgeForTab(tab);
    }
  });
}

if (api.storage?.onChanged) {
  api.storage.onChanged.addListener(async (changes, area) => {
    if (area === "local" && changes.settings) {
      await syncActiveTabBadge();
    }
  });
}

api.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type !== "font") return;
  if (
    typeof message.family !== "string" ||
    message.family.length > 200 ||
    ![100, 200, 300, 400, 500, 600, 700, 800, 900].includes(+message.weight) ||
    !["normal", "italic"].includes(message.style)
  ) {
    respond({ error: "Invalid font request." });
    return;
  }
  const key = fontKey(message.family, message.weight, message.style);
  (async () => {
    try {
      if (!inflight.has(key)) {
        inflight.set(
          key,
          font(message).finally(() => inflight.delete(key)),
        );
      }
      const faces = await inflight.get(key);
      respond({ faces });
    } catch (error) {
      respond({ error: error.message });
    }
  })();
  return true;
});

api.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    const target = await api.tabs.sendMessage(
      tab.id,
      { type: "describe" },
      { frameId: info.frameId || 0 },
    );
    if (!target) return;
    if (info.menuItemId === "preserve") {
      const s = await getSettings();
      if (!s.exceptions.fonts.includes(target.family))
        s.exceptions.fonts.push(target.family);
      await saveSettings(s);
      return;
    }
    const id = crypto.randomUUID();
    await api.storage.local.set({
      [`request:${id}`]: {
        ...target,
        kind: info.menuItemId,
        tabId: tab.id,
        created: Date.now(),
      },
    });
    await api.tabs.create({
      url: api.runtime.getURL(`options.html#override=${id}`),
    });
  } catch (error) {
    console.warn("Fontify context action:", error.message);
  }
});
