# Prototype shell

A dependency-free static starting point for a new application. It captures the layout patterns of the reference shell without copying its dashboard content or branding assets.

## Run locally

Install Node.js 20 or later, then run `npm install` and `npm run dev`. Open <http://127.0.0.1:4173>. Set `PORT` to use a different local port. For browser tests, run `npx playwright install chromium` once, then `npm test`.

## Build the next prototype

- Replace the neutral sections and labels in `src/navigation.js` with the application's navigation. Navigation links currently point to the main canvas as placeholders; connect them to real destinations when screens exist.
- Replace the placeholder inside `main` in `index.html` with the new page. The right `aside` is a non-modal area for contextual content.
- Adjust the color, spacing, sizing, type and motion variables at the top of `styles.css`. The shell loads HPE Graphik through HPE's hosted font-face stylesheet, with Arial as a fallback; proprietary font files are not included.
- `src/app.js` handles navigation disclosure, filtering, the side panel and light/dark theme. The filter only searches the placeholder navigation; it is not a backend search.

The desktop shell has a fixed-width rail, a collapsible local navigation area, a flexible main frame and a dismissible right panel. On narrow screens the regions reflow vertically beside the rail. Controls support keyboard focus, reduced motion and forced colors. Check contrast and keyboard behavior whenever tokens or interactions change; this foundation alone is not a WCAG conformance claim.
