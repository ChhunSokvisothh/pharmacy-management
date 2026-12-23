import forms from "@tailwindcss/forms";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#202923",
        muted: "#6e786f",
        line: "#e6eae5",
        canvas: "#f7f8f6",
        brand: {
          50: "#eef5ef",
          100: "#dcebdd",
          600: "#39744c",
          700: "#2e603e",
          800: "#244d32"
        }
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Khmer", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: [forms]
};
