# HPE Financial Services Prototype

A static prototype that opens on the HPE Financial Services login design and transitions to a reusable application shell. The shell is based on the reference layout without copying its dashboard content or sample data.

## Run locally

Install Node.js 20 or later, then run `npm install` and `npm run dev`. Open <http://127.0.0.1:4173>. Set `PORT` to use a different local port. For browser tests, run `npx playwright install chromium` once, then `npm test`.

## Build the next prototype

- Replace the neutral sections and labels in `src/navigation.js` with the application's navigation. Navigation links currently point to the main canvas as placeholders; connect them to real destinations when screens exist.
- The initial sign-in screen in `index.html` uses local Figma-exported branding, a muted looping background video, and its static poster fallback. The video can be paused and is not played when reduced motion is requested. Sign in opens the sample shell; it does not authenticate. Registration and access-request actions are placeholders.
- Replace the placeholder inside the shell's `main` in `index.html` with the new page. The right `aside` is a non-modal area for contextual content.
- Adjust the color, spacing, sizing, type and motion variables at the top of `styles.css`. HPE Graphik is loaded from HPE's hosted font service using the `"HPE Graphik", Arial, sans-serif` stack; proprietary font files are not included.
- `src/app.js` handles the static login transition, navigation disclosure, filtering, the side panel and light/dark theme. The filter only searches the placeholder navigation; it is not a backend search.

The desktop shell has a fixed-width rail, a collapsible local navigation area, a flexible main frame and a dismissible right panel. On narrow screens the regions reflow vertically beside the rail. Controls support keyboard focus, reduced motion and forced colors. Check contrast and keyboard behavior whenever tokens or interactions change; this foundation alone is not a WCAG conformance claim.
