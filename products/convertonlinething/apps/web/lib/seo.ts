export const SITE_URL = "https://www.devsaathilabs.com";
export const PRODUCT_BASE = "/convertonlinething";
export const PRODUCT_URL = `${SITE_URL}${PRODUCT_BASE}`;
export const DEFAULT_OG_IMAGE = `${PRODUCT_URL}/og-image.jpg`;

export function buildCanonicalUrl(path: string = ""): string {
  if (!path || path === "/") return PRODUCT_URL;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${PRODUCT_URL}${normalized}`;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildWebApplicationJsonLd(opts: {
  name: string;
  description: string;
  path?: string;
}) {
  const url = buildCanonicalUrl(opts.path);
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: opts.name,
    description: opts.description,
    url,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    publisher: {
      "@type": "Organization",
      name: "DevSaathi Labs",
      url: SITE_URL,
    },
  };
}
