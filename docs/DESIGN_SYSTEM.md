# SmartFridge — Design system (7.8.1–7.8.2)

## Visual direction
Dark & Modern with a bento dashboard and native-inspired mobile navigation.
Default dark; dashboard also offers light and system preferences, stored locally.
Other operational pages retain dark styling until their own redesign. Do not enable
the light theme globally before migrating their hard-coded colors.

## Tokens
Defined in `frontend/src/styles/design-system.css`:
- `--sf-bg`: app background (#101713 in dark).
- `--sf-surface`, `--sf-elevated`, `--sf-border`: surface hierarchy.
- `--sf-text`, `--sf-muted`: typography hierarchy.
- `--sf-accent`, `--sf-on-accent`: primary actions.
- `--sf-warning`, `--sf-danger`, `--sf-info`: semantic states.
- `--sf-track`, `--sf-chart-bar`: chart contrast.
- `--sf-radius`, `--sf-shadow`: consistent cards.

Use system fonts, semantic headings, visible keyboard focus and textual labels
alongside status colors. Shared SVG icons in SfIcon.jsx require no library.
Prefer controls with at least 44px touch targets.

## Navigation and layout
Header: brand, notifications with unread count, settings; theme selector on Home.
Desktop: five primary destinations in top navigation.
Mobile (<=760px): fixed bottom navigation with central scan action and safe area.
Dashboard: quick actions, inventory, alerts, expiry, recommendations, locations,
nutrition. Desktop (>=1000px): 12-column grid. All widgets retain independent
requests, error states, refresh and links. On narrow screens use a single column.

The nutrition donut represents estimated energy share from the three macros,
not progress toward a calorie goal. Hide it when distribution cannot be computed.
Keep the weekly chart interactive and preserve N/D.

## Validation
- Run Node and Python regression suites; build frontend.
- Check dark/light/system and preference persistence; verify other pages remain dark.
- Test 320px, 390px, tablet and desktop layouts; keyboard navigation and focus.
- Check all routes, unread badge, refresh, expiry filters, recommendations tabs,
  weekly nutrition selection, scanner and lot/consumption flows.
- Check fixed bottom bar and safe areas on real mobile browsers.
- No changes to backend, storage schema or API contracts.
