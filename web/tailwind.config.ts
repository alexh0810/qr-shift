import type { Config } from "tailwindcss";

// Lets opacity modifiers like bg-primary/10 work on CSS-variable colors.
const tint = (name: string) =>
  `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: tint("--background"),
        foreground: tint("--foreground"),
        primary: {
          DEFAULT: tint("--primary"),
          dark: tint("--primary-dark"),
        },
        secondary: {
          DEFAULT: tint("--secondary"),
        },
        success: {
          DEFAULT: tint("--success"),
        },
        error: {
          DEFAULT: tint("--error"),
        },
        surface: tint("--surface"),
        surfacestroke: tint("--surfacestroke"),
      },
    },
  },
  plugins: [],
};
export default config;
