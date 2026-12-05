# SeedanceX SEO optimization guide

**Start with the two public pages people can use today.** Give the generator and pricing page distinct search-result titles, explain what each offers, and link them where users make decisions. The next opportunity is video discovery: a visitor can open a community clip, but cannot follow a link to a page about that clip.

**Audit scope — December 5, 2026.** Reviewed Google's [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), fetched the public [generator](https://www.seedancex.app/) and [pricing page](https://www.seedancex.app/pricing), checked the robots and sitemap endpoints, and compared the results with the application source. Findings about route implementation below come from the repository. Google-selected canonicals, indexing status, search traffic and field performance were not measured; those require separate checks. Suggested URLs and copy are proposals, not live features.

> **Workspace implementation:** This audit describes the pre-release site. See the [rollout checklist](docs/seo-rollout.md) for the implemented routes, watch-page approval process, and checks requiring production access.

## First release: make the existing pages easier to find and recognize

### 1. Give the generator and pricing page distinct titles and descriptions

Both live pages use **“Seedance X - Premium AI Generator.”** Someone looking for credit prices cannot distinguish the pricing result by title. The [root metadata](src/app/layout.js) also describes both pages as “The next evolution of AI video generation.” Put the task first and write the visible heading and opening sentence to match. Google can form title links from headings and snippets from visible text; the tags are suggestions, not guaranteed search-result copy.

| Page | Suggested title | Suggested visible H1 | Suggested meta description |
| --- | --- | --- | --- |
| `/` | AI Video Generator from Text and Images – Seedance X | Generate AI video from text and images | Turn a prompt or reference image into a video. Compare Seedance models, choose a duration and resolution, and preview the estimated credit cost. |
| `/pricing` | AI Video Credit Packs and Pricing – Seedance X | Seedance X video credit pricing | Compare Basic, Standard and Premium one-time credit packs for AI video generation. See how many credits each pack includes before you buy. |

