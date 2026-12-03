# HPE Financial Services Prototype

A static prototype that opens on the HPE Financial Services login design and transitions to a reusable application shell. The shell is based on the reference layout without copying its dashboard content or sample data.

## Run locally

Install Node.js 20 or later, then run `npm install` and `npm run dev`. Open <http://127.0.0.1:4173>. Set `PORT` to use a different local port. For browser tests, run `npx playwright install chromium` once, then `npm test`.

## Build the next prototype

- `src/navigation.js` contains the HPEFS side-menu sections, page labels, icons and signing badge from the content schema. The flyout follows the compact navigation design; destinations outside the dashboard remain static placeholders.
- The initial sign-in screen in `index.html` uses local Figma-exported branding and a muted background video without a still-image fallback or poster. The video pauses after five seconds, retaining its current frame. Reduced-motion mode shows the plain background instead. Sign in opens the sample shell; it does not authenticate. Registration and access-request actions are placeholders.
- Replace the placeholder inside the shell's `main` in `index.html` with the new page. The right `aside` is a non-modal area for contextual content.
- Adjust the color, spacing, sizing, type and motion variables at the top of `styles.css`. HPE Graphik is loaded from HPE's hosted font service using the `"HPE Graphik", Arial, sans-serif` stack; proprietary font files are not included.
- `src/app.js` handles the static login transition, section flyouts, URL-fragment placeholders, Escape dismissal and focus return, the side panel and light/dark theme. Pages outside the dashboard announce that they are unavailable in this static prototype.
- Account selection aggregates sample KPI values and filters the displayed sample lease and invoice rows. These values are illustrative, not live financial data; selections and data are not persisted.
- The navigation rail shows labels on hover and keyboard focus; Escape dismisses them. Sign-in fades in the dashboard unless reduced motion is requested.
- The login visual scales with its column width, not viewport height. Its copy stays in the layout so short windows scroll naturally and narrow layouts grow to fit the text without clipping. Support and Inbox use the life-ring and envelope icons from the Figma navigation component.

The desktop shell has a 56px icon rail, a 264px collapsible section flyout, a flexible main frame and a dismissible right panel. On narrow screens the flyout overlays the dashboard while making obscured content inert. Controls support keyboard focus, Escape dismissal, reduced motion and forced colors. Check contrast and keyboard behavior whenever tokens or interactions change; this foundation alone is not a WCAG conformance claim.

## Legacy screenshot destinations

Editable PNG copies live in `assets/legacy/`. Replace them in place, keeping their names, and reopen the destination to see edits. Each opens in a full-viewport viewer without the dashboard chrome; images keep their proportions without cropping. Escape or **Back to dashboard** closes the viewer and restores focus. Image contents are static, not interactive.

| Dashboard control | Image |
| --- | --- |
| Leasing Asset Requests → Purchase | `A- Clicks on Purchase - filter button.png` |
| Leasing Asset Requests → Purchase for Germany | `B- Purchase lease request.png` |
| Contracts and Documents → View documents | `Widget Contract and Documents - view document.png` |
| Upcoming End of Lease → agreement ellipsis → Purchase | `Widget Upcoming end of lease purchase.png` |

`Widget Contract and Documents - view document part 1.png` is retained as a supplied reference but is not wired: it shows a filtered contract modal, not the requested Active Contracts landing table. The **Active Contracts** screenshot is still missing. **My Cases** remains pending its Figma design.
