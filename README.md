# HPE Financial Services Prototype

A static prototype that opens on the HPE Financial Services login design and transitions to a reusable application shell. The shell is based on the reference layout without copying its dashboard content or sample data.

## Run locally

Install Node.js 20 or later, then run `npm install`. For password-free local sign-in, create the ignored file `.local-prototype.json` in the project root with `{"skipPassword": true}`, run `npm run dev`, and open <http://127.0.0.1:4173>. This setting applies only to the loopback preview server, not GitHub Pages. Set `PORT` to use a different local port. For browser tests, run `npx playwright install chromium` once, then `npm test`.

To test the password prompt locally instead, set `DEMO_PASSWORD` before starting the server; it takes precedence over the local setting. To enter it without echoing it in a terminal, run the following and type the password when `read` waits for input:

```sh
read -rs DEMO_PASSWORD
export DEMO_PASSWORD
npm run dev
```

Without either configuration, the password check reports that it is unavailable.

For GitHub Pages, add `PASSWORD` in repository Settings → Secrets and variables → Actions, or as a `github-pages` environment secret, before deploying. The workflow supplies it to the build as `DEMO_PASSWORD` and fails if it is missing. **This is only a demo gate, not security:** the site and assets are public, the client-side check can be bypassed, and a password verifier is published and can be attacked offline. Do not reuse a sensitive password; use access-controlled hosting to protect content.

## Build the next prototype

- `src/navigation.js` contains the HPEFS side-menu sections, page labels, icons and signing badge from the content schema. The flyout follows the compact navigation design; Home and Support are working pages, while other destinations remain static placeholders.
- The initial sign-in screen in `index.html` uses local Figma-exported branding and a muted, looping background video. A still image appears if video playback fails; reduced-motion mode shows the plain background instead. The loop has no pause control and does not meet WCAG 2.2.2. Sign in prompts for the demo password before opening the sample shell; it does not authenticate or protect public files. Registration and access-request actions are placeholders.
- Browser and Apple touch icons are local copies of the HPE.com favicon assets.
- The dashboard, My Cases, and screenshot views have separate `main` elements in `index.html`; only the current page is exposed. The right `aside` is a non-modal area for contextual content.
- Adjust the color, spacing, sizing, type and motion variables at the top of `styles.css`. HPE Graphik is loaded from HPE's hosted font service using the `"HPE Graphik", Arial, sans-serif` stack; proprietary font files are not included.
- Dark backgrounds follow Figma node `6887:20369`: page/header `#1d1f27`, cards and the secondary-navigation flyout `#292d3a`, and icon rail `#363a46`. Light-mode surface colors are unchanged.
- The right panel keeps the page's surface color, with a 12px gutter in the surrounding shell color (`#292d3a` in dark mode, `#f7f7f7` in light mode) so its rounded edges remain visible. With the section flyout closed, the main frame's left corners share the rail backdrop rather than exposing a differently colored patch; the right-panel gutter is unchanged.
- The dashboard's Full page layout fills the available frame with 12/24/48px responsive gutters. KPI rows adapt to the number of visible cards, avoiding a 3+1 split; widgets use up to two columns, with a lone last widget spanning the row. The login header and content use a centered 1536px maximum.
- The Contracts and Documents table fits typical desktop and tablet cards; on narrower cards its labelled scroll region and visible hint expose the remaining columns to keyboard and pointer users.
- `src/app.js` handles the static login transition, section flyouts, page navigation, URL-fragment placeholders, Escape dismissal and focus return, the side panel and light/dark theme. Unimplemented destinations announce that they are unavailable in this static prototype.
- The Recent Support Cases arrow and the Support navigation link open My Cases, based on Figma node `8253:44565`. `src/cases.js` provides search, All/Active/Closed filters, and pagination (5/10/20 items per page). Resolved and Closed cases are grouped under Closed. The page uses the ten illustrative, cross-account records from Figma, independently of dashboard account selection; totals reflect those records rather than the design's placeholder 100 items. Case numbers in both the widget and page are non-interactive; Start a new case remains an explicit placeholder. Home, the header brand, and browser Back/Forward return between views without resetting dashboard data or widget settings. Unsaved widget changes require confirmation before opening My Cases.
- My Accounts starts with 34 of 950 illustrative customer accounts selected. Search covers the full set, while available accounts and search results load in batches of 100. Changes remain a draft until applied. Account selection aggregates sample KPI values and filters leases, invoices, asset requests, and contract documents; support cases remain contact-based. Invoice search remains invoice-only. Values are illustrative, not live financial data; selections and data are not persisted. Legacy screenshots remain fixed reference images.
- The Invoices summary shows visible and selected sample invoice counts, ordered by due date; searches update the visible count.
- Upcoming End of Lease lists expired agreements before those expiring soon, including when accounts are filtered.
- Sign-in selects Home in the navigation. Working legacy journey controls gain an outline and underline only on pointer hover; unavailable controls show an unavailable cursor, and decorative arrows remain non-interactive. Keyboard focus indicators stay visible.
- All KPI and widget header arrows share the exact 24x24 SVG from Figma node `8185:1696` in `assets/dashboard/widget-arrow.svg`. A CSS mask applies the existing light/dark link color without changing the SVG; hover cues and working destinations remain unchanged.
- The navigation rail shows labels on hover and keyboard focus; Escape dismisses them. Sign-in fades in the dashboard unless reduced motion is requested.
- The avatar opens a User menu with View profile, Switch user, and Sign out, using exact 24px user/group/logout SVGs from the HPE production icon library. The menu supports arrow keys, Home/End, Tab, Escape, and outside-click dismissal. Profile and user switching remain explicit placeholders. Sign out opens the responsive, theme-aware confirmation from Figma node `8303:9486`, initially focusing Remain signed in. Remain signed in, Close, and Escape dismiss it and return focus to the avatar. Confirming closes it before requesting a separate confirmation for unsaved widget changes; Keep editing or Escape cancels sign-out and preserves the edits. Confirmed discard proceeds to login, focusing its heading. Signing out of Odessa Partner Portal remains a separate action. This is a UI-only demo, not authentication; applied dashboard settings remain in memory for the next demo sign-in.
- The login visual scales with its column width, not viewport height. Its copy stays in the layout so short windows scroll naturally and narrow layouts grow to fit the text without clipping. Support and Inbox use the life-ring and envelope icons from the Figma navigation component.

