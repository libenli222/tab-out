/**
 * background.js — Service Worker for Badge Updates
 *
 * Chrome's "always-on" background script for Tab Out.
 * It keeps the toolbar badge updated and powers the native/Tab Out switch.
 *
 * Since we no longer have a server, we query chrome.tabs directly.
 * The badge counts real web tabs (skipping chrome:// and extension pages).
 *
 * Color coding gives a quick at-a-glance health signal:
 *   Green  (#3d7a4a) → 1–10 tabs  (focused, manageable)
 *   Amber  (#b8892e) → 11–20 tabs (getting busy)
 *   Red    (#b35a5a) → 21+ tabs   (time to cull!)
 */

// ─── Badge updater ────────────────────────────────────────────────────────────

/**
 * updateBadge()
 *
 * Counts open real-web tabs and updates the extension's toolbar badge.
 * "Real" tabs = not chrome://, not extension pages, not about:blank.
 */
async function updateBadge() {
  try {
    const tabs = await chrome.tabs.query({});

    // Only count actual web pages — skip browser internals and extension pages
    const count = tabs.filter(t => {
      const url = t.url || '';
      return (
        !url.startsWith('chrome://') &&
        !url.startsWith('chrome-extension://') &&
        !url.startsWith('about:') &&
        !url.startsWith('edge://') &&
        !url.startsWith('brave://')
      );
    }).length;

    // Don't show "0" — an empty badge is cleaner
    await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });

    if (count === 0) return;

    // Pick badge color based on workload level
    let color;
    if (count <= 10) {
      color = '#3d7a4a'; // Green — you're in control
    } else if (count <= 20) {
      color = '#b8892e'; // Amber — things are piling up
    } else {
      color = '#b35a5a'; // Red — time to focus and close some tabs
    }

    await chrome.action.setBadgeBackgroundColor({ color });

  } catch {
    // If something goes wrong, clear the badge rather than show stale data
    chrome.action.setBadgeText({ text: '' });
  }
}

// ─── A/B new-tab mode switch ─────────────────────────────────────────────────

const TAB_OUT_URL = chrome.runtime.getURL('index.html');

function isNativeNewTab(url = '') {
  return (
    url === 'chrome://newtab/' ||
    url === 'chrome://new-tab-page/' ||
    url.startsWith('chrome://new-tab-page?')
  );
}

/** Replace a Tab Out tab with a real Chrome new tab. */
async function replaceWithNativeNewTab(tab) {
  const createProperties = { active: true };
  if (Number.isInteger(tab?.windowId)) createProperties.windowId = tab.windowId;
  if (Number.isInteger(tab?.index)) createProperties.index = tab.index;

  // Omitting url makes Chrome create its native New Tab Page. The manifest no
  // longer overrides it, so bookmarks and Chrome's default content remain.
  await chrome.tabs.create(createProperties);
  if (Number.isInteger(tab?.id)) await chrome.tabs.remove(tab.id);
}

chrome.action.onClicked.addListener(async (tab) => {
  try {
    const url = tab?.url || '';

    if (url === TAB_OUT_URL) {
      await replaceWithNativeNewTab(tab);
      return;
    }

    if (isNativeNewTab(url) && Number.isInteger(tab?.id)) {
      await chrome.tabs.update(tab.id, { url: TAB_OUT_URL });
      return;
    }

    // Never replace a page the user is reading.
    await chrome.tabs.create({ url: TAB_OUT_URL, active: true });
  } catch (error) {
    console.warn('[tab-out] Could not switch new-tab mode:', error);
  }
});

// ─── Event listeners ──────────────────────────────────────────────────────────

// Update badge when the extension is first installed
chrome.runtime.onInstalled.addListener(() => {
  updateBadge();
});

// Update badge when Chrome starts up
chrome.runtime.onStartup.addListener(() => {
  updateBadge();
});

// Update badge whenever a tab is opened
chrome.tabs.onCreated.addListener(() => {
  updateBadge();
});

// Update badge whenever a tab is closed
chrome.tabs.onRemoved.addListener(() => {
  updateBadge();
});

// Update badge when a tab's URL changes (e.g. navigating to/from chrome://)
chrome.tabs.onUpdated.addListener(() => {
  updateBadge();
});

// ─── Initial run ─────────────────────────────────────────────────────────────

// Run once immediately when the service worker first loads
updateBadge();
