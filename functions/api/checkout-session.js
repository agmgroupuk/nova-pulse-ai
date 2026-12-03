import { getReturnUrls, jsonResponse, stripeRequest } from "../_lib/stripe.js";

const PRICE_ID_PATTERN = /^price_[A-Za-z0-9]+$/;
const SESSION_ID_PATTERN = /^cs_(test|live)_[A-Za-z0-9]+$/;

export async function onRequestGet({ request, env }) {
  const sessionId = new URL(request.url).searchParams.get("session_id");
  const mode = (env.STRIPE_MODE || "test").toLowerCase();
  const expectedSessionMode = mode === "live" ? "live" : "test";
  const match = typeof sessionId === "string" ? sessionId.match(SESSION_ID_PATTERN) : null;
  if (!match || match[1] !== expectedSessionMode) {
    return jsonResponse({ error: "A valid Checkout Session ID is required." }, 400);
  }

  try {
    const session = await stripeRequest(env, `/checkout/sessions/${encodeURIComponent(sessionId)}`);
    if (session.status !== "complete") return jsonResponse({ status: "incomplete" });
    const paid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
    return jsonResponse({ status: paid ? "paid" : "processing" });
  } catch (error) {
    console.error("Checkout Session verification failed:", error.message, error.status || "");
    const status = error.status === 404 ? 404 : 502;
    return jsonResponse({ error: "Checkout status could not be verified." }, status);
  }
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Request body must be valid JSON." }, 400);
  }

  if (!body || typeof body.priceId !== "string" || !PRICE_ID_PATTERN.test(body.priceId)) {
    return jsonResponse({ error: "A valid Stripe price ID is required." }, 400);
  }

  try {
    const price = await stripeRequest(env, `/prices/${encodeURIComponent(body.priceId)}?expand[]=product`);
    const product = price.product;
    if (!price.active || !product || typeof product !== "object" || !product.active) {
      return jsonResponse({ error: "This offering is no longer available." }, 404);
    }

    const mode = price.type === "recurring" ? "subscription" : "payment";
    const { successUrl, cancelUrl } = getReturnUrls(env);
    const form = new URLSearchParams({
      mode,
      ui_mode: "hosted_page",
      success_url: successUrl,
      cancel_url: cancelUrl,
      "line_items[0][price]": price.id,
      billing_address_collection: "auto",
      allow_promotion_codes: "false",
      submit_type: "auto",
      integration_identifier: "hosted_web_0002",
      origin_context: "web",
    });
    if (mode === "payment" || price.recurring?.usage_type !== "metered") {
      form.set("line_items[0][quantity]", "1");
    }
    if (mode === "subscription") form.set("payment_method_collection", "always");

    const session = await stripeRequest(env, "/checkout/sessions", { method: "POST", form });
    if (!session.url) {
      console.error("Stripe Checkout Session did not include a hosted URL.");
      return jsonResponse({ error: "Stripe did not return a hosted checkout URL." }, 502);
    }
    return jsonResponse({ url: session.url });
  } catch (error) {
    console.error("Checkout session creation failed:", error.message, error.status || "");
    const status = error.status === 404 ? 404 : error.status === 400 ? 400 : 502;
    return jsonResponse({
      error: status === 404 ? "This offering could not be found." : "Checkout could not be started. Please try again.",
    }, status);
  }
}
