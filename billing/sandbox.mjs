// Local developer preview only. Never mount this server on the public site.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const plans = readFileSync(new URL('plans.html', import.meta.url), 'utf8');
const planner = readFileSync(new URL('planner.html', import.meta.url), 'utf8');

export function sandbox(key, request = fetch) {
  if (key && !/^sk_test_[a-zA-Z0-9]+$/.test(key)) throw Error('Only Stripe sandbox secret keys are accepted');
  const sessions = new Map();
  async function stripe(path, fields) {
    const result = await request('https://api.stripe.com/v1/' + path, {
      method: fields ? 'POST' : 'GET',
      headers: {Authorization: 'Bearer ' + key},
      body: fields && new URLSearchParams(fields),
      redirect: 'error'
    });
    if (!result.ok) throw Error('Stripe request failed');
    const data = await result.json();
    if (data.livemode !== false) throw Error('Expected sandbox response');
    return data;
  }
  return createServer(async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort;
    const origin = 'http://' + host;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'");
    const send = (code, body) => res.writeHead(code).end(body);
    const redirect = location => res.writeHead(303, { Location: location }).end();
    if (req.headers.host !== host || (req.method !== 'GET' && req.headers.origin !== origin))
      return send(403, 'Local requests only');
    const id = req.headers.cookie?.match(/(?:^|; )cad_test=([a-f0-9-]+)/)?.[1];
    const session = sessions.get(id);
    try {
      if (req.method === 'GET' && req.url === '/') {
        return send(200, plans.replace('<!--action-->', !key ? '<p>Checkout disabled. Set STRIPE_TEST_SECRET to try Stripe in test mode.</p>'
          : session ? '<a href="/planner">Check subscription and open planner</a>'
          : '<form method="post" action="/checkout"><button>Try test checkout</button></form>'));
      }
      if (req.method === 'GET' && req.url === '/itinerary.js') {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        return send(200, readFileSync(new URL('itinerary.js', import.meta.url)));
      }
      if (!key) return send(503, 'Stripe sandbox is off.');
      if (req.method === 'POST' && req.url === '/checkout') {
        if (session) return redirect('/planner');
        const checkout = await stripe('checkout/sessions', {
          mode: 'subscription', success_url: origin + '/planner', cancel_url: origin + '/cancel',
          'line_items[0][quantity]': '1',
          'line_items[0][price_data][currency]': 'usd',
          'line_items[0][price_data][unit_amount]': '499',
          'line_items[0][price_data][recurring][interval]': 'year',
          'line_items[0][price_data][product_data][name]': 'Cadence Plus (test)'
        });
        const token = randomUUID();
        sessions.set(token, checkout.id);
        res.setHeader('Set-Cookie', 'cad_test=' + token + '; HttpOnly; SameSite=Lax; Path=/');
        return redirect(checkout.url);
      }
      if (!session) return send(403, 'Start a test checkout first. <a href="/">Plans</a>');
      const checkout = await stripe('checkout/sessions/' + session + '?expand[]=subscription');
      if (checkout.status !== 'complete') {
        if (req.url === '/cancel' || checkout.status === 'expired') {
          sessions.delete(id);
          return redirect('/');
        }
        return send(402, 'Checkout incomplete. <a href="/cancel">Return to plans</a>');
      }
      if (req.method === 'POST' && req.url === '/manage') {
        const portal = await stripe('billing_portal/sessions', {customer: checkout.customer, return_url: origin + '/'});
        return redirect(portal.url);
      }
      if (req.method === 'GET' && req.url === '/planner') {
        if (checkout.payment_status !== 'paid' || checkout.subscription?.status !== 'active')
          return send(402, 'No active paid test plan. <form method="post" action="/manage"><button>Manage test plan</button></form>');
        return send(200, planner);
      }
      send(404, 'Unknown route');
    } catch {
      send(502, 'Could not verify the test account. Check Stripe sandbox logs and portal configuration.');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  sandbox(process.env.STRIPE_TEST_SECRET).listen(4242, '127.0.0.1', () => console.log('http://127.0.0.1:4242'));
