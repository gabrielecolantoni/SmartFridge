# SmartFridge — Design system (7.8.1–7.8.2)

## Visual direction
Neutral Dark (graphite and muted blue) with a bento dashboard and native-inspired mobile navigation. Green is reserved for positive states and macro differentiation.
Default dark; dashboard also offers light and system preferences, stored locally.
Other operational pages retain dark styling until their own redesign. Do not enable
the light theme globally before migrating their hard-coded colors.

## Tokens
Defined in `frontend/src/styles/design-system.css`:
- `--sf-bg`: app background (#111318 in dark).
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
requests, error states, refresh and links. On screens up to 760px, show only a compact inventory/expiry summary and collapsed disclosures for detailed widgets. Desktop retains the full grid. The mobile bar replaces redundant quick actions. Widgets stay mounted so refresh and state continue to work.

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

## Inventory refinement (7.8.3.1)
Search and product/lot view controls stay visible; advanced filters collapse on mobile, with an active-filter count. Product cards retain expandable lots and all existing FEFO/manual consumption and edit actions. Use semantic success, warning and danger colors for expiry labels. Legacy pages share neutral colors; layout redesigns are separate milestones.


## Scanner and shared lot form (7.8.3.2)
The camera preview keeps its video element mounted and uses a visual, non-cropping
reticle. After selection or lookup success/unknown, hide the inactive preview to
prioritize product details and lot entry. Start/stop remains user-controlled.
Camera settings and manual barcode entry are disclosures; barcode-free products
remain a direct action. Manual entry remains open on lookup failure.
Camera discovery is disabled during scanning; guard pending camera acquisition
against overlapping starts. Torch support is deferred until device capability
testing. The shared lot form uses neutral tokens, decimal quantity input,
explicit optional expiry and disabled fields during saving. No API payload changes.


## Consumption and nutrition (7.8.3.3)
Use the selected nutrition period's server totals and the existing macro
distribution helper; the ring shows estimated energy shares (4-4-9), never
a calorie goal. Show daily energy bars for periods of 2–31 calendar days,
with explicit N/D for missing values and the full daily table available for
all valid periods. History filters are independent from nutrition period
selection. Group already filtered and sorted operations/events by Rome
calendar date, never split a FEFO operation. Keep detailed metrics, event
identifiers, movement details and cancellation actions in disclosures.
Cancellation confirmation, reload and API contracts remain unchanged.
Local frontend backup directories are ignored by Git.


## Product catalog (7.8.3.4)
Use compact, fully clickable product cards with accessible native buttons, a
fixed-size lazy-loaded product thumbnail and an icon fallback for missing,
unsupported or failed image URLs. Catalog thumbnails accept HTTPS without
embedded credentials and suppress the referrer; existing stored URLs are
not changed. Search stays visible; advanced filters collapse at <=760px
and display an active-filter count. Desktop uses a responsive card grid.
Keep all catalog statistics, details, create/edit and lot-entry workflows.
In OFF comparison, show actionable differences and nutrition basis conflicts
first; unchanged or unavailable fields are accessible via an explicit toggle.
The selection, confirmation and PATCH safeguards remain unchanged.
No API or database changes.


## Settings, notifications and categories (7.8.3.5)
Settings exposes the existing local Dashboard theme and pre-warning preference
(not the fixed 7-day automatic alerts threshold). Category names and optional
durations are shared through GET/PUT /categories and the additive SQLite
category_rules table, created by existing startup create_all. The list includes
standard names, categories on products and persisted custom rules. Matching
ignores surrounding spaces and case; existing product strings are unchanged.
All initial durations are null. Configure whole days 1–3650, or leave empty
to disable. A custom category entered in a product form appears in the list
after saving the product; a category created in Settings is persisted independently.
No rename/delete or bulk product recategorization yet.

The shared lot form computes a suggested date from purchase date + configured
days, using calendar arithmetic. Manual changes (including clearing the date)
take precedence until a new lot is entered or the user restores the estimate.
Rules are read when opening the form; existing batches are not updated.
Estimates are labeled in the form, but the saved batch retains the original
expiry_date field only; there is no persisted estimate provenance yet.
These are user-defined reminders, not validated food safety lifetimes.
The date on packaging takes precedence. If the rule endpoint fails, manual lot
entry remains available. API callers can still explicitly supply a date or null.
