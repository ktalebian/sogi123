SOGI 123 preservation copy

Captured from https://www.sogieducation.org/ in December 2026.

The dist folder contains the browseable site. To open locally, run python3 -m http.server 3000 --directory dist from this directory, then visit http://localhost:3000/ . Host dist at the root of a static web server. The included vercel.json sets dist as the output directory for a later Vercel import.

The preservation directory includes URL and checksum inventories and original server HTML. Look up an original HTML file by taking the SHA-256 digest of its exact URL (UTF-8). Some source links and embedded platforms depend on external services. This capture consists of publicly accessible content. Third-party accounts and the WordPress administration backend are outside this snapshot. The original credits and notices belong with the material.

The public search metadata and sitemap use https://sogi123archive.org. The private ChatGPT copy requires owner access and sends a noindex response header. In the source repository, run npm ci and npm run seo to regenerate the catalogue links, page metadata and sitemaps. Run npm run seo:check to check the generated files. These commands use Node.js 22.17 or later and Python 3.

Automatic deployment
GitHub Actions validates the generated pages and usage tags on each push. The workflow on main deploys the checked commit to the sogi123 Vercel project. Pushes to main publish to sogi123archive.org. Other branches receive previews. The project uses the VERCEL_ORG_ID and VERCEL_PROJECT_ID repository variables and the sogi123-github-deploy OIDC policy for short-lived authentication. Keep this as the only deployment trigger. The public dist files must be regenerated and committed when changing the archive credit or search metadata.

Archive usage counts
The public Vercel site has a same-origin /api/usage endpoint. To enable reporting, set POSTHOG_HOST to the project's regional ingestion origin and POSTHOG_PROJECT_TOKEN to its project token in the Vercel production environment and deploy. Reporting is inactive without both values. The private copy and local previews do not send events.

In PostHog, count sogi_archive_daily_browser events by UTC day for an estimate of daily visiting browsers. Each browser remembers only its last counted date in first-party local storage. The daily event contains no browser ID, language or page information. One person using multiple browsers or clearing site data can count more than once. A shared browser usually counts once per day. Adding daily totals gives browser-days.

Use total event counts for sogi_archive_page_view, sogi_archive_resource_download_click and sogi_archive_search_submitted. These three events include language and section. A search counts when a visitor navigates to the first page of results for a nonempty search. A download counts when the visitor activates a file link. Do Not Track and Global Privacy Control suppress all four events. Browsers with unavailable local storage skip the daily estimate. The SDK generates an independent ID for each event.

After adding static pages, run node scripts/update-usage.mjs and commit the markup. Run node scripts/update-usage.mjs --check to verify page coverage.
