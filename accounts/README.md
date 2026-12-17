# Cadence Accounts

The separate [Supabase project](https://supabase.com/dashboard/project/ggnjvgvtzmqqmzljpydp) was created in US East (Ohio) at a quoted $0 per month. The web preview and mobile test app do not sign people in or contact this database. No real payment configuration has been installed.

## Deployed

- Applied 001_accounts.sql to an empty project. All three tables use row-level security. Anonymous users have no access. Users can edit only their own preferences. Only the service role writes membership status. Members with unexpired access can save plans. Former members can export and delete their own existing records.
- Ran test_access.sql in a transaction. It verified access and rolled back both users. The security and performance advisors returned no findings.
- Deployed billing.ts as cadence-billing-test. Requests without configuration return HTTP 503. Webhook requests require a Stripe signature on the raw body. Account actions require the approved browser origin and a confirmed user validated by Supabase Auth. JWT verification is handled inside the function so Stripe can use its own signature.

## Still required for a real sandbox test

1. In the Stripe sandbox create a recurring price for Cadence Plus, USD 4.99 every year. Enable the hosted billing portal and cancellation. Use a separate test customer for each scenario.
2. Add a test event destination at https://ggnjvgvtzmqqmzljpydp.supabase.co/functions/v1/cadence-billing-test/webhook for checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.paid and invoice.payment_failed.
3. Store STRIPE_TEST_SECRET, STRIPE_TEST_PRICE and STRIPE_TEST_WEBHOOK in the project's Edge Function secrets. APP_ORIGIN must be the exact HTTPS account site origin with no trailing slash. Use a commercial-capable host. Keep secrets out of browser code, GitHub and chat.
4. Configure the permanent domain, sign-in redirect allowlist and transactional email provider. Build the hosted /account page with authenticated checkout, portal and refresh requests. After checkout the page must refresh and read the authenticated user's plus_accounts row before displaying paid tools. Use the session token with the public Supabase API key. Never ship a service-role key.
5. Test duplicate clicks, expiration, renewals, cancellation, reactivation, late payments, refunds and account deletion before any production migration. A refund alone does not cancel a Stripe subscription. Define the policy and implement its handling before launch. This function deliberately rejects live keys. Do not turn on charges until the storefront, privacy, licensing and subscription terms are resolved.

This project does not administer the legacy score relay. In particular, do not run the legacy project's scheduling migrations here.
