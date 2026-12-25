/**
 * Tab behaviour shared by the pages with a `role="tablist"` (WAI-ARIA tabs
 * pattern): one tab stop, arrow keys, Home and End. A link to an element inside
 * a hidden panel opens that panel first, so in-page anchors keep working.
 */
export function setupTabs(root: ParentNode): void {
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const panelOf = (tab: HTMLButtonElement) =>
    document.getElementById(tab.getAttribute("aria-controls") ?? "");
  const activate = (tab: HTMLButtonElement) => {
    for (const t of tabs) {
      const active = t === tab;
      t.setAttribute("aria-selected", String(active));
      t.tabIndex = active ? 0 : -1;
      const panel = panelOf(t);
      if (panel) panel.hidden = !active;
    }
  };
  const openHash = () => {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const tab = target && tabs.find((t) => panelOf(t)?.contains(target));
    if (!tab) return;
    activate(tab);
    target.scrollIntoView();
  };
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => activate(tab));
    tab.addEventListener("keydown", (event) => {
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index - 1 + tabs.length) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      const to = next === undefined ? undefined : tabs[next];
      if (!to) return;
      event.preventDefault();
      activate(to);
      to.focus();
    });
  }
  const first = tabs[0];
  if (first) activate(first);
  openHash();
  window.addEventListener("hashchange", openHash);
}
