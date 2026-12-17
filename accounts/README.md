# Cadence Accounts

The separate [Supabase project](https://supabase.com/dashboard/project/ggnjvgvtzmqqmzljpydp) was created in US East (Ohio) at a quoted $0 per month.

See [production readiness and community operations](LAUNCH.md) for the separate live function, database and hosting instructions. The details below cover the isolated test integration.

## Sandbox

- Applied 001_accounts.sql and 002_revision.sql to an empty project. All three tables use row-level security. Anonymous users have no access. Users can edit only their own preferences. Only the service role writes membership status. Members with unexpired access can save plans. Former members can export and delete their own existing records.
- Ran test_access.sql in a transaction. It verified access and rolled back both users. The security and performance advisors returned no findings.
- Deployed billing.ts as cadence-billing-test. Requests without configuration return HTTP 503. Webhook requests require a Stripe signature on the raw body. Account actions require the approved browser origin and a confirmed user validated by Supabase Auth. JWT verification is handled inside the function so Stripe can use its own signature.

## Still required for a real sandbox test

1. Deploy only accounts/site to a separate HTTPS host that permits commerce, such as Cloudflare Pages. Keep staging private. Use the root of a dedicated origin. The account UI lives at /account/. Its publishable key is public by design. Account sessions live in this tab and expire with the access token.
2. Configure Supabase Auth with that domain, approved SMTP, rate limits and the email sign-in template containing `{{ .Token }}` for passwordless codes. Test with a verified address.
3. Run `node accounts/setup-test.mjs` locally with STRIPE_TEST_SECRET, SUPABASE_ACCESS_TOKEN and APP_ORIGIN supplied privately by a secret manager. No trailing slash on the HTTPS origin. This script accepts a Stripe sandbox key only. It prepares a $4.99 annual price, cancellation portal, signed event destination and project secrets. Never commit credentials. If the Stripe webhook exists but its signing secret was lost, copy it directly from the Stripe test dashboard to the Supabase STRIPE_TEST_WEBHOOK secret. Confirm sandbox account identity and webhook delivery in both dashboards.
4. The scripts have been tested with simulated responses only. A configured Stripe account is still required for end-to-end tests.
5. Test duplicate clicks, expiration, renewals, cancellation, reactivation, late payments, refunds and account deletion before any production migration. A refund alone does not cancel a Stripe subscription. Define the policy and implement its handling before launch. This function deliberately rejects live keys. Do not turn on charges until the storefront, privacy, licensing and subscription terms are resolved.

This project does not administer the legacy score relay. In particular, do not run the legacy project's scheduling migrations here.
