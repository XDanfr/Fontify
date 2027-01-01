const STYLE_ID = "fontify-tuning-style";
const appliedCache = new WeakMap();

/**
 * Synchronise Fontify's typography fine-tuning <style> element for a document or shadow root.
 * Avoids duplicate <style> elements and skips DOM mutations when CSS has not changed.
 */
export function syncTypographyStyle(root, css) {
  if (!root) return false;
  const previous = appliedCache.get(root) ?? null;
  if (previous === css) return false;

  const isDoc = root.nodeType === 9;
  const container = isDoc ? root.head || root.documentElement : root;
  if (!container) return false;

  const existing = root.querySelector
    ? root.querySelector(`style#${STYLE_ID}[data-fontify-owned="true"]`)
    : null;

  if (!css) {
    if (existing) existing.remove();
    appliedCache.set(root, "");
    return true;
  }

  let styleEl = existing;
  if (!styleEl) {
    const doc = isDoc ? root : root.ownerDocument || globalThis.document;
    styleEl = doc.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.setAttribute("data-fontify-owned", "true");
    container.appendChild(styleEl);
  }
  if (styleEl.textContent !== css) {
    styleEl.textContent = css;
  }
  appliedCache.set(root, css);
  return true;
}

export function clearTypographyStyle(root) {
  return syncTypographyStyle(root, "");
}
