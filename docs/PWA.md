# SmartFridge PWA (7.8.5)

Production build: npm run build runs Vite and scripts/build-pwa.mjs.
The script generates PNG icons (192, 512, maskable 512, Apple 180) and a
versioned service worker from built static resources. No extra dependencies.
Vite dev mode does not register a worker; use the production Caddy container
for install tests. Icon files are generated in dist, not committed binaries.

## HTTPS and installation
Keep the existing Caddy internal CA and named volumes. Use the same HTTPS
origin already configured (https://192.168.1.9 in the current repository).
The IP must match the server and certificate; the CA must be trusted by
each client/browser. Do not ignore certificate warnings or expose ports
to the public Internet. On iOS verify full trust for the installed root CA.
iPhone: Safari, Share, Add to Home Screen, Open as Web App if offered.
Android/desktop: browser installation menu or Settings install button when
the browser exposes beforeinstallprompt. Installation UI varies by browser.

## Caching and connectivity
Only generated static assets, icons, manifest and offline.html are cached.
All API requests, mutations and cross-origin requests bypass the worker;
Caddy marks API responses no-store. HTML navigation uses network first
(no stored index.html), falling back to offline.html on failure/5xx.
Missing static assets return 404 rather than SPA HTML. If the app is already
open, a health probe on foreground/online/offline events and every 30 seconds
while visible reports availability of the health endpoint, not database health.
Existing visible data can be stale. No offline database or write queue.
If a mutation loses its response, check the actual inventory/history before
retrying. No automatic replay. First offline launch requires a previously
installed active worker and cache; browsers can evict local resources.

## Updates
The build hash includes the worker template, index.html and all precached files.
A new worker waits until existing controlled windows are closed. Settings
can check updates; a banner reports a waiting version. Finish any unsaved
operations, close all app windows and browser tabs for this origin, reopen.
No forced reload or skipWaiting. Old SmartFridge caches are removed on activation.
Precache includes the lazy scanner chunk, so first worker install uses more
bandwidth even though scanner execution remains lazy.

## Validation
Run node --test frontend/tests/*.test.js. Build/redeploy frontend only.
Check manifest, sw.js and icon HTTP responses and service worker status
in DevTools. Install on actual Android/iOS/desktop clients. Check scanner,
categories, FEFO and normal operation; test offline navigation, existing
open app server failure, and reconnect. Verify that API responses never
appear in Cache Storage and mutations are not replayed. Test a new build
while an old controlled window is open, close it and verify activation.
No backend or database changes; push notifications are a separate milestone.
