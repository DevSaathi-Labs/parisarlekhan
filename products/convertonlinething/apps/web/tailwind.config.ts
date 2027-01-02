import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          cobalt: "var(--brand-primary)",
          hover: "var(--brand-hover)",
          active: "var(--brand-active)",
          orange: "var(--brand-orange)",
          terracotta: "var(--brand-terracotta)",
          surface: "var(--bg-subtle)",
          bg: "var(--bg-page)",
          secondary: "var(--text-secondary)",
          border: "var(--border-color)",
        },
        surface: {
          DEFAULT: "var(--bg-surface)",
          page: "var(--bg-page)",
          subtle: "var(--bg-subtle)",
        },
        ink: {
          DEFAULT: "var(--text-primary)",
          secondary: "var(--text-secondary)",
        },
      },
      borderRadius: {
        card: "var(--radius-lg)",
        control: "var(--radius-md)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
