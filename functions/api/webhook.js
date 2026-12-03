import { getStripeKey, jsonResponse } from "../_lib/stripe.js";

const SIGNATURE_TOLERANCE_SECONDS = 300;
const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

async function verifySignature(rawBody, signatureHeader, secret) {
  const parts = signatureHeader.split(",").map((part) => part.split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  const parsedTimestamp = Number(timestamp);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(parsedTimestamp) || Math.abs(now - parsedTimestamp) > SIGNATURE_TOLERANCE_SECONDS || !signatures.length) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = bytesToHex(await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${rawBody}`),
  ));
  return signatures.some((signature) => constantTimeEqual(digest, signature));
}

export async function onRequestPost({ request, env }) {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (typeof secret !== "string" || !secret.startsWith("whsec_")) {
    return jsonResponse({ error: "Webhook endpoint is not configured." }, 503);
  }
  if (!env.STRIPE_EVENTS) {
    return jsonResponse({ error: "Webhook event storage is not configured." }, 503);
  }

  try {
    getStripeKey(env);
  } catch (error) {
    console.error("Webhook configuration error:", error.message);
    return jsonResponse({ error: "Webhook endpoint is not configured." }, 503);
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonResponse({ error: "Missing Stripe signature." }, 400);

  const rawBody = await request.text();
  let valid;
  try {
    valid = await verifySignature(rawBody, signature, secret);
  } catch {
    valid = false;
  }
  if (!valid) return jsonResponse({ error: "Invalid Stripe signature." }, 400);

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid event payload." }, 400);
  }

  if (event.livemode !== ((env.STRIPE_MODE || "test").toLowerCase() === "live")) {
    return jsonResponse({ error: "Webhook mode does not match the configured Stripe mode." }, 400);
  }
  if (!event.id || typeof event.type !== "string") {
    return jsonResponse({ error: "Event payload is missing required fields." }, 400);
  }
  if (!HANDLED_EVENTS.has(event.type)) return jsonResponse({ received: true, ignored: true });

  const object = event.data?.object || {};
  const record = {
    id: event.id,
    type: event.type,
    created: event.created || null,
    livemode: event.livemode,
    object: {
      id: object.id || null,
      customer: typeof object.customer === "string" ? object.customer : object.customer?.id || null,
      subscription: typeof object.subscription === "string" ? object.subscription : object.subscription?.id || null,
      status: object.status || null,
      payment_status: object.payment_status || null,
      mode: object.mode || null,
      amount_total: object.amount_total ?? null,
      currency: object.currency || null,
      billing_reason: object.billing_reason || null,
    },
  };
  const key = `stripe-event:${event.id}`;
  try {
    if (await env.STRIPE_EVENTS.get(key)) return jsonResponse({ received: true, duplicate: true });
    await env.STRIPE_EVENTS.put(key, JSON.stringify(record));
    return jsonResponse({ received: true });
  } catch (error) {
    console.error("Webhook event persistence failed:", error.message);
    return jsonResponse({ error: "Event could not be persisted." }, 500);
  }
}
