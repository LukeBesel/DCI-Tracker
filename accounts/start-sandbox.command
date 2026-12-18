#!/bin/bash
# Do not source this file. Secrets stay in this process and its setup child.
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=20?0:1)';then
 echo 'Install the current Node.js LTS from nodejs.org, then try again.';exit 1
fi
read -r -p "Configure the Hart Industries sandbox now? Type YES for setup or press Return to start an already configured site: " setup
if [ "$setup" = YES ];then
 export APP_ORIGIN=http://127.0.0.1:8787
 read -r -p "Your one authorized test email: " CADENCE_TEST_EMAIL
 read -rs -p "Stripe sandbox secret key (sk_test_ only, hidden): " STRIPE_TEST_SECRET; echo
 read -rs -p "Temporary Supabase personal access token (hidden): " SUPABASE_ACCESS_TOKEN; echo
 export CADENCE_TEST_EMAIL STRIPE_TEST_SECRET SUPABASE_ACCESS_TOKEN
 node setup-test.mjs
 unset STRIPE_TEST_SECRET SUPABASE_ACCESS_TOKEN
fi
exec node stage.mjs
