import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Songket-inspired palette: deep maroon cloth + gold thread
        maroon: { 50: "#fbf3f2", 100: "#f5e1de", 600: "#8b1e2d", 700: "#6f1823", 800: "#56121b" },
        gold: { 300: "#f0d58a", 400: "#e3bc55", 500: "#c9a032", 600: "#a8821f" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
