function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  })[character]);
}

export async function onRequest({ env }) {
  const isNova = env.BRAND_THEME === "nova";
  const accent = isNova ? "#65ead6" : "#c9ef73";
  const mark = escapeXml((env.BRAND_MARK || (isNova ? "N" : "P")).slice(0, 2));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="#0a1020"/><circle cx="32" cy="32" r="20" fill="none" stroke="${accent}" stroke-opacity=".45" stroke-width="2"/><text x="32" y="40" fill="${accent}" font-family="Arial,sans-serif" font-size="24" font-weight="700" text-anchor="middle">${mark}</text></svg>`;
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
