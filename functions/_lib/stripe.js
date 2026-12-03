const STRIPE_API = "https://api.stripe.com/v1";

export function getStripeKey(env) {
  const key = env.STRIPE_SECRET_KEY;
  const mode = (env.STRIPE_MODE || "test").toLowerCase();
  const expectedPrefix = mode === "test" ? /^(sk|rk)_test_/ : mode === "live" ? /^(sk|rk)_live_/ : null;

  if (!expectedPrefix) throw new Error("STRIPE_MODE must be either test or live.");
  if (typeof key !== "string" || !expectedPrefix.test(key)) {
    throw new Error(`A Stripe ${mode} secret key must be configured.`);
  }
  return key;
}

export async function stripeRequest(env, path, { method = "GET", form } = {}) {
  const key = getStripeKey(env);
  const headers = { Authorization: `Bearer ${key}` };
  if (form) headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (env.STRIPE_API_VERSION) headers["Stripe-Version"] = env.STRIPE_API_VERSION;

  const response = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers,
    body: form ? form.toString() : undefined,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error("Stripe API request failed.");
    error.status = response.status;
    error.stripeType = payload?.error?.type || "api_error";
    throw error;
  }
  return payload;
}

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

export function getSiteUrl(env) {
  const raw = env.SITE_URL;
  if (typeof raw !== "string" || !raw.trim()) throw new Error("SITE_URL is not configured.");

  const url = new URL(raw);
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !localHttp) throw new Error("SITE_URL must use HTTPS.");
  if (url.username || url.password) throw new Error("SITE_URL must not include credentials.");
  return url.origin;
}

export function getReturnUrls(env) {
  const siteUrl = getSiteUrl(env);
  const successUrl = env.SUCCESS_URL || `${siteUrl}/success.html?session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = env.CANCEL_URL || `${siteUrl}/?checkout=cancelled`;
  for (const value of [successUrl, cancelUrl]) {
    const url = new URL(value);
    const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    if ((url.protocol !== "https:" && !localHttp) || url.origin !== siteUrl) {
      throw new Error("Checkout return URLs must use the configured SITE_URL origin.");
    }
  }
  return { successUrl, cancelUrl };
}
