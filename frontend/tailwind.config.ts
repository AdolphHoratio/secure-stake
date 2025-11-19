import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#FFD700", // Gold yellow
          light: "#FFED4E",
          dark: "#CCA800",
        },
        secondary: {
          DEFAULT: "#FF4444", // Red
          light: "#FF6B6B",
          dark: "#CC0000",
        },
        background: {
          DEFAULT: "#0A1929", // Deep blue
          light: "#1A2937",
          lighter: "#2A3947",
        },
        text: {
          primary: "#FFFFFF",
          secondary: "#B0BEC5",
        },
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-in",
        "slide-up": "slideUp 0.5s ease-out",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};

export default config;

