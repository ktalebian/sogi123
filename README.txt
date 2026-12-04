SOGI 123 preservation copy

Captured from https://www.sogieducation.org/ in December 2026.

The dist folder contains the browseable site. To open locally, run python3 -m http.server 3000 --directory dist from this directory, then visit http://localhost:3000/ . Host dist at the root of a static web server. The included vercel.json sets dist as the output directory for a later Vercel import.

The preservation directory includes URL and checksum inventories and original server HTML. Look up an original HTML file by taking the SHA-256 digest of its exact URL (UTF-8). Some source links and embedded platforms depend on external services. This capture consists of publicly accessible content. Third-party accounts and the WordPress administration backend are outside this snapshot. The original credits and notices belong with the material.

The public search metadata and sitemap use https://sogi123archive.org. The private ChatGPT copy requires owner access and sends a noindex response header. In the source repository, run npm ci and npm run seo to regenerate the catalogue links, page metadata and sitemaps. Run npm run seo:check to check the generated files. These commands use Node.js 22.17 or later and Python 3.

Archive usage counts
The public Vercel site has a same-origin /api/usage endpoint. To enable reporting, set POSTHOG_HOST to the project's regional ingestion origin and POSTHOG_PROJECT_TOKEN to its project token in the Vercel production environment and deploy. Reporting is inactive without both values. The private copy and local previews do not send events.

In PostHog, use total event counts for sogi_archive_page_view, sogi_archive_resource_download_click and sogi_archive_search_submitted. The event properties are language and section. Search counts reflect nonempty first-page search results opened by a navigation; download counts reflect link activations. Online visitors who enable Do Not Track or Global Privacy Control are excluded. The SDK generates a new ID for every event, so counts do not represent unique people or sessions.

After adding static pages, run node scripts/update-usage.mjs and commit the markup. Run node scripts/update-usage.mjs --check to verify page coverage.
