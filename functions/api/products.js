import { jsonResponse, stripeRequest } from "../_lib/stripe.js";

export async function onRequestGet({ env }) {
  try {
    const byProduct = new Map();
    let startingAfter;

    do {
      const query = new URLSearchParams({ active: "true", limit: "100" });
      query.append("expand[]", "data.product");
      if (startingAfter) query.set("starting_after", startingAfter);

      const page = await stripeRequest(env, `/prices?${query.toString()}`);
      for (const price of page.data || []) {
        const product = price.product;
        if (!product || typeof product !== "object" || !product.active) continue;

        if (!byProduct.has(product.id)) {
          byProduct.set(product.id, {
            id: product.id,
            name: product.name,
            description: product.description || "",
            image: Array.isArray(product.images) ? product.images[0] || null : null,
            prices: [],
          });
        }

        const recurring = price.type === "recurring" && price.recurring;
        byProduct.get(product.id).prices.push({
          id: price.id,
          type: recurring ? "subscription" : "one_time",
          amount: price.unit_amount_decimal ?? price.unit_amount ?? null,
          currency: price.currency.toUpperCase(),
          interval: recurring ? price.recurring.interval : null,
          interval_count: recurring ? price.recurring.interval_count : null,
        });
      }

      startingAfter = page.has_more && page.data?.length ? page.data[page.data.length - 1].id : null;
    } while (startingAfter);

    const products = [...byProduct.values()];
    for (const product of products) {
      product.prices.sort((left, right) => left.currency.localeCompare(right.currency)
        || left.type.localeCompare(right.type)
        || String(left.interval || "").localeCompare(String(right.interval || ""))
        || Number(left.amount || 0) - Number(right.amount || 0));
    }
    products.sort((left, right) => left.name.localeCompare(right.name));

    return jsonResponse({ products }, 200, { "Cache-Control": "public, max-age=60, s-maxage=60" });
  } catch (error) {
    console.error("Catalog request failed:", error.message, error.status || "");
    return jsonResponse({ error: "The product catalog is temporarily unavailable." }, 502);
  }
}
