import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DEFAULT_OG_IMAGE, buildCanonicalUrl } from "@/lib/seo";

const TOOLS_TITLE = "All Free Media Tools — Audio, Video & Image";
const TOOLS_DESC =
  "Browse free, no-signup online tools to convert, edit, trim, compress, and transform audio, video, and image files with convertonlinething by DevSaathi Labs.";
const TOOLS_URL = buildCanonicalUrl("/tools");

export const metadata: Metadata = {
  title: TOOLS_TITLE,
  description: TOOLS_DESC,
  alternates: {
    canonical: TOOLS_URL,
  },
  openGraph: {
    title: `${TOOLS_TITLE} | convertonlinething`,
    description: TOOLS_DESC,
    url: TOOLS_URL,
    siteName: "convertonlinething · DevSaathi Labs",
    type: "website",
    locale: "en_US",
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: "convertonlinething media tools" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TOOLS_TITLE} | convertonlinething`,
    description: TOOLS_DESC,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return children;
}
