import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buildCanonicalUrl, serializeJsonLd } from "@/lib/seo";

interface ToolBreadcrumbsProps {
  current: string;
  /** Optional route path relative to /convertonlinething, e.g. "/tools/add-image-to-mp3". */
  path?: string;
}

export function ToolBreadcrumbs({ current, path }: ToolBreadcrumbsProps) {
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "convertonlinething",
        item: buildCanonicalUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Tools",
        item: buildCanonicalUrl("/tools"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: current,
        ...(path ? { item: buildCanonicalUrl(path) } : {}),
      },
    ],
  };

  return (
    <nav aria-label="Breadcrumb" className="mb-3.5 min-w-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <ol className="flex flex-wrap items-center gap-1 text-[13px] leading-[1.4]">
        <li className="inline-flex items-center gap-1">
          <Link
            href="/"
            className="-ml-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0042FF]"
          >
            convertonlinething
          </Link>
        </li>
        <li className="inline-flex items-center gap-1">
          <ChevronRight
            className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] opacity-55"
            aria-hidden="true"
          />
          <Link
            href="/tools"
            className="whitespace-nowrap rounded-md px-1.5 py-0.5 font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0042FF]"
          >
            Tools
          </Link>
        </li>
        <li className="inline-flex min-w-0 max-w-full items-center gap-1">
          <ChevronRight
            className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] opacity-55"
            aria-hidden="true"
          />
          <span
            aria-current="page"
            className="truncate px-0.5 py-0.5 font-semibold text-[var(--text-primary)]"
          >
            {current}
          </span>
        </li>
      </ol>
    </nav>
  );
}
