import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import { BRAND } from "@convertonlinething/shared";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: {
    default: BRAND.metadata.defaultTitle,
    template: BRAND.metadata.titleTemplate,
  },
  description: BRAND.metadata.description,
  openGraph: {
    title: BRAND.metadata.defaultTitle,
    description: BRAND.metadata.description,
    siteName: BRAND.metadata.siteName,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND.metadata.defaultTitle,
    description: BRAND.metadata.description,
  },
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('convertonlinething-theme');
    var resolved;
    if (stored === 'light' || stored === 'dark') {
      resolved = stored;
    } else if (stored === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } else {
      resolved = 'dark';
    }
    var root = document.documentElement;
    if (resolved === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = resolved;
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable}`} suppressHydrationWarning>
      <head suppressHydrationWarning>
        <script
          id="convertonlinething-theme-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
      </head>
      <body className="min-h-[100dvh] flex flex-col font-sans antialiased" suppressHydrationWarning>
        <Header />
        <main className="flex-1 w-full">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
