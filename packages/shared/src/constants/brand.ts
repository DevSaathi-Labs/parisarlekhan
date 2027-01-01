export const BRAND = {
  name: "convertonlinething",
  company: "DevSaathi Labs",
  productNumber: "fifth",
  tagline: "Make media move.",
  supportingMessage: "Convert, customize and get your media ready to share.",
  logoLabel: "convertonlinething home",
  metadata: {
    defaultTitle: "convertonlinething — Make media move.",
    titleTemplate: "%s | convertonlinething",
    description:
      "Convert, customize and get your media ready to share. Add cover artwork to MP3 files or render MP4 music videos online.",
    siteName: "convertonlinething",
  },
  colors: {
    primaryCobalt: "#0042FF",
    white: "#FFFFFF",
    black: "#000000",
    momentumOrange: "#FA500F",
    saathiTerracotta: "#DE7356",
    lightBackground: "#F5F7FA",
    secondaryText: "#667085",
    border: "#D0D5DD",
    blueSurface: "#EEF3FF",
    hoverBlue: "#0036D6",
    activeBlue: "#002DB8",
  },
  getFooterText(year: number = new Date().getFullYear()): string {
    return `© ${year} ${this.name}. A ${this.company} product.`;
  },
} as const;