**Implementation and check:** The [generator](src/app/page.js) and [pricing page](src/app/pricing/page.js) are Client Components. Keep the interactive controls client-side; define route-specific metadata in a server page wrapper or route layout. Inspect both rendered URLs while signed out: each should have its own title, description and matching visible subject. Google reference: [Influence your title links](https://developers.google.com/search/docs/fundamentals/seo-starter-guide#influence-your-title-links).

### 2. Pick the indexable URL for each task; preserve checkout behavior

The [billing flow](src/lib/services/billing.js) returns to `/?success=true` or `/pricing?canceled=true`; the [legacy editor route](src/app/editor/page.js) also redirects to `/?success=true`. These URLs represent states of existing pages, not additional search destinations.

- Emit an absolute canonical for `/` pointing to `https://www.seedancex.app/`, and a separate one for `/pricing` pointing to `https://www.seedancex.app/pricing`. Use the same canonical on each page's checkout variant. **Do not set an inherited homepage canonical for the entire app** or redirect away payment state before the UI can use it.
- Confirm what `/editor` is used for. If it is only a legacy generator alias, permanently redirect it to `/`, without a success flag. Check HTTP and non-`www` variants for a permanent redirect to the preferred HTTPS host while preserving the path; this audit did not establish a host-redirect defect.
- Treat `/creations` (the user's library), `/assets`, and `/admin` as workspace routes, not acquisition pages. Keep access controls on private data; use `noindex` for any publicly reachable workspace shell that should not appear in Search. Preserve the admin route's existing unauthorized `notFound()` behavior. A robots exclusion is neither access control nor a reliable way to remove a URL from Search.

**Check:** Inspect `/`, `/pricing`, and both query variants in Search Console after recrawl. Compare declared and Google-selected canonicals. Separately test successful and canceled checkout returns in a test environment. Google reference: [Reduce duplicate content](https://developers.google.com/search/docs/fundamentals/seo-starter-guide#reduce-duplicate-content).

### 3. Connect public pages with useful links, then describe them in a sitemap

The [navigation](src/components/saas/Navbar.jsx) already uses real links for Generation and Pricing. Keep those. Its “Gallery” link leads to `/creations`, whereas the public **Community showcase** is on the homepage. Label the library “My creations.” Near the generator's credit estimate, link **“Compare video credit packs”** to `/pricing`; on pricing, link **“Estimate credits in the video generator”** back to `/`. These links answer the user's next question without relying on a menu.

Both [`/sitemap.xml`](https://www.seedancex.app/sitemap.xml) and [`/robots.txt`](https://www.seedancex.app/robots.txt) returned **404** during this audit. Neither absence proves a crawl or indexing problem. With only two core public pages, links come first. Add `src/app/sitemap.js` listing canonical public URLs and `src/app/robots.js` advertising the sitemap. Exclude checkout states, private workspaces, API responses and redirects from the sitemap. Don't block JS, CSS or media needed to render public content, or block pages Google must crawl to see `noindex`.

**Check:** Both endpoints return 200 with the expected text/XML. Every listed URL opens signed out, returns 200, is indexable and declares the same canonical as its sitemap entry. Submit the sitemap in Search Console; submission aids discovery, not guaranteed indexing. Google reference: [Help Google find your content](https://developers.google.com/search/docs/fundamentals/seo-starter-guide#help-google-find-your-content).

## Next release: answer questions the generator controls cannot

### 4. Explain model choices and credit costs with one worked example

The homepage advertises Seedance 2.5 at 1080p, but “Seedance X video center” does not explain when to choose it. Someone starting with a portrait still has a concrete question: *Can I animate this image without changing its framing?* Use that as a short worked example beside the generator: show an approved input, the prompt, the actual output, and the settings used. Explain that a Seedance 2.5 first-frame generation preserves the input ratio; do not imply that every model, mode or resolution behaves alike. Verify claims against the [model capability table](src/lib/seedance-models.js).

On pricing, replace “Choose your kinetic energy” with an explanation of how pack credits relate to the per-generation estimate. Include one reproducible configuration (model, mode, duration, resolution) and show its estimate from the same current pricing configuration the generator uses. Avoid a fixed “videos per pack” promise or an evergreen title containing a temporary discount.

**Check:** A signed-out reader can choose a model for the example, understand the aspect ratio, and reproduce the displayed estimate before purchase. Only split examples into descriptive guide URLs when each answers a distinct task; don't generate near-identical pages for every setting. Google reference: [Make your site interesting and useful](https://developers.google.com/search/docs/fundamentals/seo-starter-guide#make-your-site-interesting-and-useful).

### 5. Make selected public videos discoverable outside the lightbox

[FeaturedCreations](src/components/creations/FeaturedCreations.jsx) fetches showcase entries after load and opens a selection with a click handler. The “Publish yours” link leads to the library, not to a specific video. A modal is useful for browsing, but it gives neither a viewer nor a crawler a stable watch URL.

1. Pilot a few creator-approved clips, each with a stable, descriptive URL such as `/showcase/paper-crane-in-flight`. Link the title or thumbnail with a real `href` in the rendered showcase. Keep the lightbox as an optional preview.
2. Make the playable video the main content of its watch page. Add a unique title, a stable representative poster and a short caption explaining the scene and how it was made. Place informative stills near that explanation and give them descriptive alt text; decorative duplicates can have empty alt text. For example, describe what the crane does, not “Seedance AI video generator image.”
3. Reuse the [public selection rules](src/app/api/featured-creations/route.js): published, completed, and with a video URL. Explicitly select only approved public fields. Do not automatically publish input images, reference audio, creator identifiers or raw prompts just because the API can return them. When unpublished, remove the link and sitemap entry, invalidate cached copies of the page, and return 404/410 for the former watch URL.
4. Once a watch page works signed out, consider `VideoObject` markup describing the actual clip. Use a fetchable thumbnail and accurate title, upload date and media URL. Markup is not a substitute for a playable video or a guarantee of a rich result.

**Check:** Follow a showcase link without interacting with the filters, open the watch URL in a new signed-out session, and play the clip. Use URL Inspection to confirm Google can see the player and fetch its thumbnail; use the Rich Results Test if markup is added. Check an unpublished example too. Google references: [Optimize your videos](https://developers.google.com/search/docs/fundamentals/seo-starter-guide#optimize-your-videos) and [Video SEO best practices](https://developers.google.com/search/docs/appearance/video).

## Measure whether the changes helped

| When | What to check | How to use the result |
| --- | --- | --- |
| Before deployment | In Search Console, save a 28-day baseline of impressions, clicks, CTR and queries for `/` and `/pricing`, split by page. Note current indexing and selected canonicals. | Separate generator searches from pricing searches. Record low or missing data as such, not as proof that a page is blocked. |
| At release | Inspect live URLs on mobile for the headings, copy, internal links and canonical. Test sitemap and robots responses and record the release date. | Fix crawl, rendering or canonical conflicts before drawing conclusions about copy. |
| After recrawl and several weeks | Compare equivalent periods and query groups; check Page indexing and, for watch pages, Video indexing where available. | If pricing impressions rise but CTR falls, inspect the actual queries and displayed title. If a video isn't indexed, check the watch page, player and thumbnail before creating more pages. |

Google notes that some changes take hours and others months; not every improvement produces a visible ranking change. **Do not spend this rollout on meta keywords, keyword repetition or a target word count.** The useful outcome is that a searcher can find the right tool, understand its cost, or watch the specific video they came for.
