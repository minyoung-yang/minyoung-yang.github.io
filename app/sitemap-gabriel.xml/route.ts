import sitemap from "../sitemap";

export const dynamic = "force-static";

function formatLastModified(lastModified?: string | Date): string | null {
  if (!lastModified) return null;
  if (lastModified instanceof Date) {
    return lastModified.toISOString();
  }
  return lastModified;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function GET() {
  const entries = sitemap();

  const urls = entries
    .map((entry) => {
      const lastmod = formatLastModified(entry.lastModified);
      return [
        "  <url>",
        `    <loc>${escapeXml(entry.url)}</loc>`,
        lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : null,
        entry.changeFrequency
          ? `    <changefreq>${escapeXml(entry.changeFrequency)}</changefreq>`
          : null,
        entry.priority !== undefined
          ? `    <priority>${entry.priority}</priority>`
          : null,
        "  </url>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}
