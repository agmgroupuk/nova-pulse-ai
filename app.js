const grid = document.querySelector("#product-grid");
const statusMessage = document.querySelector("#catalog-status");
const countMessage = document.querySelector("#catalog-count");
const filterButtons = [...document.querySelectorAll(".filter-button")];
let catalog = [];
let currentFilter = "all";

document.querySelector("#current-year").textContent = String(new Date().getFullYear());

function formatAmount(amount, currency) {
  const zeroDecimal = new Set(["BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
  const threeDecimal = new Set(["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"]);
  const exponent = zeroDecimal.has(currency) ? 0 : threeDecimal.has(currency) ? 3 : 2;
  const value = Number(amount) / (10 ** exponent);
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(value);
}

function setStatus(message, isError) {
  statusMessage.replaceChildren();
  statusMessage.hidden = false;
  statusMessage.classList.toggle("status-error", Boolean(isError));
  const text = document.createElement("span");
  text.textContent = message;
  statusMessage.append(text);
}

function makePriceOption(price) {
  const option = document.createElement("div");
  option.className = "price-option";

  const priceDetails = document.createElement("div");
  const amount = document.createElement("div");
  amount.className = "price-value";
  amount.textContent = price.amount === null ? "See checkout" : formatAmount(price.amount, price.currency);

  const frequency = document.createElement("div");
  frequency.className = "price-frequency";
  if (price.type === "subscription") {
    const intervalCount = price.interval_count > 1 ? `${price.interval_count} ` : "";
    frequency.textContent = `every ${intervalCount}${price.interval}${price.interval_count > 1 ? "s" : ""}`;
  } else {
    frequency.textContent = "one-time payment";
  }
  priceDetails.append(amount, frequency);

  const button = document.createElement("button");
  button.className = "buy-button";
  button.type = "button";
  button.textContent = price.type === "subscription" ? "Choose plan" : "Buy once";
  button.dataset.defaultLabel = price.type === "subscription" ? "Choose plan" : "Buy once";
  button.addEventListener("click", () => startCheckout(button, price.id));
  option.append(priceDetails, button);
  return option;
}

function makeProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  if (product.image) {
    const image = document.createElement("img");
    image.className = "product-image";
    image.src = product.image;
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => {
      const placeholder = document.createElement("div");
      placeholder.className = "product-image-placeholder";
      placeholder.textContent = product.name.slice(0, 2).toUpperCase();
      image.replaceWith(placeholder);
    }, { once: true });
    card.append(image);
  } else {
    const placeholder = document.createElement("div");
    placeholder.className = "product-image-placeholder";
    placeholder.textContent = product.name.slice(0, 2).toUpperCase();
    card.append(placeholder);
  }

  const body = document.createElement("div");
  body.className = "product-card-body";
  const types = [...new Set(product.prices.map((price) => price.type))];
  const label = document.createElement("div");
  label.className = "product-type";
  label.textContent = types.length === 2 ? "Subscription · one-time" : types[0] === "subscription" ? "Subscription" : "One-time purchase";

  const title = document.createElement("h3");
  title.textContent = product.name;
  body.append(label, title);

  if (product.description) {
    const description = document.createElement("p");
    description.className = "product-description";
    description.textContent = product.description;
    body.append(description);
  }

  const prices = document.createElement("div");
  prices.className = "price-list";
  for (const price of product.prices) prices.append(makePriceOption(price));
  body.append(prices);
  card.append(body);
  return card;
}

function renderCatalog() {
  const matchingProducts = catalog.map((product) => ({
    ...product,
    prices: product.prices.filter((price) => currentFilter === "all" || price.type === currentFilter),
  })).filter((product) => product.prices.length > 0);

  grid.replaceChildren();
  countMessage.textContent = `${matchingProducts.length} ${matchingProducts.length === 1 ? "offering" : "offerings"}`;
  if (!matchingProducts.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = catalog.length
      ? "There are no offerings in this category right now."
      : "No active offerings are available right now.";
    grid.append(empty);
    return;
  }

  for (const product of matchingProducts) grid.append(makeProductCard(product));
}

async function loadCatalog() {
  try {
    const response = await fetch("/api/products", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("The catalog could not be loaded. Please try again in a moment.");
    const data = await response.json();
    if (!Array.isArray(data.products)) throw new Error("The catalog response was not valid.");
    catalog = data.products;
    statusMessage.hidden = true;
    renderCatalog();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "The catalog could not be loaded. Please try again in a moment.", true);
    countMessage.textContent = "";
    grid.replaceChildren();
  }
}

async function startCheckout(button, priceId) {
  button.disabled = true;
  button.textContent = "Opening…";
  try {
    const response = await fetch("/api/checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ priceId }),
    });
    const data = await response.json();
    if (!response.ok || typeof data.url !== "string") {
      throw new Error(data.error || "Checkout could not be started. Please try again.");
    }
    const checkoutUrl = new URL(data.url);
    if (checkoutUrl.protocol !== "https:") throw new Error("Stripe returned an invalid checkout address.");
    window.location.assign(checkoutUrl.href);
  } catch (error) {
    window.alert(error instanceof Error ? error.message : "Checkout could not be started. Please try again.");
    button.disabled = false;
    button.textContent = button.dataset.defaultLabel;
  }
}

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    for (const filterButton of filterButtons) {
      const active = filterButton === button;
      filterButton.classList.toggle("is-active", active);
      filterButton.setAttribute("aria-pressed", String(active));
    }
    renderCatalog();
  });
}

if (new URLSearchParams(window.location.search).get("checkout") === "cancelled") {
  setStatus("Checkout was cancelled. Your selection is still available below.", false);
  window.setTimeout(() => { statusMessage.hidden = true; }, 7000);
}

loadCatalog();