The desktop shell has a 56px icon rail, a 264px collapsible section flyout, a flexible main frame and a dismissible right panel. On narrow screens the flyout overlays the dashboard while making obscured content inert. Controls support keyboard focus, Escape dismissal, reduced motion and forced colors. Check contrast and keyboard behavior whenever tokens or interactions change; this foundation alone is not a WCAG conformance claim.

## Legacy screenshot destinations

Editable image copies live in `assets/legacy/`. Replace them in place, keeping their names, and reopen the destination to see edits. Each opens within the shell with the header and sidebar visible; images keep their proportions without cropping. The first sidebar activation returns to the dashboard without performing the selected action. Escape returns to the dashboard and restores focus where possible. Image contents are static, not interactive.

| Dashboard control | Image |
| --- | --- |
| Active contracts KPI | `active-contracts.jpg` |
| Leasing Asset Requests → Purchase | `A--Clicks-on-Purchase---filter-button.jpg` |
| Leasing Asset Requests → Purchase for Germany | `UEOL-request.png` |
| Contracts and Documents → View documents | `Widget-Contract-and-Documents---view-document.jpg` |
| Upcoming End of Lease → agreement ellipsis → Purchase | `Widget Upcoming end of lease purchase.png` |
| Invoices → View all invoices | `Invoice-Journey.png` |

`Widget-Contract-and-Documents---view-document-part-1.jpg` is retained as a supplied reference but is not wired: it shows a filtered contract modal, not the Active Contracts landing table. `UEOL-request.png` replaces the renamed `B- Purchase lease request.png` for purchase-request details. The end-of-lease Purchase action uses the supplied asset-selection screenshot, `Widget Upcoming end of lease purchase.png`. Purchase remains the Leasing Asset Requests category, linking to the Purchase tab and individual purchase-request details as separate destinations.
