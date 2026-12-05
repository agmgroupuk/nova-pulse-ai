const DEFAULT_BRAND = {
  name: "Nova Pulse AI",
  mark: "NP",
  heroMark: "NP",
  headerPrimary: "NOVA",
  headerSecondary: " PULSE AI",
  themeColor: "#0a1020",
  description: "AI services and subscription plans from Nova Pulse AI.",
  eyebrow: "Intelligence in motion",
  heroLead: "Turn ambitious ideas",
  heroHighlight: "into momentum.",
  heroDescription: "Discover practical AI services built to accelerate workflows, sharpen decisions, and help teams move with confidence.",
  heroArtLineOne: "PULSE",
  heroArtLineTwo: "FORWARD",
  metaLeft: "AI WORKFLOWS.",
  metaRight: "MEASURABLE MOMENTUM.",
  catalogEyebrow: "Nova catalog",
  catalogTitle: "Choose your advantage.",
  catalogAsideLineOne: "Active plans and services.",
  catalogAsideLineTwo: "Secured by Stripe.",
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export async function onRequest({ env, next }) {
  const response = await next();
  if (!response.headers.get("content-type")?.includes("text/html")) return response;

  const values = {
    ...DEFAULT_BRAND,
    name: env.BRAND_NAME || DEFAULT_BRAND.name,
    mark: env.BRAND_MARK || DEFAULT_BRAND.mark,
    heroMark: env.BRAND_HERO_MARK || DEFAULT_BRAND.heroMark,
    headerPrimary: env.BRAND_HEADER_PRIMARY || (env.BRAND_NAME ? env.BRAND_NAME.toUpperCase() : DEFAULT_BRAND.headerPrimary),
    headerSecondary: env.BRAND_HEADER_SECONDARY !== undefined
      ? env.BRAND_HEADER_SECONDARY
      : (env.BRAND_NAME ? "" : DEFAULT_BRAND.headerSecondary),
    themeColor: env.BRAND_THEME_COLOR || DEFAULT_BRAND.themeColor,
    description: env.BRAND_DESCRIPTION || DEFAULT_BRAND.description,
    eyebrow: env.BRAND_EYEBROW || DEFAULT_BRAND.eyebrow,
    heroLead: env.BRAND_HERO_LEAD || DEFAULT_BRAND.heroLead,
    heroHighlight: env.BRAND_HERO_HIGHLIGHT || DEFAULT_BRAND.heroHighlight,
    heroDescription: env.BRAND_HERO_DESCRIPTION || DEFAULT_BRAND.heroDescription,
    heroArtLineOne: env.BRAND_HERO_ART_LINE_ONE || DEFAULT_BRAND.heroArtLineOne,
    heroArtLineTwo: env.BRAND_HERO_ART_LINE_TWO || DEFAULT_BRAND.heroArtLineTwo,
    metaLeft: env.BRAND_META_LEFT || DEFAULT_BRAND.metaLeft,
    metaRight: env.BRAND_META_RIGHT || DEFAULT_BRAND.metaRight,
    catalogEyebrow: env.BRAND_CATALOG_EYEBROW || DEFAULT_BRAND.catalogEyebrow,
    catalogTitle: env.BRAND_CATALOG_TITLE || DEFAULT_BRAND.catalogTitle,
    catalogAsideLineOne: env.BRAND_CATALOG_ASIDE_LINE_ONE || DEFAULT_BRAND.catalogAsideLineOne,
    catalogAsideLineTwo: env.BRAND_CATALOG_ASIDE_LINE_TWO || DEFAULT_BRAND.catalogAsideLineTwo,
  };
  const theme = "nova";
  let html = await response.text();

  for (const [key, value] of Object.entries(values)) {
    html = html.replaceAll(`__BRAND_${key.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}__`, escapeHtml(value));
  }
  html = html.replaceAll("__BRAND_THEME__", theme);

  const headers = new Headers(response.headers);
  headers.delete("Content-Length");
  headers.delete("ETag");
  return new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
