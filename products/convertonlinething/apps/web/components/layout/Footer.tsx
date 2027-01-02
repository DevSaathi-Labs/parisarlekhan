"use client";

import { useEffect, useState } from "react";
import HalftoneWordmarkFooter, { type FooterColumn } from "./HalftoneWordmarkFooter";

const BASE_URL = "https://www.devsaathilabs.com";

const DEVSAATHI_COLUMNS: FooterColumn[] = [
  {
    title: "Products",
    links: [
      { label: "All Products", href: `${BASE_URL}/#products` },
      { label: "ParisarLekhan", href: `${BASE_URL}/tools` },
      { label: "Studo", href: `${BASE_URL}/offers` },
      { label: "VidCompressor", href: `${BASE_URL}/vidcompressor` },
      { label: "convertonlinething", href: `${BASE_URL}/convertonlinething` },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Who We Build For", href: `${BASE_URL}/#audience` },
      { label: "About", href: `${BASE_URL}/#about` },
      { label: "Our Approach", href: `${BASE_URL}/about` },
    ],
  },
  {
    title: "Connect",
    links: [
      { label: "Contact", href: `${BASE_URL}/#contact` },
      { label: "Privacy Policy", href: `${BASE_URL}/privacy` },
      { label: "Terms of Service", href: `${BASE_URL}/terms` },
    ],
  },
];

export function Footer() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const sync = () => setIsDark(document.documentElement.classList.contains("dark"));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  return (
    <HalftoneWordmarkFooter
      wordmark="devsaathi"
      label="DevSaathi Labs"
      meta={"© 2026 DevSaathi Labs\nWith you, with your dreams."}
      columns={DEVSAATHI_COLUMNS}
      backToTop={false}
      preset={isDark ? "night" : "paper"}
      palette={
        isDark
          ? { background: "#000000", ink: "#FFFFFF", warm: "#0042FF" }
          : { background: "#F5F7FA", ink: "#000000", warm: "#0042FF" }
      }
      dotGap={6}
      radius={80}
      crop={0.2}
      grain={0.5}
      interactive
      height="clamp(440px, 48vw, 560px)"
    />
  );
}
