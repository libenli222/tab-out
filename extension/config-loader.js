/**
 * Loads the optional personal config before the dashboard app.
 *
 * Manifest V3 blocks inline event handlers, so the missing-config fallback
 * must be registered from this packaged script instead of index.html.
 */
'use strict';

(() => {
  let appLoaded = false;

  function loadApp() {
    if (appLoaded) return;
    appLoaded = true;

    const appScript = document.createElement('script');
    appScript.src = 'app.js';
    document.body.appendChild(appScript);
  }

  const configScript = document.createElement('script');
  configScript.src = 'config.local.js';
  configScript.addEventListener('load', loadApp, { once: true });
  configScript.addEventListener('error', loadApp, { once: true });
  document.body.appendChild(configScript);
})();
