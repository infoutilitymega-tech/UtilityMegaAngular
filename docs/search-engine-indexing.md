# Google and Bing indexing checklist

The site uses `https://www.utilitymega.com` as its preferred canonical host.

## What the application publishes

- Server-rendered HTML includes a route-specific page title, meta description, canonical URL, robots directive, and visible H1.
- Tool and category titles are capped at 60 characters and descriptions at 160 characters.
- User-entered search-result URLs are marked `noindex, follow` and are not added to the XML sitemap.
- `/robots.txt` advertises `https://www.utilitymega.com/sitemap.xml`.
- The sitemap contains the home page, public information pages, category pages, and tool pages. It does not manufacture a recent `lastmod` date for unchanged pages.
- The production build checks the prerendered HTML and fails on missing route output, title/description/canonical tags, duplicate indexable titles, or missing sitemap/robots files.

## After the production deployment

1. Open `https://www.utilitymega.com/robots.txt` and confirm it returns plain text with the sitemap URL.
2. Open `https://www.utilitymega.com/sitemap.xml` and confirm it returns XML, not the Angular application shell.
3. Open a sample tool URL and use **View Source**. Confirm the page source already contains that tool's title, description, canonical URL, H1, and page content without waiting for browser JavaScript.
4. Confirm that `https://utilitymega.com` redirects to the preferred `https://www.utilitymega.com` host. This redirect is normally configured in the domain/hosting dashboard, not by Angular metadata.

## Google Search Console

1. Add and verify the `utilitymega.com` Domain property, or verify the `https://www.utilitymega.com/` URL-prefix property.
2. Submit `https://www.utilitymega.com/sitemap.xml` under **Sitemaps**.
3. Use **URL Inspection** for the homepage, a category page, and several important tool pages. Check the Google-selected canonical and the last crawl result.
4. After deployment, use **Request Indexing** on the most important URLs. The request asks Google to recrawl; it does not guarantee indexing or a particular ranking.

## Bing Webmaster Tools

1. Add and verify `https://www.utilitymega.com/`. Importing the verified Google Search Console property is also an available setup path.
2. Submit `https://www.utilitymega.com/sitemap.xml` under **Sitemaps**.
3. Use **URL Inspection** on the homepage and representative category/tool pages. Check crawl access, HTTP status, canonical, and indexing status.
4. For faster URL-change notifications, configure IndexNow with a real key: place the matching key file at `https://www.utilitymega.com/<key>.txt` and set the `INDEXNOW_KEY` deployment secret before running `scripts/indexnow.js`. Do not use a placeholder key.

## Important expectations

Google and Bing both read the standard HTML `<title>` and `<meta name="description">` tags. They may rewrite the visible title or search-result snippet to better match a query, so publishing a correct description does not guarantee the exact same sentence will appear in every result.

A `site:utilitymega.com` search is a useful spot-check, not a complete index report. If it returns no results, use Search Console and Bing Webmaster Tools to inspect the submitted URLs and crawl/indexing reasons. Indexing can take time and cannot be forced by repository code alone.

## Verification credentials

The repository does not contain Google Search Console or Bing Webmaster ownership tokens. Do not add guessed verification values. Add the verification meta tag or HTML file supplied by the relevant webmaster account when that property asks for it.
