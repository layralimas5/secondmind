/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta preto & branco — superfícies neutras (preto -> elevações cinza)
        ink: {
          950: "#000000",
          900: "#070707",
          850: "#0d0d0d",
          800: "#141414",
          700: "#1c1c1c",
          600: "#262626",
          500: "#3a3a3a",
        },
        // Acento dourado champagne (discreto)
        accent: {
          DEFAULT: "#c8a24a",
          soft: "#e0c480",
          muted: "rgba(200,162,74,0.12)",
        },
        success: "#7bbf8f",
        warning: "#d8b46a",
        danger: "#d98a82",
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(200,162,74,0.25), 0 8px 40px -8px rgba(200,162,74,0.30)",
        card: "0 1px 0 0 rgba(255,255,255,0.05) inset, 0 8px 30px -12px rgba(0,0,0,0.7)",
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.4s ease-out both",
      },
    },
  },
  plugins: [],
};
