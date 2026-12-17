# Cadence launch guide

**Free results site restored. Commercial release pending.** [Cadence](https://lukebesel.github.io/DCI-Tracker/) serves validated results from docs. The season workflow requests updates twice an hour. Coverage depends on the providers. Direct CompetitionSuite recap collection is disabled by default. DCI directory images are external references with initials as fallback. Source and commercial permissions remain unresolved. The separate [account sandbox](accounts/README.md) is not a live storefront. Older preview and shutdown instructions below describe the initial review.

## Install the existing app

Open the URL in a full browser and choose **Get the App** in the footer.

- iPhone or iPad — Safari → Share → Add to Home Screen → enable Open as Web App if shown → Add. Open the new icon before enabling score alerts. Web Push requires iOS/iPadOS 16.4 or newer.
- Android — Chrome → ⋮ → Add to Home screen → Install. Some devices offer a shortcut instead.
- Desktop — use Chrome or Edge's installation icon or Apps menu.

This is a progressive web app. Offline use depends on previously cached assets and scores. New scores require a connection. Favorites and predictions are specific to a browser and origin. Choose a permanent domain before promoting installs. Visitors who change domains may need to reinstall, restore preferences and opt back into alerts.

## Rights review before promotion or sales

[CompetitionSuite terms](https://competitionsuite.com/legal/terms/) restrict use to personal noncommercial purposes and prohibit scraping. The project directly accesses the bridge and recap services. **Pause affected collection and withhold affected material pending clearance**, including in the free app. Review scraper/scrape_compsuite.py, scraper/scrape_wgi_recaps.py, the watch and diagnostic workflows, Supabase relay polling, stored inputs, generated recaps, rankings, exports and public history. Merely hiding a menu item leaves the JSON accessible. Preserve records and seek counsel on historical copies. GitHub update, watch, heartbeat and monitoring schedules were disabled. The separate Supabase project still needs owner access to stop its relay. The repository and its history remain public.

The checkout at f263cf3d1da contained 7,094 DCX and 34 CompetitionSuite source labels in docs/data/seasons. These count event labels only. They exclude other contributions like supplemental recaps. Check [MPAM + DCX](https://www.dcxmuseum.org/index.cfm?view=contact), [DCI](https://www.dci.org/), [WGI](https://www.wgi.org/legalinformation/), drum-corps.net, Downbeat Designs, The Sound Machine, Wikipedia text and individual media licenses. DCI returned HTTP 403 during review. No commercial license was established. Confirm rights to names, marks, artwork and news excerpts, and check the Cadence name in target markets.

Facts can be different from protected text, artwork and compilation design. Public access, attribution, a disclaimer or putting only original tools behind a paywall does not settle contracts, access restrictions or database rights. Have counsel review applicable jurisdictions, source agreements, privacy, minors, tax, renewal disclosures, cancellation and refunds before selling.

### Permission request to adapt for each source

> I operate Cadence, an independent marching arts app. May we access your approved feed automatically, cache results, display historical and current scores and judge recaps, calculate trends, and send alerts on the web, iOS and Android? We are considering a paid annual subscription for personal planning tools alongside free results. Please confirm permitted fields, commercial use, redistribution, historical storage, correction and removal procedures, polling limits, attribution, territories, fees and any separate logo or media approvals. Please identify the approved endpoint and whether existing records may be retained.

Keep a register with each provider, allowed uses, written approval, expiry, rate limit and removal contact. Replace or exclude anything unresolved and rebuild from cleared inputs before publication.

## Hosting after clearance

[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) restrict online business, e-commerce and commercial SaaS use. A custom domain on Pages leaves those limits in place.

1. For a commercial web version, use a commercial-capable host such as Cloudflare Pages with a dedicated domain. For a private staging deploy, restrict access first and use cleared or synthetic data. Connect the approved repository branch, use no framework, build command `python3 scraper/validate_data.py` and output directory `docs`. Never publish the repository root, raw cache or billing sandbox. Configure HTTPS and preview access controls.
2. For production, separate generated data from shell releases. [Cloudflare limits](https://developers.cloudflare.com/pages/platform/limits/) list 500 free builds/month. A 15-minute rebuild every cycle would be 2,880 builds in 30 days. Publish validated data to object storage through CI, serve it at the same origin under /data/ using a Worker, upload metadata last and retain rollback snapshots. Exclude data-only commits from shell deploys. Replace the current Pages dispatch, GitHub raw fallback and monitoring URLs together. Verify bot-driven updates reach the new origin before switching DNS.
3. Update docs/lib/config.js, social and canonical tags, service worker version, Supabase SITE_URL and ALLOWED_ORIGINS per OPERATIONS.md. Recheck hash links, icons, alert links, data freshness, offline behavior and actual push delivery on iOS and Android. Keep billing and account responses private and uncached. Keep old links working with a migration notice or redirect as permitted.

## Plan and test checkout

[CorpsClash's US listing](https://apps.apple.com/us/app/corpsclash/id6447923498) lists a $2.99/year Season Pass. That is a price reference only.

| Proposed offer | Features |
| --- | --- |
| Free | Tour map, playback at every speed, performer search, multi-select, favorites, installation and cleared scores. |
| Cadence Plus · US$4.99 annually | Private synced plans, travel buffers, conflict warnings, printable itineraries and calendar reminders. The separate local demo saves only in this browser. |

At 100 subscribers gross annual revenue would be $499 before payment fees, refunds, tax, licenses and hosting. Compare actual [Stripe pricing](https://stripe.com/pricing) and store fees before committing. Avoid a paid launch if the license and support costs exceed plausible revenue.

Run with Node 22+ from the repository root. Use `node billing/sandbox.mjs` without credentials to see the disabled preview at http://127.0.0.1:4242. To exercise Stripe, open a [Stripe sandbox](https://dashboard.stripe.com/test/apikeys), configure the sandbox [customer portal](https://dashboard.stripe.com/test/settings/billing/portal) for cancellations and run in Bash using a sandbox secret only. Never send keys in chat or commit them.

```bash
read -rsp 'Stripe test secret: ' STRIPE_TEST_SECRET
echo
STRIPE_TEST_SECRET="$STRIPE_TEST_SECRET" node billing/sandbox.mjs
unset STRIPE_TEST_SECRET
```

Use **Try test checkout** and Stripe's [test card](https://docs.stripe.com/testing) 4242 4242 4242 4242 with any future expiry and three-digit CVC. Verify return to the planner, print, open Manage, cancel, then revisit. A cancellation scheduled at period end should retain access until expiry. Use a fresh browser profile for another attempt. The sandbox creates test products and subscriptions using inline prices. Clean up test subscriptions in Stripe afterward. It has no persistent accounts. Restarting loses browser mappings and does not cancel Stripe subscriptions.

**Production work remaining.** Keep the local prototype separate. Use authenticated accounts and persistent user-to-customer mappings, one approved recurring Price ID, duplicate checkout prevention, signature-verified idempotent [webhooks](https://docs.stripe.com/billing/subscriptions/webhooks), and server-enforced entitlements. Handle failed payments, renewals, refunds, cancellations and restores. Offer self-service management and deletion, publish support and legal pages, and verify sandbox lifecycle events before separate approval for live billing. No card data should enter Cadence.

## Store distribution

Start with the web install. The mobile/ folder holds unsigned iOS source and Android test projects built using [Capacitor](https://capacitorjs.com/docs). For store distribution, separate remote data from bundled UI and implement native features such as widgets, calendar reminders and push. A thin website wrapper risks rejection. Use developer accounts, signing, privacy disclosures, device tests, TestFlight and Play internal testing. Check [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) and [Google Play payments policy](https://support.google.com/googleplay/android-developer/answer/9858738) for each storefront. Plan for StoreKit and Play Billing for digital subscriptions where required, with verified transactions and restore purchases mapped to the same account. Do not assume a web checkout link is permitted inside a store build.
